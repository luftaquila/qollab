// Label ink from glyph outlines: font metrics alone do not centre "EF" or "모노코크".
export type FontInk = {
  /** Ascent and descent of the font's lines, and its capitals' height, in em. */
  ascent: number;
  descent: number;
  capHeight: number;
  /** How far to move a label right (em) to centre its ink in its width. */
  inkShift(label: string): number;
  /** How high the middle of a label's ink is above its baseline (em). */
  inkMiddle(label: string): number;
};

/** Reads a TrueType font with a format 12 cmap. */
export function readFontInk(bytes: Uint8Array): FontInk {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at: number) => data.getUint16(at);
  const i16 = (at: number) => data.getInt16(at);
  const u32 = (at: number) => data.getUint32(at);
  const tables = new Map<string, number>();
  for (let i = 0, n = u16(4); i < n; i++) {
    const record = 12 + i * 16;
    const tag = String.fromCharCode(...bytes.subarray(record, record + 4));
    tables.set(tag, u32(record + 8));
  }
  const table = (tag: string) => {
    const offset = tables.get(tag);
    if (offset === undefined) throw new Error(`Font has no ${tag} table`);
    return offset;
  };
  const head = table("head"), hhea = table("hhea"), hmtx = table("hmtx"), os2 = table("OS/2");
  const loca = table("loca"), glyf = table("glyf"), cmap = table("cmap");
  const unitsPerEm = u16(head + 18);
  const longLoca = i16(head + 50) === 1;
  const metrics = u16(hhea + 34);

  let groups = -1;
  for (let i = 0, n = u16(cmap + 2); i < n; i++) {
    const record = cmap + 4 + i * 8;
    const subtable = cmap + u32(record + 4);
    if (u16(record) === 3 && u16(record + 2) === 10 && u16(subtable) === 12)
      groups = subtable;
  }
  if (groups < 0) throw new Error("Font has no format 12 Unicode cmap");
  const glyphOf = (code: number) => {
    for (let i = 0, n = u32(groups + 12); i < n; i++) {
      const group = groups + 16 + i * 12;
      const first = u32(group);
      if (code >= first && code <= u32(group + 4)) return u32(group + 8) + code - first;
    }
    return 0;
  };
  const advance = (glyph: number) => u16(hmtx + Math.min(glyph, metrics - 1) * 4);
  const location = (glyph: number) =>
    longLoca ? u32(loca + glyph * 4) : u16(loca + glyph * 2) * 2;
  // The outline's bounds [xMin, yMin, xMax, yMax], none for a blank glyph.
  const bounds = (glyph: number) => {
    const start = location(glyph);
    if (location(glyph + 1) === start) return undefined;
    return [2, 4, 6, 8].map((k) => i16(glyf + start + k));
  };

  // Without kerning: it moves only inner glyphs, so the ink's offset from the middle stays.
  const ink = (label: string) => {
    let pen = 0, left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
    for (const char of label) {
      const glyph = glyphOf(char.codePointAt(0)!);
      const box = bounds(glyph);
      if (box) {
        left = Math.min(left, pen + box[0]);
        right = Math.max(right, pen + box[2]);
        low = Math.min(low, box[1]);
        high = Math.max(high, box[3]);
      }
      pen += advance(glyph);
    }
    // A label without ink (spaces only) stays where its box puts it.
    return left === Infinity
      ? { width: pen, left: 0, right: pen, low: 0, high: 0 }
      : { width: pen, left, right, low, high };
  };
  return {
    ascent: i16(hhea + 4) / unitsPerEm,
    descent: -i16(hhea + 6) / unitsPerEm,
    capHeight: i16(os2 + 88) / unitsPerEm,
    inkShift(label) {
      const { width, left, right } = ink(label);
      return (width - left - right) / 2 / unitsPerEm;
    },
    inkMiddle(label) {
      const { low, high } = ink(label);
      return (low + high) / 2 / unitsPerEm;
    },
  };
}

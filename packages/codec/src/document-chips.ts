import type { FontInk } from "./font-ink";
import type { WebFormat } from "./web-format";

export type Chip = WebFormat["chips"][string];

/** The chip of that label, if the label is a chip. */
export const chipOf = (format: WebFormat | undefined, label: string): Chip | undefined =>
  format && (Object.hasOwn(format.chips, label) ? format.chips[label] : format.defaultChip);

/** A chip's light and dark palettes as custom properties. */
export function chipColors(chip: Chip) {
  const dark = chip.dark || chip;
  return `--chip-light-ink:${chip.color};--chip-light-fill:${chip.background};--chip-dark-ink:${dark.color};--chip-dark-fill:${dark.background}`;
}

// MIDDLE: the middle of Pretendard's Hangul above the baseline (em), as in the PDF.
const SIZE = 12;
const MIDDLE = 0.355;

/** Placed in whole pixels like the text, or chip and text round apart line by line. */
export function chipRenderer(format: WebFormat | undefined, ink?: FontInk) {
  const ascent = Math.round((ink?.ascent ?? 0.95) * SIZE),
    descent = Math.round((ink?.descent ?? 0.25) * SIZE);
  // From the label's baseline up to the middle of the box.
  const lift = (ascent - descent) / 2;
  const px = (n: number) => `${+n.toFixed(3)}px`;
  return (label: string, escape: (s: string) => string) => {
    const box = `${chipColors(chipOf(format, label)!)};display:inline-block;vertical-align:round(${MIDDLE}em - ${px(lift)}, 1px);line-height:0;padding:3px 8px;border-radius:6px;color:var(--chip-ink,var(--chip-light-ink));background-color:var(--chip-fill,var(--chip-light-fill));white-space:nowrap;text-indent:0;text-shadow:none;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact`;
    const shift = ink ? SIZE * ink.inkShift(label) : 0,
      rise = ink ? SIZE * ink.inkMiddle(label) - lift : SIZE * 0.35 - lift;
    const text = `display:inline-block;font:500 ${SIZE}px/${ascent + descent}px "Qollab Chip","Pretendard",sans-serif;letter-spacing:0;transform:translate(${px(shift)},${px(rise)})`;
    return `<span data-document-chip="${escape(label)}" style="${escape(box)}"><span style="${escape(text)}">${escape(label)}</span></span>`;
  };
}

/** The PDF's chips: every bracketed text that is a chip, with its colours and ink offsets (em). */
export function pdfChips(source: string, format: WebFormat | undefined, ink: FontInk) {
  const chips: Record<string, { color: string; background: string; shift: number; rise: number }> = {};
  for (const [, label] of source.matchAll(/\[([^\]\n]+)\]/g)) {
    const chip = chipOf(format, label);
    if (!chip || chips[label]) continue;
    chips[label] = {
      color: chip.color,
      background: chip.background,
      shift: ink.inkShift(label),
      rise: ink.inkMiddle(label) - ink.capHeight / 2,
    };
  }
  return chips;
}

const darkPalette = "--chip-ink:var(--chip-dark-ink);--chip-fill:var(--chip-dark-fill)";
// A quote whose last paragraph ends with a chip is a panel in that chip's
// colours. The selectors outrank the editor's and VitePress's plain blockquote rules.
const quote =
  ".qollab-document blockquote[data-chip-quote],.vp-doc blockquote[data-chip-quote]";
const quoteCss = `${quote}{margin:1em 0;padding:.75em 1em;border:0;border-left:3px solid color-mix(in srgb,var(--chip-ink,var(--chip-light-ink)) 55%,transparent);border-radius:4px;background-color:color-mix(in srgb,var(--chip-fill,var(--chip-light-fill)) 55%,transparent);color:inherit;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.qollab-document blockquote[data-chip-quote]>*,.vp-doc blockquote[data-chip-quote]>*{color:inherit;font-size:inherit}
.qollab-document blockquote[data-chip-quote]>:first-child,.vp-doc blockquote[data-chip-quote]>:first-child{margin-top:0}
.qollab-document blockquote[data-chip-quote]>:last-child,.vp-doc blockquote[data-chip-quote]>:last-child{margin-bottom:0}
.qollab-document li>blockquote[data-chip-quote],.vp-doc li>blockquote[data-chip-quote]{margin:.2em 0;padding:.3em .8em}`;
const themed = (scope: string) =>
  ["[data-document-chip]", "[data-chip-quote]"].map((s) => scope + s).join(",");
export const chipThemeCss = `${quoteCss}
${themed(":root.dark ")},${themed(':root[data-theme="dark"] ')}{${darkPalette}}
@media(prefers-color-scheme:dark){${themed(':root:not([data-theme="light"]) .qollab-document ')}{${darkPalette}}}
@media print{${themed("")}{--chip-ink:var(--chip-light-ink)!important;--chip-fill:var(--chip-light-fill)!important}}`;

// font-display: block, as a fallback face would sit off-centre.
export const chipFontCss = (url: string) =>
  `@font-face{font-family:"Qollab Chip";src:url("${url}") format("woff2");font-style:normal;font-weight:500;font-display:block}`;

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import subsetFont from "subset-font";

// VitePress asks for 400, 500, 600 and 700; 600 takes Bold.
const WEIGHTS = [
  ["Pretendard-Regular", 400],
  ["Pretendard-Medium", 500],
  ["Pretendard-Bold", 700],
] as const;

// Always kept: Latin, punctuation, and the Hangul jamo shown while typing a search.
const ALWAYS = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x2000, 0x206f],
  [0x3131, 0x318e],
];

/** Pretendard cut down to the characters of the site, as WOFF2 files in `dir`. */
export async function writeWebFonts(text: string, fonts: string, dir: string) {
  const chars = new Set(text);
  for (const [from, to] of ALWAYS)
    for (let c = from; c <= to; c++) chars.add(String.fromCodePoint(c));
  const keep = [...chars].sort().join("");
  return Promise.all(
    WEIGHTS.map(async ([name, weight]) => {
      const file = `${name}.woff2`;
      const font = await readFile(resolve(fonts, `${name}.ttf`));
      await writeFile(
        resolve(dir, file),
        await subsetFont(font, keep, { targetFormat: "woff2" }),
      );
      return { file, weight };
    }),
  );
}

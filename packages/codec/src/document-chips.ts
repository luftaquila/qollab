import type { WebFormat } from "./web-format";

/** A chip's light and dark palettes as custom properties. */
export function chipColors(chip: WebFormat["chips"][string]) {
  const dark = chip.dark || chip;
  return `--chip-light-ink:${chip.color};--chip-light-fill:${chip.background};--chip-light-edge:${chip.border};--chip-dark-ink:${dark.color};--chip-dark-fill:${dark.background};--chip-dark-edge:${dark.border}`;
}

/**
 * The chip box: fixed physical dimensions, with optional theme-specific color
 * palettes. The box keeps the surrounding text's font, so `em` and `ex` here
 * are the text's: `vertical-align: middle` puts the box's middle half an x-height
 * above the baseline, and `centerY` moves it to that fraction of the text size
 * above the baseline instead, which holds for body text and headings alike.
 */
export function chipStyle(
  chip: WebFormat["chips"][string],
  style: WebFormat["chipStyle"],
) {
  const shift =
    style.centerY === undefined
      ? `${style.offsetY}px`
      : `calc(.5ex - ${style.centerY}em + ${style.offsetY}px)`;
  return `${chipColors(chip)};display:inline-flex;align-items:center;white-space:nowrap;vertical-align:middle;transform:translateY(${shift});padding:${style.paddingY}px ${style.paddingX}px;border-width:${style.borderWidth}px;border-style:solid;border-color:var(--chip-edge,var(--chip-light-edge));border-radius:${style.radius}px;color:var(--chip-ink,var(--chip-light-ink));background-color:var(--chip-fill,var(--chip-light-fill));text-indent:0;text-shadow:none;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact`;
}

/** The chip label: a fixed 12px face, nudged inside the box by the chip's text offsets. */
export function chipLabelStyle(
  chip: WebFormat["chips"][string],
  style: WebFormat["chipStyle"],
) {
  return `display:inline-block;font:${style.fontWeight} 12px/${style.lineHeight} "Qollab Chip","Pretendard",sans-serif;letter-spacing:0;transform:translate(${chip.textOffsetX}px,${chip.textOffsetY}px)`;
}

const darkPalette =
  "--chip-ink:var(--chip-dark-ink);--chip-fill:var(--chip-dark-fill);--chip-edge:var(--chip-dark-edge)";
// A quote whose last paragraph ends with a chip is a panel in that chip's
// colours: a lighter fill and a softened edge on the left. The selectors
// outrank the editor's and VitePress's plain blockquote rules.
const quote =
  ".qollab-document blockquote[data-chip-quote],.vp-doc blockquote[data-chip-quote]";
const quoteCss = `${quote}{margin:1em 0;padding:.75em 1em;border:0;border-left:3px solid color-mix(in srgb,var(--chip-edge,var(--chip-light-edge)) 55%,transparent);border-radius:4px;background-color:color-mix(in srgb,var(--chip-fill,var(--chip-light-fill)) 55%,transparent);color:inherit;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.qollab-document blockquote[data-chip-quote]>*,.vp-doc blockquote[data-chip-quote]>*{color:inherit;font-size:inherit}
.qollab-document blockquote[data-chip-quote]>:first-child,.vp-doc blockquote[data-chip-quote]>:first-child{margin-top:0}
.qollab-document blockquote[data-chip-quote]>:last-child,.vp-doc blockquote[data-chip-quote]>:last-child{margin-bottom:0}
.qollab-document li>blockquote[data-chip-quote],.vp-doc li>blockquote[data-chip-quote]{margin:.2em 0;padding:.3em .8em}`;
const themed = (scope: string) =>
  ["[data-document-chip]", "[data-chip-quote]"].map((s) => scope + s).join(",");
export const chipThemeCss = `${quoteCss}
${themed(":root.dark ")},${themed(':root[data-theme="dark"] ')}{${darkPalette}}
@media(prefers-color-scheme:dark){${themed(':root:not([data-theme="light"]) .qollab-document ')}{${darkPalette}}}
@media print{${themed("")}{--chip-ink:var(--chip-light-ink)!important;--chip-fill:var(--chip-light-fill)!important;--chip-edge:var(--chip-light-edge)!important}}`;

const chipFonts = [
  [500, "Pretendard-Medium.ttf"],
  [700, "Pretendard-Bold.ttf"],
] as const;
export const chipFontFiles = chipFonts.map(([, file]) => file);
export const chipFontCss = (base: string) =>
  chipFonts
    .map(
      ([weight, file]) =>
        `@font-face{font-family:"Qollab Chip";src:url("${base}${file}") format("truetype");font-style:normal;font-weight:${weight};font-display:block}`,
    )
    .join("");

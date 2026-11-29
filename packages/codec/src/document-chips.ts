import type { WebFormat } from "./web-format";

/** Fixed physical dimensions, with optional theme-specific color palettes. */
export function chipStyle(
  chip: WebFormat["chips"][string],
  style: WebFormat["chipStyle"],
) {
  const dark = chip.dark || chip;
  return `--chip-light-ink:${chip.color};--chip-light-fill:${chip.background};--chip-light-edge:${chip.border};--chip-dark-ink:${dark.color};--chip-dark-fill:${dark.background};--chip-dark-edge:${dark.border};display:inline-flex;align-items:center;font:${style.fontWeight} 12px/${style.lineHeight} "Qollab Chip","Pretendard",sans-serif;letter-spacing:0;white-space:nowrap;vertical-align:middle;transform:translateY(${style.offsetY}px);padding:${style.paddingY}px ${style.paddingX}px;border-width:${style.borderWidth}px;border-style:solid;border-color:var(--chip-edge,var(--chip-light-edge));border-radius:${style.radius}px;color:var(--chip-ink,var(--chip-light-ink));background-color:var(--chip-fill,var(--chip-light-fill));text-indent:0;text-shadow:none;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact`;
}

const darkPalette =
  "--chip-ink:var(--chip-dark-ink);--chip-fill:var(--chip-dark-fill);--chip-edge:var(--chip-dark-edge)";
export const chipThemeCss = `:root.dark [data-document-chip],:root[data-theme="dark"] [data-document-chip]{${darkPalette}}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .qollab-document [data-document-chip]{${darkPalette}}}
@media print{[data-document-chip]{--chip-ink:var(--chip-light-ink)!important;--chip-fill:var(--chip-light-fill)!important;--chip-edge:var(--chip-light-edge)!important}}`;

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

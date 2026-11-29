import type { WebFormat } from "./web-format";

/** Fixed physical dimensions and colors, independent of the surrounding theme. */
export function chipStyle(chip: WebFormat["chips"][string]) {
  return `display:inline-block;font:700 12px/1.2 "Qollab Chip","Noto Sans CJK KR",sans-serif;letter-spacing:0;white-space:nowrap;vertical-align:baseline;padding:1px 5px;border:1px solid ${chip.border};border-radius:4px;color:${chip.color};background-color:${chip.background};text-indent:0;text-shadow:none;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact`;
}

export const chipFontFile = "NotoSansCJKkr-Bold.otf";
export const chipFontCss = (url: string) =>
  `@font-face{font-family:"Qollab Chip";src:url("${url}") format("opentype");font-style:normal;font-weight:700;font-display:block}`;

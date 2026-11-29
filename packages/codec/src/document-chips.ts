import type { WebFormat } from "./web-format";

/** Fixed physical dimensions and colors, independent of the surrounding theme. */
export function chipStyle(
  chip: WebFormat["chips"][string],
  style: WebFormat["chipStyle"],
) {
  return `display:inline-flex;align-items:center;font:${style.fontWeight} 12px/${style.lineHeight} "Qollab Chip","Pretendard",sans-serif;letter-spacing:0;white-space:nowrap;vertical-align:middle;transform:translateY(-1.5px);padding:${style.paddingY}px ${style.paddingX}px;border:${style.borderWidth}px solid ${chip.border};border-radius:${style.radius}px;color:${chip.color};background-color:${chip.background};text-indent:0;text-shadow:none;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact`;
}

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

import { parse } from "yaml";
import { z } from "zod";

export const webFormatPath = "_qollab-web.yml";
const name = z
  .string()
  .regex(/^[A-Za-z_][\w.-]*$/)
  .max(100);
const value = z
  .union([z.string(), z.number().finite()])
  .transform(String)
  .pipe(
    z
      .string()
      .max(200)
      .refine(
        (s) =>
          !/[;{}<>\\\r\n]/.test(s) && !/url\s*\(|expression\s*\(|@/i.test(s),
        "Use a literal CSS value without URLs or declarations",
      ),
  );
const property = z.enum([
  "color",
  "background-color",
  "font-size",
  "font-weight",
  "font-style",
  "font-family",
  "letter-spacing",
  "line-height",
  "text-align",
  "text-decoration",
  "white-space",
  "vertical-align",
  "display",
  "width",
  "min-width",
  "max-width",
  "height",
  "min-height",
  "max-height",
  "margin",
  "margin-block",
  "margin-inline",
  "margin-top",
  "margin-bottom",
  "margin-left",
  "margin-right",
  "padding",
  "padding-block",
  "padding-inline",
  "padding-top",
  "padding-bottom",
  "padding-left",
  "padding-right",
  "border",
  "border-top",
  "border-bottom",
  "border-left",
  "border-right",
  "border-radius",
]);
const colour = z.string().regex(/^#[\da-f]{6}$/i);
const palette = z.object({ color: colour, background: colour }).strict();
const chip = palette.extend({ dark: palette.optional() }).strict();
export const webFormatSchema = z
  .object({
    version: z.literal(1),
    /** The top bar's short name, followed by the document's year. */
    shortTitle: z.string().min(1).max(40).optional(),
    /** `numbers`: pages and headings are addressed by their numbers (T 3.2.1 → t-3-2-1). */
    addresses: z.enum(["labels", "numbers"]).default("labels"),
    /** Address names for words of a number that are not ASCII (부록 → appendix). */
    slugs: z
      .record(z.string().min(1), z.string().regex(/^[A-Za-z0-9-]+$/))
      .default({}),
    variables: z
      .record(name, value)
      .default({})
      .refine((v) => Object.keys(v).length <= 64),
    /** Colours of the [label] chips of that name, for the web and the PDF. */
    chips: z
      .record(z.string().regex(/^[^\]\n]{1,40}$/u), chip)
      .default({})
      .refine((v) => Object.keys(v).length <= 64),
    /** With it, every other [label] is a chip in these colours too. */
    defaultChip: chip.optional(),
    functions: z
      .record(
        name,
        z
          .object({
            tag: z.enum([
              "span",
              "strong",
              "em",
              "u",
              "small",
              "div",
              "p",
              "section",
              "header",
              "footer",
              "aside",
              "blockquote",
              "h1",
              "h2",
              "h3",
              "h4",
              "h5",
              "h6",
            ]),
            style: z.partialRecord(property, value).default({}),
          })
          .strict(),
      )
      .default({})
      .refine((v) => Object.keys(v).length <= 128),
  })
  .strict();
export type WebFormat = z.infer<typeof webFormatSchema>;

/** Project-owned declarative formatting; never executes Typst, HTML, or JS. */
export function readWebFormat(source?: string): {
  format?: WebFormat;
  warning?: string;
} {
  if (source === undefined) return {};
  try {
    if (source.length > 65536) throw new Error("File exceeds 64 KiB");
    return {
      format: webFormatSchema.parse(parse(source, { maxAliasCount: 0 })),
    };
  } catch (e) {
    const detail =
      e instanceof z.ZodError
        ? e.issues
            .map((i) => i.path.join(".") || "version/functions")
            .slice(0, 3)
            .join(", ")
        : "YAML";
    return { warning: `웹 서식 정의 오류: ${webFormatPath} (${detail})` };
  }
}

export function webFormatSource(files: { path: string; source?: string }[]) {
  return files.find((f) => f.path === webFormatPath)?.source;
}

import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { renderDocument } from "../apps/web/src/web-document";
import { preparePdf } from "../apps/web/src/pdf-source";
import {
  readWebFormat,
  webFormatSource,
} from "../packages/codec/src/web-format";
import { pdfChips } from "../packages/codec/src/document-chips";
import { defaultNumbering } from "../packages/codec/src/numbering";
const webFormat = readFileSync("tests/fixtures/web-format.yml", "utf8");
const options = { project: "test", path: "guide.qmd", webFormat };
const raw = (s: string) => "```{=typst}\n" + s + "\n```\n";

describe("project-owned web formatting", () => {
  it("renders configured text chips in headings, paragraphs and lists while preserving links, code, source and references", () => {
    const webFormat =
      'version: 1\nchips:\n  EV: {color: "#1E40AF", background: "#DBEAFE"}\n  모노코크: {color: "#115E59", background: "#CCFBF1"}\n';
    const source =
      "# [EV] Heading {#section}\n\n[EV] Body and [모노코크].\n\n- [EV] Item\n\n[EV](https://example.com) `[EV]` \\[EV] [UNKNOWN]\n\n[EV][target]\n\n[target]: https://example.com\n";
    const doc = renderDocument(source, { ...options, webFormat });
    const plain = renderDocument(source, { ...options, webFormat: undefined });
    const dom = new JSDOM(doc.html).window.document;
    expect(doc.source).toBe(source);
    expect(doc.warnings).toEqual([]);
    expect(doc.headings).toEqual(plain.headings);
    expect(dom.querySelectorAll("[data-document-chip]")).toHaveLength(4);
    expect(dom.querySelector("h1 [data-document-chip]")?.textContent).toBe(
      "EV",
    );
    expect(dom.querySelectorAll("a [data-document-chip]")).toHaveLength(0);
    expect(dom.querySelector("code")?.textContent).toBe("[EV]");
    expect(dom.body.textContent).toContain("[EV] [UNKNOWN]");
    expect(
      dom
        .querySelector<HTMLElement>("[data-document-chip]")
        ?.style.getPropertyValue("--chip-light-fill"),
    ).toBe("#DBEAFE");
    expect(plain.html).not.toContain("data-document-chip");
  });
  it("tints a quote whose last paragraph ends with a chip in that chip's colours", () => {
    const webFormat =
      'version: 1\nchips:\n  "2028년 도입": {color: "#e11d48", background: "#fdecef", dark: {color: "#fda4af", background: "#3a1f27"}}\n';
    const source = [
      "> Single paragraph. [2028년 도입]",
      "> Lead.\n>\n> - item\n>\n> [2028년 도입]",
      "> [2028년 도입] Chip first, then text.",
      "> Plain quote.",
      "Not a quote. [2028년 도입]",
    ].join("\n\n");
    const doc = renderDocument(source, { ...options, webFormat });
    const dom = new JSDOM(doc.html).window.document;
    const quotes = [...dom.querySelectorAll("blockquote")];
    expect(quotes.map((q) => q.getAttribute("data-chip-quote"))).toEqual([
      "2028년 도입",
      "2028년 도입",
      null,
      null,
    ]);
    expect(quotes[0].style.getPropertyValue("--chip-light-fill")).toBe(
      "#fdecef",
    );
    expect(quotes[0].style.getPropertyValue("--chip-dark-ink")).toBe(
      "#fda4af",
    );
    expect(dom.querySelectorAll("[data-document-chip]")).toHaveLength(4);
    expect(doc.source).toBe(source);
    // A list item whose body is such a quote keeps its bullet.
    const items = new JSDOM(
      renderDocument("- Plain item.\n- > Quoted item. [2028년 도입]\n", {
        ...options,
        webFormat,
      }).html,
    ).window.document.querySelectorAll("li");
    expect(items).toHaveLength(2);
    expect(
      items[1].querySelector("blockquote")?.getAttribute("data-chip-quote"),
    ).toBe("2028년 도입");
    expect(items[0].querySelector("blockquote")).toBeNull();
    expect(
      renderDocument(source, { ...options, webFormat: undefined }).html,
    ).not.toContain("data-chip-quote");
  });
  it("makes every other bracket a chip in the default colours, but not links, images or code", () => {
    const webFormat =
      'version: 1\nchips:\n  EF: {color: "#3b82f6", background: "#e7f0fe"}\ndefaultChip: {color: "#e11d48", background: "#fdecef"}\n';
    const source =
      "[EF] and [2028년 도입] and [any label].\n\n[link](https://example.com) ![image](a.png) `[code]` \\[escaped]\n";
    const dom = new JSDOM(renderDocument(source, { ...options, webFormat }).html)
      .window.document;
    const chips = [...dom.querySelectorAll<HTMLElement>("[data-document-chip]")];
    expect(chips.map((c) => c.textContent)).toEqual([
      "EF",
      "2028년 도입",
      "any label",
    ]);
    expect(chips.map((c) => c.style.getPropertyValue("--chip-light-ink"))).toEqual(
      ["#3b82f6", "#e11d48", "#e11d48"],
    );
    expect(dom.body.textContent).toContain("[escaped]");
  });
  it("centres a chip's label by its ink, with the box on whole pixels like the text", () => {
    const webFormat =
      'version: 1\nchips:\n  EF: {color: "#3b82f6", background: "#e7f0fe"}\n  모노코크: {color: "#0d9488", background: "#e3f6f4"}\n';
    // Ink offsets in em, as a font's outlines give them.
    const chipInk = {
      ascent: 0.95,
      descent: 0.25,
      capHeight: 0.7,
      inkShift: (label: string) => (label === "EF" ? -0.0122 : 0.001),
      inkMiddle: (label: string) => (label === "EF" ? 0.35 : 0.37),
    };
    const dom = new JSDOM(
      renderDocument("# [EF] Heading {#section}\n\n[모노코크] Body.\n", {
        ...options,
        webFormat,
        chipInk,
      }).html,
    ).window.document;
    const [heading, body] = [
      ...dom.querySelectorAll<HTMLElement>("[data-document-chip]"),
    ];
    // ascent 11px, descent 3px: the box's middle is 4px above the label's baseline.
    for (const chip of [heading, body]) {
      expect(chip.getAttribute("style")).toContain(
        "vertical-align:round(0.355em - 4px, 1px);line-height:0;padding:3px 8px;border-radius:6px",
      );
      expect((chip.firstElementChild as HTMLElement).style.font).toBe(
        '500 12px / 14px "Qollab Chip", "Pretendard", sans-serif',
      );
    }
    expect((heading.firstElementChild as HTMLElement).style.transform).toBe(
      "translate(-0.146px,0.2px)",
    );
    expect((body.firstElementChild as HTMLElement).style.transform).toBe(
      "translate(0.012px,0.44px)",
    );
  });
  it("gives the PDF each chip's colours and ink offsets", () => {
    const format = readWebFormat(
      'version: 1\nchips:\n  EF: {color: "#3b82f6", background: "#e7f0fe"}\n',
    ).format;
    const ink = {
      ascent: 0.95,
      descent: 0.25,
      capHeight: 0.7,
      inkShift: () => 0.01,
      inkMiddle: () => 0.36,
    };
    expect(pdfChips("[EF] [EF] [other] [link](x)", format, ink)).toEqual({
      EF: { color: "#3b82f6", background: "#e7f0fe", shift: 0.01, rise: 0.36 - 0.35 },
    });
  });
  it.each([
    'version: 1\nchips: {EV: {color: "red;display:none", background: "#ffffff"}}',
    'version: 1\nchips: {EV: {color: "#ffffff", background: "#ffffff", border: "#ffffff"}}',
    'version: 1\nchips: {"a]b": {color: "#ffffff", background: "#ffffff"}}',
    'version: 1\ndefaultChip: {color: "#ffffff"}',
    "version: 1\nchipStyle: {paddingY: 1}",
    'version: 1\nchips: {EV: {color: "#ffffff", background: "#000000", dark: {color: "red;display:none", background: "#000000"}}}',
    'version: 1\nslugs: {부록: "app endix"}',
    "version: 1\naddresses: pages",
  ])("rejects unsafe or unknown chip and address definitions", (source) => {
    expect(readWebFormat(source).format).toBeUndefined();
    expect(readWebFormat(source).warning).toBeTruthy();
  });
  it("addresses numbered headings by their numbers and follows them in references", () => {
    const numbering = {
      ...defaultNumbering(),
      headings: { ...defaultNumbering().headings, enabled: true },
    };
    const source =
      "# Intro {#sec-intro}\n\n## Detail {#sec-detail}\n\nSee \\ref{sec-detail} and [there](#sec-intro).\n";
    const doc = renderDocument(source, {
      ...options,
      numbering,
      numberId: (n) => "n-" + n.replace(/\W+/g, "-"),
    });
    const ids = doc.headings.map((h) => h.id);
    expect(ids.every((id) => id.startsWith("n-"))).toBe(true);
    const dom = new JSDOM(doc.html).window.document;
    expect([...dom.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(
      ["#" + ids[1], "#" + ids[0]],
    );
  });
  it("renders nested wrappers and literal formatting as searchable HTML without changing source", () => {
    const source =
      raw('#hero[#text(weight: "bold", size: 24pt, tracking: 0.05em)[Title]]') +
      "\n# Chapter\n\nBefore `#notice[changed]`{=typst} after.\n\n" +
      raw(
        "#table(columns: (1fr, 1fr), [A], [#notice[changed cell]])\nDate: #field[#h(2em)#h(2em)]",
      );
    const doc = renderDocument(source, options),
      dom = new JSDOM(doc.html).window.document;
    expect(doc.warnings).toEqual([]);
    expect(doc.source).toBe(source);
    expect(dom.querySelector("header")?.style.textAlign).toBe("center");
    expect(dom.querySelector("header strong")?.getAttribute("style")).toContain(
      "font-size:24pt",
    );
    expect(
      dom.querySelector("p > span[data-web-function=notice]")?.textContent,
    ).toBe("changed");
    expect(
      dom.querySelector<HTMLElement>("td span[data-web-function=notice]")?.style
        .color,
    ).toBe("rgb(0, 0, 255)");
    const field = dom.querySelector("[data-web-function=field]")!;
    expect(field.querySelectorAll('span[style*="width:2em"]')).toHaveLength(2);
    expect(field.getAttribute("style")).toContain(
      "border-bottom:0.5pt solid currentColor",
    );
  });
  it("keeps mapped headings in source order, with unique stable anchors and existing chapter boundaries", () => {
    const source =
      "# First\n\n" +
      raw("#appendix-heading[Details]") +
      "\n## Markdown\n\n" +
      raw("#appendix-heading[Details]") +
      "\n# Second\n";
    const doc = renderDocument(source, options);
    expect(doc.headings.map((h) => h.text)).toEqual([
      "First",
      "Details",
      "Markdown",
      "Details",
      "Second",
    ]);
    expect(new Set(doc.headings.map((h) => h.id)).size).toBe(5);
    expect(doc.pages.map((p) => p.title)).toEqual(["First", "Second"]);
    expect(doc.pages[0].headings).toEqual(doc.headings.slice(0, 4));
    expect(doc.pages[0].html).toContain('id="web-details-2"');
    expect(doc.html).toContain('id="web-details-2"');
  });
  it("resolves explicit spacing constants and supports ordinary Typst primitives without project-specific names", () => {
    const doc = renderDocument(
      raw(
        "#align(right)[Right]\n#v(2 * unit)\n#text(fill: rgb(0,0,255), size: 1.2em)[Blue]",
      ),
      options,
    );
    const dom = new JSDOM(doc.html).window.document;
    expect(
      dom.querySelector<HTMLElement>('div[style*="text-align"]')?.style
        .textAlign,
    ).toBe("right");
    expect(doc.html).toContain("height:5pt");
    expect(
      dom.querySelector<HTMLElement>('span[style*="color"]')?.style.color,
    ).toBe("rgb(0, 0, 255)");
  });
  it("isolates project definitions, reports missing functions, and shows invalid YAML instead of hiding it", () => {
    const source = raw("#notice[Changed] #unmapped[Keep this text]");
    const a = renderDocument(source, options);
    const b = renderDocument(source, { ...options, webFormat: undefined });
    expect(a.warnings).toEqual(["Typst: unmapped"]);
    expect(b.warnings).toEqual(["Typst: notice", "Typst: unmapped"]);
    expect(b.html).not.toContain("data-web-function");
    const invalid = renderDocument(source, {
      ...options,
      webFormat: "version: [",
    });
    expect(invalid.warnings[0]).toContain("웹 서식 정의 오류");
    expect(invalid.html).toContain("Keep this text");
    expect(
      webFormatSource([{ path: "_qollab-web.yml", source: webFormat }]),
    ).toBe(webFormat);
  });
  it.each([
    "version: 1\nfunctions: { x: { tag: script } }",
    "version: 1\nfunctions: { x: { tag: span, onclick: alert } }",
    'version: 1\nfunctions: { x: { tag: span, style: { color: "red;position:fixed" } } }',
    'version: 1\nfunctions: { x: { tag: span, style: { color: "url(https://example.com/)" } } }',
  ])("rejects executable or escaping formatting declarations", (source) => {
    expect(readWebFormat(source).format).toBeUndefined();
    expect(readWebFormat(source).warning).toBeTruthy();
  });
  it("preserves the PDF inputs when a web template is added", () => {
    const encode = (s: string) => new TextEncoder().encode(s);
    const files = { "guide.qmd": encode("# Original\n\nBody\n") };
    expect(
      preparePdf(
        { ...files, "_qollab-web.yml": encode(webFormat) },
        "guide.qmd",
      ),
    ).toEqual(preparePdf(files, "guide.qmd"));
  });
});

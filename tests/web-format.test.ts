import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { renderDocument } from "../apps/web/src/web-document";
import { preparePdf } from "../apps/web/src/pdf-source";
import {
  readWebFormat,
  webFormatSource,
} from "../packages/codec/src/web-format";
const webFormat = readFileSync("tests/fixtures/web-format.yml", "utf8");
const options = { project: "test", path: "guide.qmd", webFormat };
const raw = (s: string) => "```{=typst}\n" + s + "\n```\n";

describe("project-owned web formatting", () => {
  it("renders configured text chips in headings, paragraphs and lists while preserving links, code, source and references", () => {
    const webFormat =
      'version: 1\nchips:\n  EV: {color: "#1E40AF", background: "#DBEAFE", border: "#93C5FD"}\n  모노코크: {color: "#115E59", background: "#CCFBF1", border: "#5EEAD4"}\n';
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
      'version: 1\nchips:\n  "2028년 도입": {color: "#e11d48", background: "#fdecef", border: "#e11d48", dark: {color: "#fda4af", background: "#3a1f27", border: "#fda4af"}}\n';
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
    expect(quotes[0].style.getPropertyValue("--chip-dark-edge")).toBe(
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
  it("uses project badge dimensions without changing the document or legacy defaults", () => {
    const definition =
      'version: 1\nchips:\n  EV: {color: "#3b82f6", background: "#e7f0fe", border: "#3b82f6"}\n';
    const source = "# [EV] Heading {#section}\n\n[EV] Body.\n";
    const legacy = renderDocument(source, {
      ...options,
      webFormat: definition,
    });
    const doc = renderDocument(source, {
      ...options,
      webFormat:
        definition +
        "chipStyle: {fontWeight: 500, lineHeight: 1.6, paddingX: 8, paddingY: 4, radius: 6, borderWidth: 0}\n",
    });
    expect(doc.source).toBe(source);
    expect(doc.headings).toEqual(legacy.headings);
    expect(doc.warnings).toEqual([]);
    const chip = new JSDOM(doc.html).window.document.querySelector<HTMLElement>(
      "[data-document-chip]",
    )!;
    // The label carries the chip's face; the box keeps the text's font.
    const label = (chip.firstElementChild as HTMLElement).style;
    expect(label.fontWeight).toBe("500");
    expect(label.lineHeight).toBe("1.6");
    expect(label.fontSize).toBe("12px");
    expect(chip.style.font).toBe("");
    expect(chip.style.padding).toBe("4px 8px");
    expect(chip.style.borderRadius).toBe("6px");
    expect(doc.html).toContain("border-width:0px");
    const old = new JSDOM(
      legacy.html,
    ).window.document.querySelector<HTMLElement>("[data-document-chip]")!;
    expect((old.firstElementChild as HTMLElement).style.fontWeight).toBe("700");
    expect(old.style.padding).toBe("1px 5px");
    expect(old.style.transform).toBe("translateY(-1.5px)");
    expect(legacy.html).toContain("border-width:1px");
  });
  it("centres a chip on a fraction of the surrounding text size, in body text and headings alike", () => {
    const webFormat =
      'version: 1\nchips:\n  EV: {color: "#3b82f6", background: "#e7f0fe", border: "#3b82f6"}\nchipStyle: {centerY: 0.367, offsetY: 0}\n';
    const doc = renderDocument("# [EV] Heading {#section}\n\n[EV] Body.\n", {
      ...options,
      webFormat,
    });
    const chips = new JSDOM(doc.html).window.document.querySelectorAll(
      "[data-document-chip]",
    );
    expect(chips).toHaveLength(2);
    // `middle` puts the box's middle half an x-height up; the shift moves it
    // to 0.367em. Both lengths are the text's, as the box keeps its font.
    for (const chip of chips)
      expect(chip.getAttribute("style")).toContain(
        "vertical-align:middle;transform:translateY(calc(.5ex - 0.367em + 0px))",
      );
    expect(readWebFormat("version: 1\nchipStyle: {centerY: 1.5}").format).toBe(
      undefined,
    );
  });
  it.each([
    'version: 1\nchips: {EV: {color: "red;display:none", background: "#ffffff", border: "#ffffff"}}',
    'version: 1\nchips: {"<script>": {color: "#ffffff", background: "#ffffff", border: "#ffffff"}}',
    'version: 1\nchipStyle: {paddingX: "8px;display:none"}',
    "version: 1\nchipStyle: {paddingY: -1}",
    "version: 1\nchipStyle: {fontWeight: 600}",
    'version: 1\nchips: {EV: {color: "#ffffff", background: "#000000", border: "#ffffff", dark: {color: "red;display:none", background: "#000000", border: "#ffffff"}}}',
  ])("rejects unsafe chip definitions", (source) => {
    expect(readWebFormat(source).format).toBeUndefined();
    expect(readWebFormat(source).warning).toBeTruthy();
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

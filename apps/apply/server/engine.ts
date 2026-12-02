import {
  ApplyError,
  columnIndex,
  digest,
  changeDigest,
  type Clause,
  type Connection,
  type Draft,
} from "./model.js";
import { labelKind } from "../../../packages/codec/src/labels.js";
const text = (v: unknown) => (v == null ? "" : String(v).trim());
function literals(replacements: Draft["replacements"] = []) {
  if (!replacements.length) return (source: string) => source;
  const values = new Map(replacements.map((r) => [r.from, r.to]));
  const pattern = new RegExp(
    [...values.keys()]
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|"),
    "g",
  );
  return (source: string) =>
    source.replace(pattern, (match: string, offset: number) => {
      const before = source[offset - 1] || "",
        after = source[offset + match.length] || "",
        next = source[offset + match.length + 1] || "";
      // A period continues a number only when a digit follows, not at a sentence end.
      if (
        (/\w/.test(match[0]) && /[\w.]/.test(before)) ||
        (/\w/.test(match.at(-1)!) &&
          (/\w/.test(after) || (after === "." && /\d/.test(next))))
      )
        return match;
      return values.get(match)!;
    });
}
/** Reading a proposed clause does not require a decision to introduce it. */
export function proposalText(
  fields: Pick<Clause, "source" | "current" | "decision" | "wording">,
  connection: Connection,
  replacements?: Draft["replacements"],
) {
  const action = connection.decisions.find(
    (d) => d.value === fields.decision,
  )?.action;
  const material =
    fields.wording || (action === "keep" ? fields.current : fields.source);
  return literals(replacements)(
    material
      .replace(/\\r\\n|\\n/g, "\n")
      .replace(/\r\n?/g, "\n")
      .replace(/\\t/g, "\t")
      .replace(/^[▪•]\s*/gm, "- ")
      .trim(),
  );
}
// UUID v8 derived from source identity survives a lost first-import response.
const sourceId = (sourceKey: string) => {
  const h = digest(sourceKey);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
/** Row positions are provenance, not identity. Continuation rows belong to their key. */
export function sourceClauses(
  values: unknown[][],
  c: Connection,
  old: Clause[],
  files: DocumentSource[] = [],
): Clause[] {
  const groups: any[] = [];
  const context = c.columns.context.map(() => "");
  const get = (row: unknown[], col?: string) =>
    col ? text(row[columnIndex(col)]) : "";
  const add = (g: any, row: unknown[], at: number) => {
    g.lastRow = c.firstRow + at;
    for (const field of ["source", "current"] as const)
      for (const col of c.columns[field])
        if (get(row, col)) g[field].push(get(row, col));
    for (const field of ["notes", "decision", "timing", "wording"] as const)
      if (get(row, c.columns[field])) g[field].push(get(row, c.columns[field]));
  };
  // A row that opens a new chapter or section without a key (a figure caption,
  // an introduction) leads into that section's first clause. When no clause
  // follows before the next heading, as for trailing tables, it belongs to none.
  let lead: number[] = [],
    attached = false;
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    let heading = false;
    c.columns.context.forEach((col, j) => {
      const value = get(row, col);
      if (!value) return;
      heading ||= value !== context[j];
      context[j] = value;
    });
    const key = get(row, c.columns.key);
    if (key) {
      const g = {
        key,
        context: [...context],
        source: [],
        current: [],
        notes: [],
        decision: [],
        timing: [],
        wording: [],
        firstRow: c.firstRow + (lead[0] ?? i),
        lastRow: c.firstRow + i,
      };
      groups.push(g);
      for (const at of lead) add(g, values[at], at);
      lead = [];
      attached = true;
    } else if (heading) {
      lead = [i];
      attached = false;
      continue;
    } else if (!attached) {
      if (lead.length) lead.push(i);
      continue;
    }
    add(groups.at(-1), row, i);
  }
  const seen = new Set<string>(),
    keys = new Map<string, number>();
  for (const g of groups) {
    g.sourceKey = digest([c.spreadsheetId, c.sheet, g.context, g.key]);
    if (seen.has(g.sourceKey))
      throw new ApplyError("DUPLICATE_SOURCE_KEY", 409, g.key);
    seen.add(g.sourceKey);
    keys.set(g.key, (keys.get(g.key) || 0) + 1);
  }
  // Renaming a chapter or section keeps a clause whose key is unique on both sides.
  const earlier = (g: { key: string; sourceKey: string }) => {
    const exact = old.find((o) => o.sourceKey === g.sourceKey);
    if (exact || keys.get(g.key) !== 1) return exact;
    const same = old.filter((o) => o.key === g.key && !seen.has(o.sourceKey));
    return same.length === 1 ? same[0] : undefined;
  };
  const clauses: Clause[] = groups.map((g) => {
    const sourceKey: string = g.sourceKey;
    const fields = {
      key: g.key,
      context: g.context,
      source: g.source.join("\n\n"),
      current: g.current.join("\n\n"),
      notes: [...new Set(g.notes)].join("\n\n"),
      decision: [...new Set(g.decision)].join(" / "),
      timing: [...new Set(g.timing)].join(" / "),
      // Left out of the hash while empty, so a clause without it keeps its hash.
      wording: g.wording.join("\n\n") || undefined,
    };
    const sourceHash = digest(fields);
    const previous = earlier(g);
    const draft: Draft = previous
      ? { ...previous.draft }
      : {
          year: null,
          action: "hold",
          fileId: "",
          anchor: "",
          before: fields.current,
          final: "",
          confirmed: false,
        };
    const mapped = c.decisions.find((d) => d.value === fields.decision)?.action;
    const timing = c.timings.find((t) => t.value === fields.timing);
    // Final wording is this edition's text whatever the decision and timing cells say.
    const decision =
      fields.wording && (!mapped || mapped === "hold" || mapped === "exclude")
        ? "replace"
        : mapped;
    const approved = !!decision && decision !== "hold";
    draft.year =
      fields.wording || timing?.year === "edition"
        ? c.year
        : (timing?.year ?? null);
    draft.deferred =
      !fields.wording && (decision === "exclude" || timing?.year === null);
    draft.action =
      approved && draft.anchor
        ? "schedule"
        : decision === "exclude"
          ? "hold"
          : decision || "hold";
    draft.final = proposalText(fields, c, draft.replacements);
    draft.confirmed =
      approved &&
      (!!fields.wording || !!timing || decision === "exclude") &&
      !!draft.fileId &&
      !!draft.anchor &&
      (!!draft.final || !!draft.deferred);
    return {
      ...previous,
      ...fields,
      id: previous?.id || sourceId(sourceKey),
      sourceKey,
      sourceHash,
      approvalHash: sourceHash,
      firstRow: g.firstRow,
      lastRow: g.lastRow,
      missing: false,
      draft,
    };
  });
  return finalizeProposals(clauses, c, files);
}
type DocumentSource = { id: string; source?: string };
export interface Section {
  label: string;
  title: string;
  start: number;
  end: number;
  body: string;
}
/** A proposal without an introduction year, or one not introduced at all, stays in review storage. */
export const scheduledText = (draft: Draft) =>
  !draft.deferred && draft.year !== null ? draft.final.trim() : "";
/**
 * A clause introduced after this edition is printed as a quote that ends with
 * its year as a chip ([2028년 도입]); the web and PDF show such a quote in the
 * chip's colours.
 */
function announce(text: string, year: number) {
  const chip = `[${year}년 도입]`,
    body = text.trimEnd(),
    last = body
      .split(/\n[ \t]*\n/)
      .at(-1)!
      .trimStart();
  // A list, table, figure or fenced block cannot take trailing words, so the chip follows it.
  const marked = /^(?:(?:[-*+]|\d+[.)])\s|[|!<>#:$`~])/.test(last)
    ? `${body}\n\n${chip}`
    : `${body} ${chip}`;
  return marked
    .split("\n")
    .map((line) => (line.trim() ? `> ${line}` : ">"))
    .join("\n");
}
const ruleCode = /^[A-Z]{1,4} ?\d+(?:\.\d+)*$/;
/**
 * The document text of each proposal. A rule code written in sheet text links
 * to its clause, or to the chapter or section a context column names, once
 * that target is part of this edition; codes whose target is deferred,
 * undecided or ambiguous stay plain text. A clause introduced after this
 * edition carries its introduction year.
 *
 * A section is matched by the title it has in the document now. The heading
 * a placement keeps is a copy from when the clause was last placed, so it is
 * only used for a section the document no longer has.
 */
export function finalizeProposals(
  clauses: Clause[],
  connection: Connection,
  files: DocumentSource[] = [],
) {
  const titles = new Map(
    files.flatMap((f) =>
      f.source === undefined
        ? []
        : [[f.id, new Map(sections(f.source).map((s) => [s.label, s.title]))]],
    ),
  );
  const targets = new Map<string, Map<string, Set<string>>>();
  for (const c of clauses) {
    const d = c.draft;
    d.final = proposalText(c, connection, d.replacements);
    if (c.missing || !d.confirmed || !scheduledText(d)) continue;
    const codes = targets.get(d.fileId) ?? new Map<string, Set<string>>();
    targets.set(d.fileId, codes);
    const add = (code: string, label: string) => {
      if (ruleCode.test(code))
        codes.set(code, (codes.get(code) ?? new Set()).add(label));
    };
    add(c.key, d.anchor);
    for (const parent of d.placement?.parents ?? []) {
      const title =
          titles.get(d.fileId)?.get(parent.label) ??
          sections(parent.heading + "\n")[0]?.title,
        value = title && c.context.find((v) => v.endsWith(" " + title));
      if (value) add(value.slice(0, -title.length).trim(), parent.label);
    }
  }
  for (const [fileId, codes] of targets) {
    const link = literals(
      [...codes]
        .filter(([, labels]) => labels.size === 1)
        .map(([code, labels]) => ({
          from: code,
          to: `\\ref{${[...labels][0]}}`,
        })),
    );
    for (const c of clauses)
      if (c.draft.fileId === fileId) c.draft.final = link(c.draft.final);
  }
  // Final wording already holds whatever year notes it needs.
  for (const { draft: d, wording } of clauses)
    if (!wording && scheduledText(d) && d.year! > connection.year)
      d.final = announce(d.final, d.year!);
  return clauses;
}
/** Existing Markdown heading labels define scopes; visible numbers never identify edits. */
export function sections(source: string): Section[] {
  const headings: {
    label: string;
    title: string;
    level: number;
    start: number;
  }[] = [];
  let fence = "";
  // Every reference check re-reads the whole document, so lines are walked without splitting.
  for (let offset = 0, next = 0; offset < source.length; offset = next) {
    const newline = source.indexOf("\n", offset);
    next = newline < 0 ? source.length : newline + 1;
    const line = source.slice(offset, next);
    const code = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (code) {
      if (!fence) fence = code[1];
      else if (code[1][0] === fence[0] && code[1].length >= fence.length)
        fence = "";
      continue;
    }
    if (!fence && line[0] === "#") {
      const m = /^(#{1,6})\s+(.+?)(?:\s+\{#([a-zA-Z][\w:-]*)\})?\s*$/.exec(
        line.trimEnd(),
      );
      if (m)
        headings.push({
          level: m[1].length,
          title: m[2],
          label: m[3] || "",
          start: offset,
        });
    }
  }
  const labels = new Set<string>();
  return headings.flatMap((h, i) => {
    if (!h.label) return [];
    if (labels.has(h.label))
      throw new ApplyError("DUPLICATE_DOCUMENT_LABEL", 409, h.label);
    labels.add(h.label);
    let end = source.length;
    for (let j = i + 1; j < headings.length; j++)
      if (headings[j].level <= h.level) {
        end = headings[j].start;
        break;
      }
    return [{ ...h, end, body: source.slice(h.start, end) }];
  });
}
export function schedulePlacement(
  source: string,
  anchor: string,
): Draft["placement"] {
  const scopes = sections(source),
    scope = scopes.find((s) => s.label === anchor);
  if (!scope) return undefined;
  const heading = (s: Section) => s.body.split("\n")[0];
  return {
    heading: heading(scope),
    parents: scopes
      .filter((s) => s.start < scope.start && s.end >= scope.end)
      .map((s) => ({ label: s.label, heading: heading(s) })),
    next: scopes.find((s) => s.start >= scope.end)?.label,
    previous: scopes.filter((s) => s.end <= scope.start).at(-1)?.label,
  };
}
/** Capture the current clause for a comparison, never ask an operator to select raw text. */
export function bindTargets(
  clauses: Clause[],
  files: { id: string; source?: string }[],
  year: number,
) {
  const scopes = new Map(
    files
      .filter((f) => f.source !== undefined)
      .map((f) => [f.id, sections(f.source!)]),
  );
  for (const c of clauses) {
    c.matches = false;
    delete c.brokenReferences;
    const d = c.draft,
      file = files.find((f) => f.id === d.fileId);
    if (file?.source === undefined) {
      d.confirmed = false;
      continue;
    }
    const scope = scopes.get(d.fileId)?.find((s) => s.label === d.anchor);
    if (!scope && !d.placement) {
      d.confirmed = false;
      continue;
    }
    d.before = scope
      ? scope.body.slice(scope.body.indexOf("\n") + 1).trim()
      : "";
    d.placement ||= schedulePlacement(file.source, d.anchor);
    const wanted = scheduledText(d);
    c.matches =
      d.confirmed && (wanted ? !!scope && d.before === wanted : !scope);
  }
  // Check the edition every sheet decision leads to, so a conflict is visible before any comparison.
  for (const file of files) {
    if (file.source === undefined) continue;
    const own = clauses.filter((c) => c.draft.fileId === file.id && !c.missing),
      pending = own.filter((c) => c.draft.confirmed && !c.matches);
    if (!pending.length) continue;
    let after = file.source;
    for (const c of pending)
      try {
        after = patchDocument(after, [c], year, file.id, clauses, false);
      } catch {
        // A clause that cannot be applied reports its own reason when it is compared.
      }
    for (const b of brokenReferences(file.source, after, own)) {
      const ids = [
        b.fromId,
        ...b.toIds.filter((id) => pending.some((c) => c.id === id)),
      ];
      for (const c of own.filter((c) => ids.includes(c.id)))
        (c.brokenReferences ||= []).push({ from: b.from, to: b.to });
    }
  }
  return clauses;
}
function scheduleClause(
  source: string,
  clause: Clause,
  all: Clause[],
  scopes: Section[],
) {
  const d = clause.draft,
    scope = scopes.find((s) => s.label === d.anchor);
  if (!d.anchor) throw new ApplyError("ANCHOR_NOT_FOUND", 409, clause.key);
  const wanted = scheduledText(d);
  if (scope) {
    const headerEnd = scope.body.indexOf("\n") + 1;
    if (!headerEnd || scope.body.slice(headerEnd).trim() !== d.before.trim())
      throw new ApplyError("BEFORE_TEXT_CHANGED", 409, clause.key);
    if (wanted)
      return (
        source.slice(0, scope.start + headerEnd) +
        "\n" +
        wanted +
        "\n\n" +
        source.slice(scope.end)
      );
    let result = source.slice(0, scope.start) + source.slice(scope.end);
    // Empty parents must not keep consuming display numbers after their last clause is deferred.
    for (const parent of schedulePlacement(
      source,
      d.anchor,
    )!.parents.toReversed()) {
      const remaining = sections(result).find((s) => s.label === parent.label);
      if (
        remaining &&
        !remaining.body.slice(remaining.body.indexOf("\n") + 1).trim()
      )
        result = result.slice(0, remaining.start) + result.slice(remaining.end);
    }
    return result;
  }
  if (d.before.trim())
    throw new ApplyError("BEFORE_TEXT_CHANGED", 409, clause.key);
  if (!wanted) return source;
  const placement = d.placement;
  if (!placement || sections(placement.heading + "\n\n")[0]?.label !== d.anchor)
    throw new ApplyError("ANCHOR_NOT_FOUND", 409, clause.key);
  for (const parent of placement.parents)
    if (sections(parent.heading + "\n\n")[0]?.label !== parent.label)
      throw new ApplyError("ANCHOR_NOT_FOUND", 409, clause.key);
  const at = all.findIndex((c) => c.id === clause.id),
    byLabel = new Map(scopes.map((s) => [s.label, s]));
  let following: Section | undefined;
  for (let i = at + 1; i < all.length && !following; i++)
    if (all[i].draft.fileId === d.fileId)
      following = byLabel.get(all[i].draft.anchor);
  following ||= byLabel.get(placement.next ?? "");
  const parents = placement.parents,
    existingParent = parents
      .map((p) => scopes.find((s) => s.label === p.label))
      .filter(Boolean)
      .at(-1);
  let offset = source.length;
  if (following) {
    const path = [
      ...scopes.filter(
        (s) => s.start < following.start && s.end >= following.end,
      ),
      following,
    ];
    offset = (
      path.find((s) => !parents.some((p) => p.label === s.label)) || following
    ).start;
  } else if (existingParent) offset = existingParent.end;
  else {
    const previous = scopes.find((s) => s.label === placement.previous);
    if (previous) offset = previous.end;
  }
  const prefix = parents
    .filter((p) => !scopes.some((s) => s.label === p.label))
    .map((p) => p.heading + "\n\n")
    .join("");
  return (
    source.slice(0, offset) +
    prefix +
    placement.heading +
    "\n\n" +
    wanted +
    "\n\n" +
    source.slice(offset)
  );
}
export function patchDocument(
  source: string,
  clauses: Clause[],
  year: number,
  fileId: string,
  allClauses: Clause[] = clauses,
  validate = true,
) {
  if (
    clauses.length > 1 &&
    clauses.some((c) => c.draft.action === "schedule")
  ) {
    let result = source;
    const ordered = [...clauses].sort(
      (a, b) =>
        allClauses.findIndex((c) => c.id === a.id) -
        allClauses.findIndex((c) => c.id === b.id),
    );
    for (const c of ordered)
      result = patchDocument(result, [c], year, fileId, allClauses, false);
    return validate
      ? validatePatched(source, result, fileId, allClauses)
      : result;
  }
  const scopes = sections(source);
  const edits: { start: number; end: number; value: string; key: string }[] =
    [];
  for (const c of clauses) {
    const d = c.draft;
    if (
      c.missing ||
      !d.confirmed ||
      (d.action === "schedule"
        ? d.year === null && !d.deferred
        : d.year !== year) ||
      c.approvalHash !== c.sourceHash
    )
      throw new ApplyError("CLAUSE_NOT_READY", 409, c.key);
    if (c.appliedHash === changeDigest(c))
      throw new ApplyError("ALREADY_APPLIED", 409, c.key);
    if (
      d.fileId !== fileId ||
      !["insert", "replace", "keep", "schedule"].includes(d.action)
    )
      throw new ApplyError("TARGET_REQUIRED", 409, c.key);
    if (d.action === "keep") continue;
    if (!d.final.trim() && !(d.action === "schedule" && d.deferred))
      throw new ApplyError("FINAL_TEXT_REQUIRED", 409, c.key);
    const scope = d.anchor
      ? scopes.find((s) => s.label === d.anchor)
      : undefined;
    if (d.anchor && !scope && d.action !== "schedule")
      throw new ApplyError("ANCHOR_NOT_FOUND", 409, c.key);
    if (d.action === "schedule") {
      const result = scheduleClause(source, c, allClauses, scopes);
      return validate
        ? validatePatched(source, result, fileId, allClauses)
        : result;
    } else if (d.action === "insert") {
      const at = scope?.end ?? source.length;
      edits.push({
        start: at,
        end: at,
        value: "\n\n" + d.final.trim() + "\n\n",
        key: c.key,
      });
    } else {
      if (!d.before.trim())
        throw new ApplyError("BEFORE_TEXT_REQUIRED", 409, c.key);
      const start = scope?.start ?? 0,
        end = scope?.end ?? source.length,
        body = source.slice(start, end);
      const at = body.indexOf(d.before);
      if (at < 0 || body.indexOf(d.before, at + 1) >= 0)
        throw new ApplyError("BEFORE_TEXT_CHANGED", 409, c.key);
      edits.push({
        start: start + at,
        end: start + at + d.before.length,
        value: d.final,
        key: c.key,
      });
    }
  }
  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  for (let i = 1; i < edits.length; i++)
    if (edits[i].start < edits[i - 1].end)
      throw new ApplyError("OVERLAPPING_CHANGES", 409, edits[i].key);
  let result = "",
    offset = 0;
  for (const edit of edits) {
    result += source.slice(offset, edit.start) + edit.value;
    offset = edit.end;
  }
  result += source.slice(offset);
  return validate
    ? validatePatched(source, result, fileId, allClauses)
    : result;
}
function validatePatched(
  source: string,
  result: string,
  fileId: string,
  clauses: Clause[],
) {
  // Reject duplicate labels and broken explicit references introduced by this batch.
  const oldLabels = labelsOf(source),
    newLabels = labelsOf(result);
  for (const label of new Set(newLabels))
    if (
      newLabels.filter((l) => l === label).length >
      Math.max(1, oldLabels.filter((l) => l === label).length)
    )
      throw new ApplyError("DUPLICATE_DOCUMENT_LABEL", 409, label);
  const broken = brokenReferences(
    source,
    result,
    clauses.filter((c) => c.draft.fileId === fileId),
  );
  if (broken.length)
    throw new ApplyError(
      "BROKEN_REFERENCE",
      409,
      broken
        .slice(0, 5)
        .map((b) => `${b.from}에서 ${b.to} 참조`)
        .join(", ") + (broken.length > 5 ? ` 외 ${broken.length - 5}건` : ""),
    );
  return result;
}
// A label is an identifier in an attribute block, alone or with other attributes
// ({#scope}, {#fig-one width=50%}, {.wide #fig-one}), or a LaTeX \label{…}.
const labelPattern = (label = "[a-zA-Z][\\w:-]*") =>
  new RegExp(
    `\\{(?:[^{}\\n]*?\\s)?#(${label})(?=[\\s}])[^{}\\n]*\\}|\\\\label\\{(${label})\\}`,
    "g",
  );
const labelsOf = (s: string) =>
  [...s.matchAll(labelPattern())].map((m) => m[1] || m[2]);
const referencePattern = () => /\\ref\{([\w:-]+)\}|\]\(#([\w:-]+)\)/g;
const labelNames: Record<string, string> = {
  fig: "그림",
  tbl: "표",
  eq: "수식",
  lst: "코드",
  thm: "정리",
};
const scopesOf = (source: string) => {
  try {
    return sections(source);
  } catch {
    return [];
  }
};
/**
 * References the result breaks that the source did not, named by the clauses
 * that hold them: operators know clause keys, never generated label ids.
 */
export function brokenReferences(
  source: string,
  result: string,
  clauses: Clause[],
) {
  const known = new Set(labelsOf(result)),
    old = new Set(labelsOf(source)),
    previous = new Set(
      [...source.matchAll(referencePattern())]
        .map((m) => m[1] || m[2])
        .filter((l) => !old.has(l)),
    );
  const found: {
    label: string;
    from: string;
    fromId?: string;
    to: string;
    toIds: string[];
  }[] = [];
  let before: Section[] | undefined, after: Section[] | undefined;
  const anchors = new Map(clauses.map((c) => [c.draft.anchor, c]));
  const clauseAt = (scopes: Section[], at: number) =>
    scopes
      .filter((s) => s.start <= at && at < s.end)
      .map((s) => ({ s, c: anchors.get(s.label) }))
      .toReversed();
  for (const m of result.matchAll(referencePattern())) {
    const label = m[1] || m[2];
    if (known.has(label) || previous.has(label)) continue;
    before ||= scopesOf(source);
    after ||= scopesOf(result);
    const holders = clauseAt(after, m.index),
      referrer = holders.find((h) => h.c) || holders[0];
    const from =
      referrer?.c?.key || (referrer ? `‘${referrer.s.title}’` : "문서 앞부분");
    if (found.some((f) => f.label === label && f.from === from)) continue;
    let to = label,
      toIds: string[] = [];
    const own = before.find((s) => s.label === label);
    if (own) {
      // A heading takes every clause under it along when it is removed.
      to = anchors.get(label)?.key || `‘${own.title}’`;
      toIds = clauses
        .filter((c) =>
          before!.some(
            (s) =>
              s.label === c.draft.anchor &&
              s.start >= own.start &&
              s.end <= own.end,
          ),
        )
        .map((c) => c.id);
    } else {
      const at = source.search(labelPattern(label));
      const holder = at < 0 ? undefined : clauseAt(before, at).find((h) => h.c);
      const kind = labelNames[labelKind(label)] || "라벨";
      if (holder?.c) {
        to = `${holder.c.key}의 ${kind}`;
        toIds = [holder.c.id];
      }
    }
    found.push({ label, from, fromId: referrer?.c?.id, to, toIds });
  }
  return found;
}

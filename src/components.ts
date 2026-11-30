import { componentSchema } from "./schemas.js";
import type { Component } from "./schemas.js";

/**
 * Finds and checks the interactive components (`course-*` tags) in an exercise body, as
 * SPEC.md describes them. Pass the body without frontmatter. Lines are 1-based
 * and offsets are into the string you passed, so a school can replace each
 * block when it renders the exercise. A Markdown parser alone isn't enough here:
 * blank lines inside a tag split it across several HTML blocks.
 *
 * Problems are for linting. Parsing is forgiving, so components can gain
 * attributes and children without breaking older schools: unknown ones are
 * reported and ignored. Blocks that still can't be used, an unknown tag or a
 * component with errors, come back as fallbacks, whose text a school passes to
 * the agent.
 *
 * Custom components, named `course-<school>-<name>`, come back with their
 * positions but unparsed: the school that owns one parses it, and other schools
 * treat it like a fallback. Only their layout is checked.
 */

export interface ParsedComponent {
  component: Component;
  /** Line of the opening tag. */
  line: number;
  /** Offsets of the whole block, from `<course-…>` through its closing tag. */
  start: number;
  end: number;
}

/** A `course-*` block that isn't a parsed spec component: a custom component, an unknown tag, or a component with errors. */
export interface Block {
  tag: string;
  line: number;
  start: number;
  end: number;
}

export type ComponentRule =
  | "component-syntax"
  | "component-unknown"
  | "component-invalid"
  | "component-placement"
  | "duplicate-component-id";

export interface ComponentProblem {
  line: number;
  rule: ComponentRule;
  message: string;
}

export function parseComponents(markdown: string): {
  components: ParsedComponent[];
  custom: Block[];
  fallbacks: Block[];
  problems: ComponentProblem[];
} {
  const problems: ComponentProblem[] = [];
  const components: ParsedComponent[] = [];
  const custom: Block[] = [];
  const fallbacks: Block[] = [];
  const lineAt = lineIndex(markdown);
  const report = (offset: number, rule: ComponentRule, message: string) => problems.push({ line: lineAt(offset), rule, message });

  const ids = new Map<string, number>();
  for (const root of findRoots(markdown, report)) {
    checkPlacement(markdown, root, report);
    const block = { tag: root.name, line: lineAt(root.start), start: root.start, end: root.end };
    const fallback = () => fallbacks.push(block);
    if (own(roots, root.name) === undefined) {
      const problem = unknownName(root.name);
      if (problem === undefined) {
        custom.push(block);
      } else {
        report(root.start, "component-unknown", problem);
        fallback();
      }
      continue;
    }
    const built = build(markdown, root, report);
    if (built === undefined) {
      fallback();
      continue;
    }

    const result = componentSchema.safeParse(built.data);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const { offset, tag } = built.locate(issue.path);
        report(offset, "component-invalid", `<${tag}>: ${issue.message}`);
      }
      fallback();
      continue;
    }

    const component = result.data;
    if (component.id !== undefined) {
      const first = ids.get(component.id);
      if (first !== undefined) {
        report(root.start, "duplicate-component-id", `The id "${component.id}" is already used on line ${first}.`);
      } else {
        ids.set(component.id, lineAt(root.start));
      }
    }
    components.push({ component, line: lineAt(root.start), start: root.start, end: root.end });
  }

  return { components, custom, fallbacks, problems: problems.sort((a, b) => a.line - b.line) };
}

type Report = (offset: number, rule: ComponentRule, message: string) => void;

interface Element {
  name: string;
  attributes: Map<string, string | true>;
  /** From `<` of the opening tag to after `>` of the closing tag. */
  start: number;
  end: number;
  /** Between the opening and closing tags. */
  contentStart: number;
  contentEnd: number;
  children: Element[];
}

type Content = "markdown" | "plain" | "container";
type AttributeKind = "required" | "optional" | "boolean";

interface TagSpec {
  content: Content;
  attributes: Record<string, AttributeKind>;
  /** Allowed children and how many of each, for containers. */
  children?: Record<string, { min: number; max: number }>;
}

const one = { min: 1, max: 1 };
const optional = { min: 0, max: 1 };
const many = { min: 0, max: Infinity };

/** Reads a key only if the record defines it, so tag names like "constructor" don't find inherited properties. */
function own<T>(record: Readonly<Record<string, T>> | undefined, key: string): T | undefined {
  return record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;
}

const roots: Record<string, TagSpec> = {
  "course-question": { content: "container", attributes: { id: "optional" }, children: { prompt: one, goal: optional, "sample-answer": optional } },
  "course-quiz": {
    content: "container",
    attributes: { id: "required", required: "boolean" },
    children: { prompt: one, choice: many, answer: optional, rubric: optional, explanation: optional },
  },
  "course-matching": {
    content: "container",
    attributes: { id: "required" },
    children: { prompt: one, target: many, item: many, explanation: optional },
  },
  "course-teach-back": { content: "container", attributes: { id: "required" }, children: { prompt: one, rubric: one, "sample-answer": optional } },
};

const children: Record<string, TagSpec> = {
  prompt: { content: "markdown", attributes: {} },
  goal: { content: "markdown", attributes: {} },
  "sample-answer": { content: "markdown", attributes: {} },
  explanation: { content: "markdown", attributes: {} },
  choice: { content: "plain", attributes: { id: "required", correct: "boolean", feedback: "optional" } },
  answer: { content: "plain", attributes: {} },
  target: { content: "plain", attributes: { id: "required" } },
  item: { content: "plain", attributes: { match: "required" } },
  rubric: { content: "container", attributes: {}, children: { criterion: many } },
  criterion: { content: "plain", attributes: {} },
};

export const COMPONENT_TAGS = Object.keys(roots);

/**
 * Why a tag that isn't a spec component isn't a valid custom one either, or
 * undefined when it's a custom component. One-word names like `course-poll` are
 * reserved for the spec, which also catches most typos. Names a couple of
 * letters from a spec component with the same shape, like `course-teach-bak`,
 * are typos too.
 */
function unknownName(name: string): string | undefined {
  const known = COMPONENT_TAGS.map((tag) => `<${tag}>`).join(", ");
  const parts = (tag: string) => tag.split("-").length;
  // A typo keeps the name's shape. A school's name adds a part, so <course-x-quiz> is custom.
  const close = COMPONENT_TAGS.find((tag) => parts(tag) === parts(name) && editDistance(tag, name) <= 2);
  if (close !== undefined) return `Unknown component <${name}>. Did you mean <${close}>?`;
  if (!name.slice("course-".length).includes("-")) {
    return `Unknown component <${name}>. Use ${known}, or name a custom component with your school's name, like <course-yourschool-${name.slice("course-".length)}>.`;
  }
  return undefined;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

const tagPattern = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g;
const attributePattern = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** Parses the course-* blocks and their children into elements, reporting syntax problems. */
function findRoots(markdown: string, report: Report): Element[] {
  const masked = maskCode(markdown);
  const found: Element[] = [];
  const stack: Element[] = [];
  const matched = new Set<number>();

  for (const match of masked.matchAll(tagPattern)) {
    const [text, closing, rawName, rawAttributes, selfClosing] = match;
    const name = rawName!.toLowerCase();
    const offset = match.index;
    // Outside a block, only course-* tags matter. Other HTML belongs to the Markdown.
    if (stack.length === 0 && !name.startsWith("course-")) continue;
    matched.add(offset);

    if (closing) {
      const open = stack.at(-1);
      if (open?.name !== name) {
        report(offset, "component-syntax", open ? `Expected </${open.name}> before </${name}>.` : `</${name}> has no opening tag.`);
        continue;
      }
      stack.pop();
      open.contentEnd = offset;
      open.end = offset + text.length;
      continue;
    }

    if (selfClosing) {
      report(offset, "component-syntax", `Close <${name}> with </${name}> instead of />.`);
      continue;
    }

    if (name.startsWith("course-") && stack.length > 0) {
      report(offset, "component-syntax", `<${name}> can't go inside <${stack[0]!.name}>. Close it first.`);
      continue;
    }

    const attributes = new Map<string, string | true>();
    // Read attribute values from the source: the masked text blanks out inline code inside them.
    const attributeStart = offset + 1 + closing!.length + rawName!.length;
    const sourceAttributes = markdown.slice(attributeStart, attributeStart + rawAttributes!.length);
    for (const [, key, double, single, bare] of sourceAttributes.matchAll(attributePattern)) {
      const attribute = key!.toLowerCase();
      if (attributes.has(attribute)) report(offset, "component-syntax", `<${name}> has ${attribute} twice.`);
      const value = double ?? single ?? bare;
      attributes.set(attribute, value === undefined ? true : decodeEntities(value));
    }

    const element: Element = { name, attributes, start: offset, end: -1, contentStart: offset + text.length, contentEnd: -1, children: [] };
    if (stack.length === 0) found.push(element);
    else stack.at(-1)!.children.push(element);
    stack.push(element);
  }

  for (const open of stack.reverse()) {
    report(open.start, "component-syntax", `<${open.name}> is never closed.`);
  }

  // A `<course-` that didn't parse as a tag is a typo, like a missing quote or >.
  for (const match of masked.matchAll(/<\/?course-/g)) {
    if (!matched.has(match.index)) report(match.index, "component-syntax", "This tag isn't well formed. Check its quotes and closing >.");
  }

  return found.filter((root) => root.end !== -1);
}

/** Checks a block's CommonMark layout and where it sits in its section. */
function checkPlacement(markdown: string, root: Element, report: Report): void {
  const lineStart = markdown.lastIndexOf("\n", root.start - 1) + 1;
  const before = markdown.slice(lineStart, root.start);
  const openEnd = markdown.indexOf("\n", root.contentStart);
  const afterOpen = markdown.slice(root.contentStart, openEnd === -1 ? markdown.length : openEnd);
  const closeLineEnd = markdown.indexOf("\n", root.end);
  const afterClose = markdown.slice(root.end, closeLineEnd === -1 ? markdown.length : closeLineEnd);

  if (!/^ {0,3}$/.test(before) || afterOpen.trim() !== "") {
    report(root.start, "component-syntax", `Put <${root.name}> on a line of its own.`);
  }
  const previousLine = markdown.slice(markdown.lastIndexOf("\n", Math.max(lineStart - 2, 0)) + 1, Math.max(lineStart - 1, 0));
  if (lineStart > 0 && previousLine.trim() !== "") {
    report(root.start, "component-syntax", `Add a blank line before <${root.name}>.`);
  }
  if (afterClose.trim() !== "") {
    report(root.end, "component-syntax", `Put </${root.name}> on a line of its own.`);
  } else if (closeLineEnd !== -1) {
    const nextLineEnd = markdown.indexOf("\n", closeLineEnd + 1);
    const nextLine = markdown.slice(closeLineEnd + 1, nextLineEnd === -1 ? markdown.length : nextLineEnd);
    if (nextLine.trim() !== "") report(root.end, "component-syntax", `Add a blank line after </${root.name}>.`);
  }

  // A question leads into the next section, so nothing else can follow it in this one.
  if (root.name === "course-question") {
    for (const line of markdown.slice(closeLineEnd === -1 ? markdown.length : closeLineEnd + 1).split("\n")) {
      if (/^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line)) return;
      if (line.trim() !== "") {
        report(root.start, "component-placement", "A <course-question> must be the last thing in its section, before a --- or the end of the exercise.");
        return;
      }
    }
  }
}

/** Turns a parsed block into data for the schema, with a way to find the source of each schema issue. */
function build(
  markdown: string,
  root: Element,
  report: Report,
): { data: Record<string, unknown>; locate: (path: PropertyKey[]) => { offset: number; tag: string } } | undefined {
  const spec = own(roots, root.name)!;

  let ok = checkElement(markdown, root, spec, report);
  const childrenOf = (element: Element, name: string) => element.children.filter((child) => child.name === name);
  const text = (element: Element | undefined) => (element ? contentOf(markdown, element, (own(children, element.name) ?? spec).content) : undefined);

  for (const child of spec.content === "container" ? root.children : []) {
    const childSpec = own(spec.children, child.name) ? own(children, child.name) : undefined;
    if (childSpec === undefined) {
      report(child.start, "component-unknown", `<${child.name}> isn't allowed in <${root.name}>.`);
      continue;
    }
    ok = checkElement(markdown, child, childSpec, report) && ok;
    for (const grandchild of childSpec.content === "container" ? child.children : []) {
      const grandchildSpec = own(childSpec.children, grandchild.name) ? own(children, grandchild.name) : undefined;
      if (grandchildSpec === undefined) {
        report(grandchild.start, "component-unknown", `<${grandchild.name}> isn't allowed in <${child.name}>.`);
      } else {
        ok = checkElement(markdown, grandchild, grandchildSpec, report) && ok;
      }
    }
  }
  if (!ok) return undefined;

  const single = (name: string) => childrenOf(root, name)[0];
  const id = root.attributes.get("id");
  const locations: Record<string, Element | Element[] | undefined> = {};
  const data: Record<string, unknown> = { type: root.name.slice("course-".length) };
  if (typeof id === "string") data.id = id;

  const set = (key: string, name: string) => {
    const element = single(name);
    locations[key] = element;
    if (element) data[key] = text(element);
  };
  const rubric = () => {
    const element = single("rubric");
    if (!element) return;
    const criteria = childrenOf(element, "criterion");
    locations.rubric = criteria.length > 0 ? criteria : element;
    data.rubric = criteria.map((criterion) => text(criterion));
  };

  switch (root.name) {
    case "course-question":
      set("prompt", "prompt");
      set("goal", "goal");
      set("sampleAnswer", "sample-answer");
      break;
    case "course-quiz": {
      data.required = root.attributes.has("required");
      set("prompt", "prompt");
      const choices = childrenOf(root, "choice");
      locations.choices = choices;
      data.choices = choices.map((choice) => {
        const feedback = choice.attributes.get("feedback");
        return {
          id: choice.attributes.get("id"),
          label: text(choice),
          correct: choice.attributes.has("correct"),
          ...(typeof feedback === "string" ? { feedback } : {}),
        };
      });
      set("answer", "answer");
      rubric();
      set("explanation", "explanation");
      break;
    }
    case "course-matching": {
      set("prompt", "prompt");
      const targets = childrenOf(root, "target");
      const items = childrenOf(root, "item");
      locations.targets = targets;
      locations.items = items;
      data.targets = targets.map((target) => ({ id: target.attributes.get("id"), label: text(target) }));
      data.items = items.map((item) => ({ match: item.attributes.get("match"), label: text(item) }));
      set("explanation", "explanation");
      break;
    }
    case "course-teach-back":
      set("prompt", "prompt");
      rubric();
      set("sampleAnswer", "sample-answer");
      break;
  }

  const locate = (path: PropertyKey[]) => {
    const [key, index] = path;
    const location = typeof key === "string" ? locations[key] : undefined;
    const element = Array.isArray(location) ? (typeof index === "number" ? location[index] : location[0]) : location;
    return element ? { offset: element.start, tag: element.name } : { offset: root.start, tag: root.name };
  };
  return { data, locate };
}

/** Checks attributes, child counts, and stray text. Returns false when the element can't be built; unknown attributes are only reported. */
function checkElement(markdown: string, element: Element, spec: TagSpec, report: Report): boolean {
  let ok = true;
  for (const [attribute, value] of element.attributes) {
    const kind = own(spec.attributes, attribute);
    if (kind === undefined) {
      report(element.start, "component-unknown", `<${element.name}> doesn't take ${attribute}.`);
    } else if (kind === "boolean" && value !== true) {
      report(element.start, "component-syntax", `Write ${attribute} on its own, without a value.`);
      ok = false;
    } else if (kind !== "boolean" && value === true) {
      report(element.start, "component-syntax", `Give ${attribute} a value, like ${attribute}="…".`);
      ok = false;
    }
  }
  for (const [attribute, kind] of Object.entries(spec.attributes)) {
    if (kind === "required" && !element.attributes.has(attribute)) {
      report(element.start, "component-invalid", `<${element.name}> needs an ${attribute}.`);
      ok = false;
    }
  }

  if (spec.content === "container") {
    for (const [name, { min, max }] of Object.entries(spec.children ?? {})) {
      const count = element.children.filter((child) => child.name === name).length;
      if (count < min) {
        report(element.start, "component-invalid", `<${element.name}> needs a <${name}>.`);
        ok = false;
      } else if (count > max) {
        report(element.start, "component-invalid", `<${element.name}> can only have one <${name}>.`);
        ok = false;
      }
    }
    let cursor = element.contentStart;
    for (const child of [...element.children, { start: element.contentEnd, end: element.contentEnd }]) {
      if (markdown.slice(cursor, child.start).trim() !== "") {
        report(cursor, "component-syntax", `Put text inside <${element.name}> in a child tag.`);
        ok = false;
        break;
      }
      cursor = child.end;
    }
  } else if (element.children.length > 0) {
    const [child] = element.children;
    report(child!.start, "component-syntax", `<${child!.name}> isn't allowed in <${element.name}>. Use Markdown instead of HTML.`);
    ok = false;
  }
  return ok;
}

function contentOf(markdown: string, element: Element, content: Content): string {
  const raw = markdown.slice(element.contentStart, element.contentEnd);
  if (content === "plain") return decodeEntities(raw).trim();
  const lines = raw.replace(/^[ \t]*\n/, "").replace(/\n[ \t]*$/, "").split("\n");
  const indent = Math.min(...lines.filter((line) => line.trim() !== "").map((line) => line.match(/^[ \t]*/)![0].length));
  return lines
    .map((line) => line.slice(Number.isFinite(indent) ? indent : 0))
    .join("\n")
    .trim();
}

/** Replaces fenced code, inline code, and HTML comments with spaces, keeping offsets and line breaks. */
function maskCode(markdown: string): string {
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  let fence: string | undefined;
  return markdown
    .split("\n")
    .map((line) => {
      const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
      if (fence) {
        if (marker && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = undefined;
        return blank(line);
      }
      if (marker) {
        fence = marker;
        return blank(line);
      }
      return line.replace(/(`+).*?\1/g, blank);
    })
    .join("\n")
    .replace(/<!--[\s\S]*?-->/g, blank);
}

function decodeEntities(text: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const point = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isNaN(point) || point > 0x10ffff ? entity : String.fromCodePoint(point);
    }
    return own(named, code.toLowerCase()) ?? entity;
  });
}

function lineIndex(text: string): (offset: number) => number {
  const starts = [0];
  for (let index = text.indexOf("\n"); index !== -1; index = text.indexOf("\n", index + 1)) starts.push(index + 1);
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle]! <= offset) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
}

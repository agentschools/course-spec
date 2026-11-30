import { LineCounter, parseDocument, isMap, isScalar } from "yaml";
import type { z } from "zod";
import { compareExerciseFilenames, exerciseSlugFromFilename, slugFromHeading } from "./rules.js";
import { courseFrontmatterSchema, exerciseFrontmatterSchema, exerciseSlugSchema } from "./schemas.js";

/**
 * Checks a course against SPEC.md. Takes the course's files as paths relative
 * to the course root (`COURSE.md`, `exercises/01-first-object.md`) mapped to
 * their contents, and doesn't touch the filesystem, so a CLI, a Worker, or a
 * test can call it. Files other than `COURSE.md` and `exercises/*.md` are ignored.
 */

export interface LintProblem {
  /** Path relative to the course root. */
  file: string;
  /** 1-based line number. */
  line: number;
  rule: LintRule;
  message: string;
}

export type LintRule =
  | "course-missing"
  | "frontmatter-syntax"
  | "course-frontmatter"
  | "course-title"
  | "no-exercises"
  | "exercise-frontmatter"
  | "exercise-title"
  | "exercise-slug"
  | "duplicate-slug";

export const COURSE_FILE = "COURSE.md";
const exerciseFile = /^exercises\/[^/]+\.md$/;

export function lintCourse(files: Readonly<Record<string, string>>): LintProblem[] {
  const problems: LintProblem[] = [];
  const course = files[COURSE_FILE];

  if (course === undefined) {
    return [{ file: COURSE_FILE, line: 1, rule: "course-missing", message: "Add a COURSE.md at the root of the course." }];
  }

  const courseBody = checkFrontmatter(COURSE_FILE, course, courseFrontmatterSchema, "course-frontmatter", problems, true);
  const courseHeadings = headings(courseBody.text, courseBody.offset);
  if (!courseHeadings.some(({ depth }) => depth === 1)) {
    problems.push({ file: COURSE_FILE, line: courseBody.offset + 1, rule: "course-title", message: "Add a # title after the frontmatter." });
  }

  const exerciseFiles = Object.keys(files)
    .filter((path) => exerciseFile.test(path))
    .sort((a, b) => compareExerciseFilenames(a.slice("exercises/".length), b.slice("exercises/".length)));
  const exercises: { slug: string; file: string; line: number }[] = [];

  if (exerciseFiles.length > 0) {
    for (const file of exerciseFiles) {
      const body = checkFrontmatter(file, files[file]!, exerciseFrontmatterSchema, "exercise-frontmatter", problems, false);
      if (!headings(body.text, body.offset).some(({ depth }) => depth === 1)) {
        problems.push({ file, line: body.offset + 1, rule: "exercise-title", message: "Add a # title: an exercise's title is its first # heading." });
      }
      const name = file.slice("exercises/".length);
      exercises.push({ slug: exerciseSlugFromFilename(name), file, line: 1 });
    }
  } else {
    // A single-file course: each ## section of COURSE.md is an exercise.
    for (const { depth, text, line } of courseHeadings) {
      if (depth === 2) exercises.push({ slug: slugFromHeading(text), file: COURSE_FILE, line });
    }
    if (exercises.length === 0) {
      problems.push({
        file: COURSE_FILE,
        line: 1,
        rule: "no-exercises",
        message: "Add exercises: Markdown files in exercises/, or ## sections in COURSE.md for a single-file course.",
      });
    }
  }

  const seen = new Map<string, string>();
  for (const { slug, file, line } of exercises) {
    const source = file === COURSE_FILE ? "heading" : "filename";
    if (!exerciseSlugSchema.safeParse(slug).success) {
      problems.push({
        file,
        line,
        rule: "exercise-slug",
        message: `The slug "${slug}" from this ${source} must be at most 64 lowercase letters, numbers, and single hyphens.`,
      });
    }
    const first = seen.get(slug);
    if (first !== undefined) {
      problems.push({ file, line, rule: "duplicate-slug", message: `The slug "${slug}" is already used by ${first}.` });
    } else {
      seen.set(slug, file === COURSE_FILE ? `the section on line ${line}` : file);
    }
  }

  return problems;
}

/** Validates a file's frontmatter, adding any problems, and returns the body after it. */
function checkFrontmatter(
  file: string,
  source: string,
  schema: z.ZodType,
  rule: LintRule,
  problems: LintProblem[],
  required: boolean,
): { text: string; offset: number } {
  const lines = source.split(/\r?\n/);

  if (lines[0] !== "---") {
    if (required) {
      problems.push({ file, line: 1, rule, message: "Start the file with frontmatter between --- lines, with at least name and description." });
    }
    return { text: source, offset: 0 };
  }

  const end = lines.indexOf("---", 1);
  if (end === -1) {
    problems.push({ file, line: 1, rule: "frontmatter-syntax", message: "Close the frontmatter with a --- line." });
    return { text: "", offset: lines.length };
  }

  const body = { text: lines.slice(end + 1).join("\n"), offset: end + 1 };
  const lineCounter = new LineCounter();
  // Frontmatter starts on line 2, after the opening ---.
  const document = parseDocument(lines.slice(1, end).join("\n"), { lineCounter, prettyErrors: false });
  const lineAt = (offset: number) => lineCounter.linePos(offset).line + 1;

  if (document.errors.length > 0) {
    for (const error of document.errors) {
      problems.push({ file, line: lineAt(error.pos[0]), rule: "frontmatter-syntax", message: `Invalid YAML: ${error.message.split("\n")[0]}` });
    }
    return body;
  }

  const keyLines = new Map<string, number>();
  if (isMap(document.contents)) {
    for (const pair of document.contents.items) {
      if (isScalar(pair.key) && pair.key.range) keyLines.set(String(pair.key.value), lineAt(pair.key.range[0]));
    }
  }

  const data: unknown = document.toJS() ?? {};
  const result = schema.safeParse(data);
  for (const issue of result.error?.issues ?? []) {
    const key = issue.path[0] === undefined ? undefined : String(issue.path[0]);
    if (issue.code === "unrecognized_keys") {
      for (const unknown of issue.keys) {
        problems.push({ file, line: keyLines.get(unknown) ?? 1, rule, message: `Unknown key "${unknown}". The spec doesn't allow it.` });
      }
    } else if (key !== undefined && !keyLines.has(key)) {
      problems.push({ file, line: 1, rule, message: `Missing required key "${key}".` });
    } else {
      const path = issue.path.join(".");
      problems.push({ file, line: (key && keyLines.get(key)) || 1, rule, message: path ? `${path}: ${issue.message}` : issue.message });
    }
  }

  return body;
}

/** ATX headings outside fenced code blocks, with 1-based line numbers in the original file. */
function headings(markdown: string, offset: number): { depth: number; text: string; line: number }[] {
  const found: { depth: number; text: string; line: number }[] = [];
  let fence: string | undefined;

  for (const [index, line] of markdown.split("\n").entries()) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = undefined;
      continue;
    }
    const heading = !fence && line.match(/^ {0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/);
    if (heading) found.push({ depth: heading[1]!.length, text: heading[2]!, line: offset + index + 1 });
  }

  return found;
}

import { LineCounter, parseDocument, isMap, isScalar } from "yaml";
import type { z } from "zod";
import { parseComponents } from "./components.js";
import type { ComponentRule } from "./components.js";
import { compareExerciseFilenames, exerciseSlugFromFilename, INTERVIEW_SLUG, isVideoPath, slugFromHeading, transcriptPathForVideo } from "./rules.js";
import { courseFrontmatterSchema, exerciseFrontmatterSchema, exerciseSlugSchema } from "./schemas.js";
import type { CourseFrontmatter } from "./schemas.js";

/**
 * Checks a course against SPEC.md. Takes the course's files as paths relative
 * to the course root (`COURSE.md`, `exercises/01-first-object.md`) mapped to
 * their contents, and doesn't touch the filesystem, so a CLI, a Worker, or a
 * test can call it. It also checks `.vtt` transcripts, which need a video next
 * to them with the same name. Videos' contents aren't read, so pass any string
 * for them. Other files are ignored.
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
  | "nested-course"
  | "duplicate-course"
  | "no-exercises"
  | "exercise-frontmatter"
  | "exercise-title"
  | "exercise-slug"
  | "duplicate-slug"
  | "transcript-format"
  | "transcript-video"
  | ComponentRule;

export const COURSE_FILE = "COURSE.md";
const exerciseFile = /^exercises\/[^/]+\.md$/;

export function lintCourse(files: Readonly<Record<string, string>>): LintProblem[] {
  return checkCourse(files).problems;
}

/**
 * Checks every course in a repo. Takes the repo's files as paths relative to
 * its root, like lintCourse. A course is a directory with a `COURSE.md`; one
 * at the root is the repo's only course. Also checks that courses don't nest
 * and that their names and URLs are unique.
 */
export function lintCourses(files: Readonly<Record<string, string>>): LintProblem[] {
  const dirs = Object.keys(files)
    .filter((path) => path === COURSE_FILE || path.endsWith(`/${COURSE_FILE}`))
    .map((path) => path.slice(0, -COURSE_FILE.length))
    .sort();

  if (dirs.length === 0) {
    return [{ file: COURSE_FILE, line: 1, rule: "course-missing", message: "Add a COURSE.md at the root of the course." }];
  }

  const problems: LintProblem[] = [];
  const names = new Map<string, string>();
  const urls = new Map<string, string>();

  for (const dir of dirs) {
    const file = `${dir}${COURSE_FILE}`;
    // dirs is sorted, so the last match is the closest.
    const parent = dirs.filter((other) => other !== dir && dir.startsWith(other)).pop();
    if (parent !== undefined) {
      const where = parent === "" ? "the repo's root" : parent.slice(0, -1);
      problems.push({ file, line: 1, rule: "nested-course", message: `This course is inside the course at ${where}. Courses can't contain other courses.` });
    }

    const course: Record<string, string> = {};
    for (const [path, contents] of Object.entries(files)) {
      if (path.startsWith(dir)) course[path.slice(dir.length)] = contents;
    }
    const result = checkCourse(course);
    for (const problem of result.problems) problems.push({ ...problem, file: `${dir}${problem.file}` });

    // Schools key progress by URL, so two courses with one URL would share it.
    const { name, metadata } = result.frontmatter ?? {};
    for (const [kind, value, seen] of [["name", name, names], ["metadata.url", metadata?.url, urls]] as const) {
      if (value === undefined) continue;
      const first = seen.get(value);
      if (first !== undefined) {
        problems.push({ file, line: 1, rule: "duplicate-course", message: `The ${kind} "${value}" is already used by ${first}.` });
      } else {
        seen.set(value, file);
      }
    }
  }

  return problems;
}

function checkCourse(files: Readonly<Record<string, string>>): { problems: LintProblem[]; frontmatter?: CourseFrontmatter } {
  const problems: LintProblem[] = [];
  const course = files[COURSE_FILE];

  if (course === undefined) {
    return { problems: [{ file: COURSE_FILE, line: 1, rule: "course-missing", message: "Add a COURSE.md at the root of the course." }] };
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
      const slug = exerciseSlugFromFilename(file.slice("exercises/".length));
      exercises.push({ slug, file, line: 1 });
      checkComponents(file, body.text, body.offset, slug, problems);
    }
  } else {
    // A single-file course: each ## section of COURSE.md is an exercise.
    const sections = courseHeadings.filter(({ depth }) => depth === 2);
    const lines = courseBody.text.split("\n");
    sections.forEach(({ text, line }, index) => {
      const slug = slugFromHeading(text);
      exercises.push({ slug, file: COURSE_FILE, line });
      // Each section runs to the next ## heading. Lines here are 1-based in the file.
      const end = sections[index + 1]?.line ?? courseBody.offset + lines.length + 1;
      const section = lines.slice(line - courseBody.offset, end - courseBody.offset - 1).join("\n");
      checkComponents(COURSE_FILE, section, line, slug, problems);
    });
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

  checkTranscripts(files, problems);

  return { problems, frontmatter: courseBody.data as CourseFrontmatter | undefined };
}

/** Adds problems with `.vtt` transcripts: each is WebVTT, next to a video with the same name. */
function checkTranscripts(files: Readonly<Record<string, string>>, problems: LintProblem[]): void {
  const transcripts = new Set(Object.keys(files).filter(isVideoPath).map(transcriptPathForVideo));
  for (const file of Object.keys(files).filter((path) => path.endsWith(".vtt")).sort()) {
    // A WebVTT file starts with "WEBVTT", after an optional byte order mark, then a space, tab, or line break.
    if (!/^\uFEFF?WEBVTT(?:[ \t\r\n]|$)/.test(files[file]!)) {
      problems.push({ file, line: 1, rule: "transcript-format", message: 'Start the transcript with a "WEBVTT" line: transcripts are WebVTT files.' });
    }
    if (!transcripts.has(file)) {
      problems.push({
        file,
        line: 1,
        rule: "transcript-video",
        message: `Put this transcript next to its video, with the same name: a video named ${file.slice(0, -".vtt".length)}.mp4, .webm, or .mov.`,
      });
    }
  }
}

/** Adds problems with an exercise's component tags. `offset` is the number of file lines before `body`. */
function checkComponents(file: string, body: string, offset: number, slug: string, problems: LintProblem[]): void {
  const { components, custom, problems: found } = parseComponents(body);
  for (const { line, rule, message } of found) problems.push({ file, line: offset + line, rule, message });
  if (slug !== INTERVIEW_SLUG) return;
  const tags = [...components.map(({ component, line }) => ({ tag: `course-${component.type}`, line })), ...custom];
  for (const { tag, line } of tags.sort((a, b) => a.line - b.line)) {
    problems.push({ file, line: offset + line, rule: "component-placement", message: `Interviews are plain prose, so they can't have a <${tag}>.` });
  }
}

/** Validates a file's frontmatter, adding any problems, and returns the body after it, with the frontmatter's data when it's valid. */
function checkFrontmatter(
  file: string,
  source: string,
  schema: z.ZodType,
  rule: LintRule,
  problems: LintProblem[],
  required: boolean,
): { text: string; offset: number; data?: unknown } {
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

  return result.success ? { ...body, data: result.data } : body;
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

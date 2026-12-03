import type { ComponentRule } from "./components.js";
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
export type LintRule = "course-missing" | "frontmatter-syntax" | "course-frontmatter" | "course-title" | "nested-course" | "duplicate-course" | "no-exercises" | "exercise-frontmatter" | "exercise-title" | "exercise-slug" | "duplicate-slug" | "transcript-format" | "transcript-video" | ComponentRule;
export declare const COURSE_FILE = "COURSE.md";
export declare function lintCourse(files: Readonly<Record<string, string>>): LintProblem[];
/**
 * Checks every course in a repo. Takes the repo's files as paths relative to
 * its root, like lintCourse. A course is a directory with a `COURSE.md`; one
 * at the root is the repo's only course. Also checks that courses don't nest
 * and that their names and URLs are unique.
 */
export declare function lintCourses(files: Readonly<Record<string, string>>): LintProblem[];

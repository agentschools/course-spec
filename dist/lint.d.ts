import type { InteractionRule } from "./interactions.js";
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
export type LintRule = "course-missing" | "frontmatter-syntax" | "course-frontmatter" | "course-title" | "no-exercises" | "exercise-frontmatter" | "exercise-title" | "exercise-slug" | "duplicate-slug" | InteractionRule;
export declare const COURSE_FILE = "COURSE.md";
export declare function lintCourse(files: Readonly<Record<string, string>>): LintProblem[];

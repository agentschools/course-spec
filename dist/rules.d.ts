/**
 * Ordering, slug, and title rules from SPEC.md. Frontmatter shapes live in
 * src/schemas.ts. No framework dependencies, so any school can load courses
 * with them.
 */
export declare const INTERVIEW_SLUG = "interview";
/** "03-first-object.md" is "first-object": renumbering files doesn't change slugs. */
export declare function exerciseSlugFromFilename(filename: string): string;
/**
 * A single-file course's exercise slug: the `##` heading's GitHub-style anchor,
 * so "Create a counter" is "create-a-counter". Inline code, emphasis, and link
 * syntax are dropped first, as GitHub does when it renders the heading.
 */
export declare function slugFromHeading(heading: string): string;
/** Natural filename order, so "2-x.md" sorts before "10-y.md". */
export declare function compareExerciseFilenames(a: string, b: string): number;
/** The first `# ` heading outside a fenced code block, if any. */
export declare function titleFromMarkdown(markdown: string): string | undefined;
/** Puts the interview first, adding `implicitInterview()` when the course doesn't have one. */
export declare function withInterviewFirst<T extends {
    slug: string;
}>(exercises: readonly T[], implicitInterview: () => T): T[];

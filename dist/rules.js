/**
 * Ordering, slug, and title rules from SPEC.md. Frontmatter shapes live in
 * src/schemas.ts. No framework dependencies, so any school can load courses
 * with them.
 */
export const INTERVIEW_SLUG = "interview";
/** "03-first-object.md" is "first-object": renumbering files doesn't change slugs. */
export function exerciseSlugFromFilename(filename) {
    return filename.replace(/\.md$/, "").replace(/^\d+[-_]/, "");
}
/**
 * A single-file course's exercise slug: the `##` heading's GitHub-style anchor,
 * so "Create a counter" is "create-a-counter". Inline code, emphasis, and link
 * syntax are dropped first, as GitHub does when it renders the heading.
 */
export function slugFromHeading(heading) {
    return heading
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[`*]/g, "")
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M} _-]/gu, "")
        .replaceAll(" ", "-");
}
/** Natural filename order, so "2-x.md" sorts before "10-y.md". */
export function compareExerciseFilenames(a, b) {
    return a.localeCompare(b, "en", { numeric: true });
}
/** The first `# ` heading outside a fenced code block, if any. */
export function titleFromMarkdown(markdown) {
    let fence;
    for (const line of markdown.split("\n")) {
        const marker = line.match(/^\s*(```|~~~)/)?.[1];
        if (marker) {
            if (!fence)
                fence = marker;
            else if (marker === fence)
                fence = undefined;
            continue;
        }
        const heading = !fence && line.match(/^#\s+(.+?)\s*#*\s*$/);
        if (heading)
            return heading[1];
    }
    return undefined;
}
/** Video files a course can store, which can each have a transcript. */
export const VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov"];
/** Whether a path is a video file, by its extension. */
export function isVideoPath(path) {
    return VIDEO_EXTENSIONS.some((extension) => path.toLowerCase().endsWith(extension));
}
/** A video's transcript: the WebVTT file next to it with the same name, so "assets/intro.mp4" is "assets/intro.vtt". */
export function transcriptPathForVideo(path) {
    return path.replace(/\.[^./]+$/, ".vtt");
}
/** Puts the interview first, adding `implicitInterview()` when the course doesn't have one. */
export function withInterviewFirst(exercises, implicitInterview) {
    const interview = exercises.find((exercise) => exercise.slug === INTERVIEW_SLUG);
    return [interview ?? implicitInterview(), ...exercises.filter((exercise) => exercise !== interview)];
}

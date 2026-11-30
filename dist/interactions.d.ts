import type { Interaction } from "./schemas.js";
/**
 * Finds and checks the `course-*` interaction tags in an exercise body, as
 * SPEC.md describes them. Pass the body without frontmatter. Lines are 1-based
 * and offsets are into the string you passed, so a school can replace each
 * block when it renders the exercise. A Markdown parser alone isn't enough here:
 * blank lines inside a tag split it across several HTML blocks.
 */
export interface ParsedInteraction {
    interaction: Interaction;
    /** Line of the opening tag. */
    line: number;
    /** Offsets of the whole block, from `<course-…>` through its closing tag. */
    start: number;
    end: number;
}
export type InteractionRule = "interaction-syntax" | "interaction-unknown" | "interaction-invalid" | "interaction-placement" | "duplicate-interaction-id";
export interface InteractionProblem {
    line: number;
    rule: InteractionRule;
    message: string;
}
export declare function parseInteractions(markdown: string): {
    interactions: ParsedInteraction[];
    problems: InteractionProblem[];
};
export declare const INTERACTION_TAGS: string[];

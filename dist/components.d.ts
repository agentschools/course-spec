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
 * reported and ignored. Blocks that still can't be used, an unknown tag, a
 * component with errors, or a block that's never closed, come back as fallbacks,
 * whose text a school passes to the agent.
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
/** A `course-*` block that isn't a parsed spec component: a custom component, an unknown tag, a component with errors, or a block that's never closed. */
export interface Block {
    tag: string;
    line: number;
    start: number;
    end: number;
}
export type ComponentRule = "component-syntax" | "component-unknown" | "component-invalid" | "component-placement" | "duplicate-component-id";
export interface ComponentProblem {
    line: number;
    rule: ComponentRule;
    message: string;
}
export declare function parseComponents(markdown: string): {
    components: ParsedComponent[];
    custom: Block[];
    fallbacks: Block[];
    problems: ComponentProblem[];
};
export declare const COMPONENT_TAGS: string[];

import type { Component } from "./schemas.js";
/**
 * Finds and checks the interactive components (`course-*` tags) in an exercise body, as
 * SPEC.md describes them. Pass the body without frontmatter. Lines are 1-based
 * and offsets are into the string you passed, so a school can replace each
 * block when it renders the exercise. A Markdown parser alone isn't enough here:
 * blank lines inside a tag split it across several HTML blocks.
 */
export interface ParsedComponent {
    component: Component;
    /** Line of the opening tag. */
    line: number;
    /** Offsets of the whole block, from `<course-…>` through its closing tag. */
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
    problems: ComponentProblem[];
};
export declare const COMPONENT_TAGS: string[];

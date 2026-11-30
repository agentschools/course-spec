import { z } from "zod";
export declare const courseNameSchema: z.ZodString;
export declare const exerciseSlugSchema: z.ZodString;
export declare const courseFrontmatterSchema: z.ZodObject<{
    name: z.ZodString;
    description: z.ZodString;
    license: z.ZodOptional<z.ZodString>;
    compatibility: z.ZodOptional<z.ZodString>;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
}, z.core.$strict>;
/** Exercise file frontmatter. Everything is optional, the body is the exercise. */
export declare const exerciseFrontmatterSchema: z.ZodObject<{
    description: z.ZodOptional<z.ZodString>;
    "agent-instructions": z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export type CourseFrontmatter = z.infer<typeof courseFrontmatterSchema>;
export type ExerciseFrontmatter = z.infer<typeof exerciseFrontmatterSchema>;
/**
 * Interactions: the `course-*` tags in an exercise body, as parsed by
 * `parseInteractions`. Text that can hold Markdown is kept as Markdown source.
 * The limits are the spec's, so a course that fits in one school fits in all.
 */
export declare const INTERACTION_LIMITS: {
    readonly choices: {
        readonly min: 2;
        readonly max: 8;
    };
    readonly targets: {
        readonly min: 2;
        readonly max: 8;
    };
    readonly items: {
        readonly max: 16;
    };
    readonly criteria: {
        readonly max: 8;
    };
    readonly prompt: 1024;
    readonly plainText: 512;
    readonly longText: 2048;
};
export declare const interactionIdSchema: z.ZodString;
export declare const questionSchema: z.ZodObject<{
    type: z.ZodLiteral<"question">;
    id: z.ZodOptional<z.ZodString>;
    prompt: z.ZodString;
    goal: z.ZodOptional<z.ZodString>;
    sampleAnswer: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const quizSchema: z.ZodObject<{
    type: z.ZodLiteral<"quiz">;
    id: z.ZodString;
    required: z.ZodBoolean;
    prompt: z.ZodString;
    choices: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        correct: z.ZodBoolean;
        feedback: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    answer: z.ZodOptional<z.ZodString>;
    rubric: z.ZodOptional<z.ZodArray<z.ZodString>>;
    explanation: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const matchingSchema: z.ZodObject<{
    type: z.ZodLiteral<"matching">;
    id: z.ZodString;
    prompt: z.ZodString;
    targets: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
    }, z.core.$strict>>;
    items: z.ZodArray<z.ZodObject<{
        match: z.ZodString;
        label: z.ZodString;
    }, z.core.$strict>>;
    explanation: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const teachBackSchema: z.ZodObject<{
    type: z.ZodLiteral<"teach-back">;
    id: z.ZodString;
    prompt: z.ZodString;
    rubric: z.ZodArray<z.ZodString>;
    sampleAnswer: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const verbatimSchema: z.ZodObject<{
    type: z.ZodLiteral<"verbatim">;
    content: z.ZodString;
}, z.core.$strict>;
export declare const interactionSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"question">;
    id: z.ZodOptional<z.ZodString>;
    prompt: z.ZodString;
    goal: z.ZodOptional<z.ZodString>;
    sampleAnswer: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"quiz">;
    id: z.ZodString;
    required: z.ZodBoolean;
    prompt: z.ZodString;
    choices: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        correct: z.ZodBoolean;
        feedback: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    answer: z.ZodOptional<z.ZodString>;
    rubric: z.ZodOptional<z.ZodArray<z.ZodString>>;
    explanation: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"matching">;
    id: z.ZodString;
    prompt: z.ZodString;
    targets: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
    }, z.core.$strict>>;
    items: z.ZodArray<z.ZodObject<{
        match: z.ZodString;
        label: z.ZodString;
    }, z.core.$strict>>;
    explanation: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"teach-back">;
    id: z.ZodString;
    prompt: z.ZodString;
    rubric: z.ZodArray<z.ZodString>;
    sampleAnswer: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"verbatim">;
    content: z.ZodString;
}, z.core.$strict>], "type">;
export type Interaction = z.infer<typeof interactionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Quiz = z.infer<typeof quizSchema>;
export type Matching = z.infer<typeof matchingSchema>;
export type TeachBack = z.infer<typeof teachBackSchema>;
export type Verbatim = z.infer<typeof verbatimSchema>;

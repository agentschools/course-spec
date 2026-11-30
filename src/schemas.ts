import { z } from "zod";

/**
 * Frontmatter of `COURSE.md` and exercise files, as SPEC.md describes them.
 * `COURSE.md` loosely follows the Agent Skills spec
 * (https://agentskills.io/specification): same field set as `SKILL.md`.
 * Both are strict, so a misspelled key fails instead of being silently dropped.
 */

/** Same rules as an Agent Skills `name`: lowercase letters, numbers, and single hyphens. */
const namePattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const nameError = { error: "Use only lowercase letters, numbers, and single hyphens." };

export const courseNameSchema = z.string().min(1).max(64).regex(namePattern, nameError).meta({
  description: "Stable course name. Lowercase letters, numbers, and single hyphens.",
  example: "durable-objects",
});

export const exerciseSlugSchema = z.string().min(1).max(64).regex(namePattern, nameError).meta({
  description:
    'Stable exercise slug: the exercise\'s filename without ".md" or a leading number prefix ("01-first-object.md" is "first-object"), or a single-file course\'s `##` heading anchor.',
  example: "first-object",
});

export const courseFrontmatterSchema = z.strictObject({
  name: courseNameSchema,
  description: z.string().min(1).max(1024).meta({
    description: "What the course teaches and who it's for.",
  }),
  license: z.string().min(1).optional(),
  compatibility: z.string().min(1).max(500).optional().meta({
    description: "Prerequisites: accounts, tools, or courses the student needs first.",
  }),
  metadata: z.record(z.string(), z.string()).optional().meta({
    description: "Anything else, as strings. The spec defines `author` and `url`.",
  }),
});

/** Exercise file frontmatter. Everything is optional, the body is the exercise. */
export const exerciseFrontmatterSchema = z.strictObject({
  description: z.string().min(1).optional(),
  "agent-instructions": z.string().min(1).optional(),
});

export type CourseFrontmatter = z.infer<typeof courseFrontmatterSchema>;
export type ExerciseFrontmatter = z.infer<typeof exerciseFrontmatterSchema>;

/**
 * Interactions: the `course-*` tags in an exercise body, as parsed by
 * `parseInteractions`. Text that can hold Markdown is kept as Markdown source.
 * The limits are the spec's, so a course that fits in one school fits in all.
 */

export const INTERACTION_LIMITS = {
  choices: { min: 2, max: 8 },
  targets: { min: 2, max: 8 },
  items: { max: 16 },
  criteria: { max: 8 },
  prompt: 1024,
  plainText: 512,
  longText: 2048,
} as const;

const limit = (max: number) => `Keep it to ${max.toLocaleString("en-US")} characters or fewer.`;

export const interactionIdSchema = z.string().min(1).max(64).regex(namePattern, nameError).meta({
  description: "Stable ID, unique within the exercise (or within its tag, for choices and targets). Same rules as a slug.",
  example: "stop-mixing",
});

/** Markdown source: `<prompt>`, `<explanation>`, `<goal>`, and `<sample-answer>`. */
const promptSchema = z.string().min(1).max(INTERACTION_LIMITS.prompt, limit(INTERACTION_LIMITS.prompt));
const longTextSchema = z.string().min(1).max(INTERACTION_LIMITS.longText, limit(INTERACTION_LIMITS.longText));

/** One line of plain text: `<choice>`, `<target>`, `<item>`, `<answer>`, and `<criterion>`. */
const plainTextSchema = z
  .string()
  .min(1)
  .max(INTERACTION_LIMITS.plainText, limit(INTERACTION_LIMITS.plainText))
  .regex(/^[^\n]*$/, { error: "Keep it on one line." })
  .refine((text) => !/`|\*\*|__|\[[^\]]*\]\([^)]*\)/.test(text), { error: "Use plain text here, not Markdown." });

const rubricSchema = z
  .array(plainTextSchema)
  .min(1, "Add at least one <criterion>.")
  .max(INTERACTION_LIMITS.criteria.max, `Use at most ${INTERACTION_LIMITS.criteria.max} criteria.`);

const unique = (ids: string[]) => new Set(ids).size === ids.length;

export const questionSchema = z.strictObject({
  type: z.literal("question"),
  id: interactionIdSchema.optional(),
  prompt: promptSchema,
  goal: longTextSchema.optional(),
  sampleAnswer: longTextSchema.optional(),
});

export const quizSchema = z
  .strictObject({
    type: z.literal("quiz"),
    id: interactionIdSchema,
    required: z.boolean(),
    prompt: promptSchema,
    choices: z
      .array(
        z.strictObject({
          id: interactionIdSchema,
          label: plainTextSchema,
          correct: z.boolean(),
          feedback: longTextSchema.optional(),
        }),
      )
      .max(INTERACTION_LIMITS.choices.max, `Use at most ${INTERACTION_LIMITS.choices.max} choices.`),
    answer: plainTextSchema.optional(),
    rubric: rubricSchema.optional(),
    explanation: longTextSchema.optional(),
  })
  .superRefine((quiz, ctx) => {
    const issue = (message: string, path: PropertyKey[] = []) => ctx.addIssue({ code: "custom", message, path });
    if (quiz.choices.length === 0) {
      if (quiz.answer === undefined) issue(`Add ${INTERACTION_LIMITS.choices.min} to ${INTERACTION_LIMITS.choices.max} <choice>s, or an <answer> for a short-answer quiz.`);
      return;
    }
    if (quiz.answer !== undefined) issue("Use either <choice>s or an <answer>, not both.", ["answer"]);
    if (quiz.rubric !== undefined) issue("A <rubric> is only allowed in a short-answer quiz, with an <answer>.", ["rubric"]);
    if (quiz.choices.length < INTERACTION_LIMITS.choices.min) issue(`Add at least ${INTERACTION_LIMITS.choices.min} choices.`, ["choices"]);
    if (quiz.choices.filter((choice) => choice.correct).length !== 1) issue("Mark exactly one <choice> correct.", ["choices"]);
    if (!unique(quiz.choices.map((choice) => choice.id))) issue("Give every <choice> a different id.", ["choices"]);
  });

export const matchingSchema = z
  .strictObject({
    type: z.literal("matching"),
    id: interactionIdSchema,
    prompt: promptSchema,
    targets: z
      .array(z.strictObject({ id: interactionIdSchema, label: plainTextSchema }))
      .min(INTERACTION_LIMITS.targets.min, `Add at least ${INTERACTION_LIMITS.targets.min} <target>s.`)
      .max(INTERACTION_LIMITS.targets.max, `Use at most ${INTERACTION_LIMITS.targets.max} targets.`),
    items: z
      .array(z.strictObject({ match: interactionIdSchema, label: plainTextSchema }))
      .min(1, "Add at least one <item>.")
      .max(INTERACTION_LIMITS.items.max, `Use at most ${INTERACTION_LIMITS.items.max} items.`),
    explanation: longTextSchema.optional(),
  })
  .superRefine((matching, ctx) => {
    const ids = matching.targets.map((target) => target.id);
    if (!unique(ids)) ctx.addIssue({ code: "custom", message: "Give every <target> a different id.", path: ["targets"] });
    matching.items.forEach((item, index) => {
      if (!ids.includes(item.match)) {
        ctx.addIssue({ code: "custom", message: `match="${item.match}" doesn't name a <target>.`, path: ["items", index] });
      }
    });
    matching.targets.forEach((target, index) => {
      if (!matching.items.some((item) => item.match === target.id)) {
        ctx.addIssue({ code: "custom", message: `No <item> matches the "${target.id}" target.`, path: ["targets", index] });
      }
    });
  });

export const teachBackSchema = z.strictObject({
  type: z.literal("teach-back"),
  id: interactionIdSchema,
  prompt: promptSchema,
  rubric: rubricSchema,
  sampleAnswer: longTextSchema.optional(),
});

export const verbatimSchema = z.strictObject({
  type: z.literal("verbatim"),
  content: z.string().min(1, "Add the prose to deliver as written."),
});

export const interactionSchema = z.discriminatedUnion("type", [
  questionSchema,
  quizSchema,
  matchingSchema,
  teachBackSchema,
  verbatimSchema,
]);

export type Interaction = z.infer<typeof interactionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Quiz = z.infer<typeof quizSchema>;
export type Matching = z.infer<typeof matchingSchema>;
export type TeachBack = z.infer<typeof teachBackSchema>;
export type Verbatim = z.infer<typeof verbatimSchema>;

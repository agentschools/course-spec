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

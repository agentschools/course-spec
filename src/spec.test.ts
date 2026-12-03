import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { compareExerciseFilenames, exerciseSlugFromFilename, INTERVIEW_SLUG, slugFromHeading, transcriptPathForVideo, VIDEO_EXTENSIONS } from "./rules.js";
import { COMPONENT_TAGS, parseComponents } from "./components.js";
import { courseFrontmatterSchema, courseNameSchema, exerciseFrontmatterSchema, exerciseSlugSchema, COMPONENT_LIMITS } from "./schemas.js";

// SPEC.md describes the format in prose. These check its claims and examples
// against the code, so the two can't drift apart.
const spec = readFileSync(new URL("../SPEC.md", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

/** Every ```html example in a document that contains a component. */
function componentExamples(doc: string): string[] {
  return [...doc.matchAll(/```html\n([\s\S]*?)```/g)].map(([, html]) => html!).filter((html) => html.includes("<course-"));
}

/** Frontmatter of every ```markdown example in the spec, by its title. */
function exampleFrontmatter(): { title: string; data: unknown }[] {
  return [...spec.matchAll(/```markdown title="([^"]+)"\n---\n([\s\S]*?)\n---\n/g)].map(([, title, yaml]) => ({
    title,
    data: parseYaml(yaml),
  }));
}

describe("SPEC.md", () => {
  it("has examples whose frontmatter passes the schemas", () => {
    const examples = exampleFrontmatter();
    expect(examples.length).toBeGreaterThan(0);
    for (const { title, data } of examples) {
      const schema = title === "COURSE.md" ? courseFrontmatterSchema : exerciseFrontmatterSchema;
      expect(schema.safeParse(data).error, title).toBeUndefined();
    }
  });

  it("uses example names that pass the naming rules, and states the real length limits", () => {
    for (const [, name] of spec.matchAll(/^name: (.+)$/gm)) {
      expect(courseNameSchema.safeParse(name).success, name).toBe(true);
    }
    expect(spec).toContain(`at most ${courseNameSchema.maxLength} characters`);
    expect(spec).toContain(`at most ${courseFrontmatterSchema.shape.description.maxLength?.toLocaleString("en-US")} characters`);
    expect(spec).toContain(`at most ${courseFrontmatterSchema.shape.compatibility.unwrap().maxLength} characters`);
  });

  it("describes the real slug, order, and interview rules", () => {
    expect(exerciseSlugFromFilename("01-first-object.md")).toBe("first-object");
    expect(spec).toContain("`01-first-object.md` is `first-object`");
    expect(compareExerciseFilenames("2-alarms.md", "10-cleanup.md")).toBeLessThan(0);
    expect(spec).toContain("`2-alarms.md` comes before `10-cleanup.md`");
    expect(spec).toContain(`slug \`${INTERVIEW_SLUG}\``);
    expect(slugFromHeading("Create a counter")).toBe("create-a-counter");
    expect(spec).toContain("`## Create a counter` is `create-a-counter`");
    expect(exerciseSlugSchema.safeParse("your-first-object").success).toBe(true);
  });
});

describe("SPEC.md videos", () => {
  it("names the real video extensions, and its example transcript is next to its video", () => {
    expect(spec).toContain(`Exercises can include videos stored in the course: ${VIDEO_EXTENSIONS.map((ext) => `\`${ext}\``).join(", ").replace(/, (?=[^,]*$)/, ", or ")} files`);
    expect(spec).toContain(`└── ${transcriptPathForVideo("prepare-the-batter.mp4")}`);
    expect(spec).toContain(`src="../${transcriptPathForVideo("assets/prepare-the-batter.mp4")}"`);
  });
});

describe("SPEC.md components", () => {
  it("has component examples that parse without problems", () => {
    const examples = componentExamples(spec);
    expect(examples.length).toBeGreaterThanOrEqual(COMPONENT_TAGS.length);
    for (const tag of COMPONENT_TAGS) expect(examples.some((html) => html.startsWith(`<${tag}`)), tag).toBe(true);
    for (const html of examples) expect(parseComponents(html).problems, html).toEqual([]);
  });

  it("states the real limits", () => {
    const { choices, targets, items, criteria, prompt, plainText, longText } = COMPONENT_LIMITS;
    expect(spec).toContain(`${choices.min} to ${choices.max} choices, ${targets.min} to ${targets.max} targets, up to ${items.max} items, and up to ${criteria.max} criteria`);
    expect(spec).toContain(`Prompts can be up to ${prompt.toLocaleString("en-US")} characters`);
    expect(spec).toContain(`can be up to ${plainText}.`);
    expect(spec).toContain(`can be up to ${longText.toLocaleString("en-US")}.`);
  });
});

describe("README.md components", () => {
  it("has one example of each component, and they parse without problems", () => {
    const examples = componentExamples(readme);
    for (const tag of COMPONENT_TAGS) expect(examples.filter((html) => html.startsWith(`<${tag}`)), tag).toHaveLength(1);
    for (const html of examples) expect(parseComponents(html).problems, html).toEqual([]);
  });
});

describe("create-course skill", () => {
  it("has SKILL.md frontmatter that follows the Agent Skills spec", () => {
    const skill = readFileSync(new URL("../skills/create-course/SKILL.md", import.meta.url), "utf8");
    const data = parseYaml(skill.match(/^---\n([\s\S]*?)\n---\n/)![1]);
    // A skill's frontmatter fields are the same as a course's, and `name` matches its directory.
    expect(courseFrontmatterSchema.safeParse(data).error).toBeUndefined();
    expect(data.name).toBe("create-course");
  });
});

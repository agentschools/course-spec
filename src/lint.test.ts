import { describe, expect, it } from "vitest";
import { lintCourse } from "./lint.js";

const course = `---
name: durable-objects
description: "Build stateful apps on Cloudflare with Durable Objects."
---

# Durable Objects

An introduction.
`;

const exercise = (title: string, frontmatter = "") => `${frontmatter ? `---\n${frontmatter}\n---\n\n` : ""}# ${title}\n\nBody.\n`;

const rules = (files: Record<string, string>) => lintCourse(files).map(({ rule }) => rule);

describe("lintCourse", () => {
  it("passes a valid repo course", () => {
    expect(
      lintCourse({
        "COURSE.md": course,
        "exercises/00-interview.md": exercise("Interview"),
        "exercises/01-first-object.md": exercise("Create a counter", 'description: "Build a counter."'),
      }),
    ).toEqual([]);
  });

  it("passes a valid single-file course", () => {
    expect(lintCourse({ "COURSE.md": `${course}\n## Create a namespace\n\n...\n\n## Read it back\n\n...\n` })).toEqual([]);
  });

  it("ignores files outside COURSE.md and exercises/*.md", () => {
    expect(
      lintCourse({
        "COURSE.md": course,
        "README.md": "no title",
        "exercises/01-a.md": exercise("A"),
        "exercises/images/diagram.md": "nested",
        "resources/notes.md": "---\ntags: [x]\n---\n",
      }),
    ).toEqual([]);
  });

  it("requires COURSE.md", () => {
    expect(lintCourse({ "exercises/01-a.md": exercise("A") })).toEqual([
      { file: "COURSE.md", line: 1, rule: "course-missing", message: "Add a COURSE.md at the root of the course." },
    ]);
  });

  it("requires COURSE.md frontmatter, name, and description", () => {
    expect(rules({ "COURSE.md": "# Title\n\n## One\n" })).toEqual(["course-frontmatter"]);
    expect(lintCourse({ "COURSE.md": "---\nname: x\n---\n\n# Title\n\n## One\n" })).toEqual([
      { file: "COURSE.md", line: 1, rule: "course-frontmatter", message: 'Missing required key "description".' },
    ]);
  });

  it("points at the line of an unknown or invalid key", () => {
    const problems = lintCourse({
      "COURSE.md": '---\nname: Not_Valid\ndescription: "x"\ntags: [a]\n---\n\n# T\n\n## One\n',
    });
    expect(problems).toEqual([
      expect.objectContaining({ line: 2, rule: "course-frontmatter", message: expect.stringMatching(/^name: /) }),
      { file: "COURSE.md", line: 4, rule: "course-frontmatter", message: 'Unknown key "tags". The spec doesn\'t allow it.' },
    ]);
  });

  it("reports YAML errors and unclosed frontmatter", () => {
    expect(lintCourse({ "COURSE.md": '---\nname: x\ndescription: "unclosed\n---\n# T\n' })[0]).toMatchObject({
      rule: "frontmatter-syntax",
    });
    expect(lintCourse({ "COURSE.md": "---\nname: x\n" })[0]).toMatchObject({ line: 1, rule: "frontmatter-syntax" });
  });

  it("requires a # title in COURSE.md", () => {
    expect(lintCourse({ "COURSE.md": course.replace("# Durable Objects", "Intro."), "exercises/01-a.md": exercise("A") })).toEqual([
      { file: "COURSE.md", line: 5, rule: "course-title", message: "Add a # title after the frontmatter." },
    ]);
  });

  it("requires at least one exercise", () => {
    expect(rules({ "COURSE.md": course })).toEqual(["no-exercises"]);
  });

  it("checks exercise frontmatter keys", () => {
    const problems = lintCourse({
      "COURSE.md": course,
      "exercises/01-a.md": exercise("A", 'description: "x"\ntags: ["overview"]'),
    });
    expect(problems).toEqual([
      { file: "exercises/01-a.md", line: 3, rule: "exercise-frontmatter", message: 'Unknown key "tags". The spec doesn\'t allow it.' },
    ]);
  });

  it("requires a # title in every exercise, ignoring code fences and frontmatter", () => {
    const problems = lintCourse({
      "COURSE.md": course,
      "exercises/01-a.md": "---\ndescription: x\n---\n\n```sh\n# a comment\n```\n\n## Step\n",
      "exercises/02-b.md": exercise("B"),
    });
    expect(problems).toEqual([
      { file: "exercises/01-a.md", line: 4, rule: "exercise-title", message: "Add a # title: an exercise's title is its first # heading." },
    ]);
  });

  it("checks slugs from filenames", () => {
    expect(lintCourse({ "COURSE.md": course, "exercises/01-First_Object.md": exercise("A") })).toEqual([
      expect.objectContaining({ file: "exercises/01-First_Object.md", rule: "exercise-slug" }),
    ]);
  });

  it("reports duplicate slugs", () => {
    expect(
      lintCourse({ "COURSE.md": course, "exercises/01-deploy.md": exercise("A"), "exercises/02-deploy.md": exercise("B") }),
    ).toEqual([
      { file: "exercises/02-deploy.md", line: 1, rule: "duplicate-slug", message: 'The slug "deploy" is already used by exercises/01-deploy.md.' },
    ]);
  });

  it("checks slugs from a single-file course's ## headings", () => {
    const problems = lintCourse({ "COURSE.md": `${course}\n## Read it back\n\n## Read it back\n\n## Step 1 – setup\n` });
    expect(problems).toEqual([
      { file: "COURSE.md", line: 12, rule: "duplicate-slug", message: 'The slug "read-it-back" is already used by the section on line 10.' },
      expect.objectContaining({ line: 14, rule: "exercise-slug" }),
    ]);
  });

  it("checks interaction tags, with file lines after the frontmatter", () => {
    const quiz = '<course-quiz id="q">\n  <prompt>Q?</prompt>\n  <answer>A</answer>\n  <hint>H</hint>\n</course-quiz>\n';
    expect(lintCourse({ "COURSE.md": course, "exercises/01-a.md": `---\ndescription: x\n---\n\n# A\n\n${quiz}` })).toEqual([
      { file: "exercises/01-a.md", line: 10, rule: "interaction-unknown", message: "<hint> isn't allowed in <course-quiz>." },
    ]);
  });

  it("doesn't allow interactions in the interview", () => {
    const question = "<course-question>\n  <prompt>What do you want to build?</prompt>\n</course-question>\n";
    expect(lintCourse({ "COURSE.md": course, "exercises/00-interview.md": `# Interview\n\n${question}` })).toEqual([
      { file: "exercises/00-interview.md", line: 3, rule: "interaction-placement", message: "Interviews are plain prose, so they can't have a <course-question>." },
    ]);
  });

  it("checks a single-file course's interactions section by section", () => {
    const question = (id: string) => `<course-question id="${id}">\n  <prompt>Q?</prompt>\n</course-question>\n`;
    // Each ## section is its own exercise: a question can end one, and IDs only need to be unique within it.
    const file = `${course}\n## One\n\n${question("same")}\n## Two\n\nText.\n\n${question("same")}`;
    expect(lintCourse({ "COURSE.md": file })).toEqual([]);
    const misplaced = `${course}\n## One\n\n${question("q")}\nMore.\n\n## Two\n`;
    expect(lintCourse({ "COURSE.md": misplaced })).toEqual([
      expect.objectContaining({ file: "COURSE.md", line: 12, rule: "interaction-placement" }),
    ]);
  });
});

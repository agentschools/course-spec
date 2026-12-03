import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Runs the committed build in plain Node, the way `npx` does. script/test
// checks that dist/ matches the source before the tests run.
const cli = new URL("../dist/cli.js", import.meta.url).pathname;

function run(args: string[], cwd: string): { status: number; output: string } {
  try {
    return { status: 0, output: execFileSync("node", [cli, ...args], { cwd, encoding: "utf8", stdio: "pipe" }) };
  } catch (error) {
    const { status, stdout, stderr } = error as { status: number; stdout: string; stderr: string };
    return { status, output: stdout + stderr };
  }
}

function courseDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "course-spec-"));
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), contents);
  }
  return dir;
}

const course = '---\nname: kv\ndescription: "Use KV."\n---\n\n# KV\n';

describe("course-spec lint", () => {
  it("exits 0 for a valid course", () => {
    const dir = courseDir({ "COURSE.md": course, "exercises/01-a.md": "# A\n" });
    expect(run(["lint"], dir)).toEqual({ status: 0, output: "No problems found in 2 files.\n" });
  });

  it("prints problems with paths and lines, and exits 1", () => {
    const dir = courseDir({ "COURSE.md": course, "exercises/01-a.md": "---\ntags: [x]\n---\n\n# A\n" });
    expect(run(["lint", "."], dir)).toEqual({
      status: 1,
      output: 'exercises/01-a.md:2: Unknown key "tags". The spec doesn\'t allow it. (exercise-frontmatter)\n\n1 problem found.\n',
    });
  });

  it("lints a single-file course by its path", () => {
    const dir = courseDir({ "kv.md": `${course}\n## Create a namespace\n` });
    expect(run(["lint", "kv.md"], dir)).toEqual({ status: 0, output: "No problems found in 1 file.\n" });
  });

  it("lints every course in a directory, skipping node_modules and dot-directories", () => {
    const dir = courseDir({
      "node_modules/x/COURSE.md": "ignored",
      ".cache/COURSE.md": "ignored",
      "courses/kv/COURSE.md": course,
      "courses/kv/exercises/01-a.md": "# A\n",
      "courses/workers/COURSE.md": course.replace("kv", "workers"),
      "courses/workers/exercises/01-a.md": "no title\n",
    });
    expect(run(["lint"], dir)).toEqual({
      status: 1,
      output: expect.stringMatching(/^courses\/workers\/exercises\/01-a\.md:1: .*\(exercise-title\)\n\n1 problem found\.\n$/),
    });
    expect(run(["lint", "courses/kv"], dir)).toEqual({ status: 0, output: "No problems found in 2 files.\n" });
    writeFileSync(join(dir, "courses/workers/exercises/01-a.md"), "# A\n");
    expect(run(["lint"], dir)).toEqual({ status: 0, output: "No problems found in 2 courses, 4 files.\n" });
  });

  it("skips files git ignores", () => {
    const dir = courseDir({ ".gitignore": "dist/\n", "COURSE.md": course, "exercises/01-a.md": "# A\n", "dist/kv/COURSE.md": course });
    execFileSync("git", ["init", "-q"], { cwd: dir });
    expect(run(["lint"], dir)).toEqual({ status: 0, output: "No problems found in 2 files.\n" });
  });

  it("checks transcripts next to videos", () => {
    const dir = courseDir({ "COURSE.md": course, "exercises/01-a.md": "# A\n", "assets/intro.mp4": "\0binary", "assets/intro.vtt": "WEBVTT\n" });
    expect(run(["lint"], dir)).toEqual({ status: 0, output: "No problems found in 4 files.\n" });
    writeFileSync(join(dir, "assets/intro.vtt"), "not a transcript\n");
    expect(run(["lint"], dir)).toMatchObject({ status: 1, output: expect.stringContaining("assets/intro.vtt:1: ") });
  });

  it("reports a missing COURSE.md in the path it was given", () => {
    const dir = courseDir({ "courses/README.md": "# Courses\n" });
    expect(run(["lint", "courses"], dir)).toMatchObject({ status: 1, output: expect.stringContaining("courses/COURSE.md:1:") });
  });

  it("exits 2 with usage for an unknown command or missing path", () => {
    expect(run([], tmpdir())).toMatchObject({ status: 2, output: expect.stringContaining("Usage: course-spec lint") });
    expect(run(["lint", "does-not-exist"], tmpdir())).toMatchObject({ status: 2, output: expect.stringContaining("no such file") });
  });
});

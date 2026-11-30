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

  it("exits 2 with usage for an unknown command or missing path", () => {
    expect(run([], tmpdir())).toMatchObject({ status: 2, output: expect.stringContaining("Usage: course-spec lint") });
    expect(run(["lint", "does-not-exist"], tmpdir())).toMatchObject({ status: 2, output: expect.stringContaining("no such file") });
  });
});

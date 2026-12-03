import { describe, expect, it } from "vitest";
import {
  compareExerciseFilenames,
  exerciseSlugFromFilename,
  isVideoPath,
  slugFromHeading,
  transcriptPathForVideo,
  titleFromMarkdown,
  withInterviewFirst,
} from "./rules.js";

describe("exerciseSlugFromFilename", () => {
  it("drops .md and a leading number prefix", () => {
    expect(exerciseSlugFromFilename("03-first-object.md")).toBe("first-object");
    expect(exerciseSlugFromFilename("10_websockets.md")).toBe("websockets");
    expect(exerciseSlugFromFilename("interview.md")).toBe("interview");
  });

  it("keeps numbers after the prefix", () => {
    expect(exerciseSlugFromFilename("01-r2-buckets.md")).toBe("r2-buckets");
  });
});

describe("slugFromHeading", () => {
  it("makes a GitHub-style anchor", () => {
    expect(slugFromHeading("Create a counter")).toBe("create-a-counter");
    expect(slugFromHeading("Use `wrangler` with **R2**")).toBe("use-wrangler-with-r2");
    expect(slugFromHeading("Read the [docs](https://example.com)!")).toBe("read-the-docs");
  });
});

describe("compareExerciseFilenames", () => {
  it("sorts number prefixes naturally", () => {
    expect(["10-c.md", "2-b.md", "1-a.md"].sort(compareExerciseFilenames)).toEqual(["1-a.md", "2-b.md", "10-c.md"]);
  });
});

describe("titleFromMarkdown", () => {
  it("finds the first # heading", () => {
    expect(titleFromMarkdown("\n# Deploy a Worker\n\nBody\n\n## Step 1")).toBe("Deploy a Worker");
  });

  it("ignores # lines inside fenced code blocks", () => {
    expect(titleFromMarkdown("```bash\n# install it\nnpm i -g cf\n```\n\n# CLI\n")).toBe("CLI");
  });

  it("returns undefined when there's no # heading", () => {
    expect(titleFromMarkdown("## Only h2\n")).toBeUndefined();
  });
});

describe("withInterviewFirst", () => {
  const implicit = (): { slug: string; implicit?: boolean } => ({ slug: "interview", implicit: true });

  it("moves an existing interview to the front", () => {
    const exercises = [{ slug: "models" }, { slug: "interview" }, { slug: "cli" }];
    expect(withInterviewFirst(exercises, implicit).map((exercise) => exercise.slug)).toEqual(["interview", "models", "cli"]);
  });

  it("adds an implicit interview when there isn't one", () => {
    const result = withInterviewFirst([{ slug: "deploy" }], implicit);
    expect(result[0]).toEqual({ slug: "interview", implicit: true });
    expect(result.map((exercise) => exercise.slug)).toEqual(["interview", "deploy"]);
  });
});

describe("videos and transcripts", () => {
  it("recognizes video files by extension", () => {
    expect(["a.mp4", "a.webm", "a.MOV"].map(isVideoPath)).toEqual([true, true, true]);
    expect(["a.vtt", "a.png", "mp4"].map(isVideoPath)).toEqual([false, false, false]);
  });

  it("puts a video's transcript next to it, with the same name", () => {
    expect(transcriptPathForVideo("assets/intro.mp4")).toBe("assets/intro.vtt");
    expect(transcriptPathForVideo("assets/v1.2/intro.take-2.webm")).toBe("assets/v1.2/intro.take-2.vtt");
  });
});

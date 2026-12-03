# Course spec

A school-agnostic format for writing portable course material that AI agents teach. A course is a folder of plain Markdown files, or a single Markdown file, hosted wherever you like. Anyone can write one, and any school can teach it. You don't need an account or permission.

Students take a course with their own AI coding agent: the agent reads the course, teaches each exercise in conversation, and checks the student's work before moving on.

The format is inspired by the [Agent Skills specification](https://agentskills.io/specification). A course's `COURSE.md` uses the same frontmatter fields as a skill's `SKILL.md`.

## Write a course

Paste this prompt into your AI coding agent:

```text
I want to author a new course.

Look at https://github.com/agentschools/course-spec and help me get started.
```

Your agent will ask about the topic and audience, propose an outline, then write the course with you.

To install the `create-course` skill in your agent instead, run:

```sh
npx skills add agentschools/course-spec
```

Then ask your agent to help you write a course.

## Add interactive components

Interactive components mark the moments where the student answers something. They're `course-*` tags in an exercise's Markdown. Each school decides how to show them, as buttons, drag-and-drop, or plain chat. There are four:

A `course-question` ends a section with an open question that leads into the next one:

```html
<course-question id="cache-plan">
  <prompt>Which pages on your site change often enough that they shouldn't be cached?</prompt>
  <goal>Use the student's answer to pick the routes the next section adds cache headers to.</goal>
</course-question>
```

A `course-quiz` is multiple choice, true/false, or short answer:

```html
<course-quiz id="max-age" required>
  <prompt>A response has a Cache-Control header of max-age=60. How long can a browser reuse it without asking the server?</prompt>
  <choice id="sixty-seconds" correct>60 seconds</choice>
  <choice id="sixty-minutes" feedback="max-age is in seconds.">60 minutes</choice>
  <choice id="never" feedback="That's no-store.">It can't reuse it</choice>
</course-quiz>
```

A `course-matching` matches items to targets:

```html
<course-matching id="status-codes">
  <prompt>Match each status code to what it means.</prompt>
  <target id="ok">Success</target>
  <target id="not-modified">Use your cached copy</target>
  <item match="ok">200</item>
  <item match="not-modified">304</item>
</course-matching>
```

A `course-teach-back` asks the student to explain something in their own words:

```html
<course-teach-back id="explain-caching">
  <prompt>How would you explain to a teammate why the home page loaded faster the second time?</prompt>
  <rubric>
    <criterion>The browser reused its cached copy instead of downloading the page again.</criterion>
    <criterion>The Cache-Control header told it how long that copy stays fresh.</criterion>
  </rubric>
</course-teach-back>
```

See [Interactive components](SPEC.md#interactive-components) in the spec for every attribute, the limits, how schools hide answers, and how schools can add their own components.

## Add videos and transcripts

Exercises can include videos. Put a [WebVTT](https://www.w3.org/TR/webvtt1/) transcript next to each one, with the same name, and students' agents read it to help with what the video covers:

```text
assets/
├── prepare-the-batter.mp4
└── prepare-the-batter.vtt
```

Embed the video with the transcript as its captions:

```html
<video controls preload="metadata" src="../assets/prepare-the-batter.mp4">
  <track kind="captions" src="../assets/prepare-the-batter.vtt" srclang="en" label="English" default>
</video>
```

See [Videos](SPEC.md#videos) in the spec, and the [Bake a cake](https://github.com/zeke/bake-a-cake) course for a working example.

## Check a course

Check a course against the spec from its directory:

```sh
npx @agentschools/course-spec@latest lint
```

It reports problems with a file and line, like an unknown frontmatter key, an exercise without a `#` title, or a quiz without a correct choice, and exits with an error when it finds any. Pass a path to check a course elsewhere, or a single-file course's Markdown file. In a repo with several courses, it checks every course in the directory. Schools can call the same checks with `lintCourse` and `lintCourses` from the package, and parse a lesson's quizzes and other interactive components with `parseComponents`.

## Take a course

The `learning-companion` skill assists agents in teaching learners while the learner is taking a course. The agent follows course steps while explaining product choices, highlighting relevant code snippets, and pausing for learner participation.

To install the `learning-companion` skill, learners should run:

```sh
npx skills add agentschools/course-spec
```

## Who uses it

[Cloudflare Dev School](https://cfdev.school) uses this format for its built-in courses ([source](https://github.com/agentschools/cfdev.school/tree/main/courses)), and its students can take any course written in it.

## Learn more

- [SPEC.md](SPEC.md): the format
- [skills/create-course](skills/create-course/SKILL.md): an [Agent Skill](https://agentskills.io) for writing a course with your agent
- [skills/create-lesson](skills/create-lesson/SKILL.md): an Agent Skill for writing one exercise, used by `create-course`
- [skills/assessment-quizzes](skills/assessment-quizzes/SKILL.md): an Agent Skill for writing quizzes and other checks of understanding
- [skills/learning-companion](skills/learning-companion/SKILL.md): an Agent Skill for learning from an existing course or tutorial while your agent implements it
- [AGENTS.md](AGENTS.md): how this repo is set up, for contributors and their agents

## License

[MIT](LICENSE)

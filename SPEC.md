# The course format

A course is a short series of exercises that a student's AI coding agent teaches them, one conversation at a time. It's plain Markdown, hosted wherever you like. Students start it by giving their agent its URL, for example "take the course at https://github.com/you/durable-objects-course".

This document is for course authors and for schools: the apps that track students' progress through courses. Schools can add their own rules on top, like a default interview or an API for reporting progress, but a course that follows this format should work in any of them. Schools can validate frontmatter with the [JSON Schemas](https://github.com/agentschools/course-spec/tree/main/schemas) in this repo, and anyone can check a whole course with `npx @agentschools/course-spec@latest lint`.

- [Where to host it](#where-to-host-it)
- [COURSE.md](#coursemd)
- [Exercises](#exercises)
- [The interview](#the-interview)
- [Personalize every exercise](#personalize-every-exercise)
- [Make every exercise checkable](#make-every-exercise-checkable)
- [Involve the student](#involve-the-student)
- [Interactive components](#interactive-components): [questions](#questions), [quizzes](#quizzes), [matching](#matching), and [teach-backs](#teach-backs)
- [Videos](#videos)
- [Cleanup](#cleanup)
- [Examples](#examples)

## Where to host it

- A public git repo, for any course: `COURSE.md` at the root, and one Markdown file per exercise in `exercises/`. Students' agents clone it.
- A directory in a public git repo, to keep several courses in one repo. See [Several courses in one repo](#several-courses-in-one-repo).
- A single Markdown file at any https URL, for a smaller course: a `COURSE.md` whose `##` sections are its exercises.

Private repos aren't supported yet.

### Several courses in one repo

Each course is a directory with its own `COURSE.md` and `exercises/`, at any depth:

```text
acme-courses/
└── courses/
    ├── durable-objects/
    │   ├── COURSE.md
    │   └── exercises/
    └── kv/
        ├── COURSE.md
        └── exercises/
```

- Courses can't contain other courses, so a repo with courses in directories has no `COURSE.md` at its root.
- Each course's `name` is unique in the repo. Naming its directory after its `name` keeps courses easy to find.
- Set each course's `metadata.url`, for example to its directory's page: `https://github.com/acme/acme-courses/tree/main/courses/kv`. Otherwise its URL depends on how the student found it.
- Students can give their agent a course's directory URL or the repo's URL. From a directory URL, the agent clones the repo and opens that directory: the path after `/tree/<branch>/` on GitHub, or `/-/tree/<branch>/` on GitLab. If the branch name might contain slashes, match it against the repo's branches (`git ls-remote --heads <repo>`). From a repo URL with no `COURSE.md` at its root, the agent lists the repo's courses by their titles and asks the student which one to take.

Run `npx @agentschools/course-spec@latest lint` at the repo's root to check every course in it. It also checks that courses don't nest and that their names and URLs are unique.

## COURSE.md

```markdown title="COURSE.md"
---
name: durable-objects
description: "Build stateful apps on Cloudflare with Durable Objects, for developers who've deployed a Worker."
metadata:
  author: Your name
  url: https://github.com/you/durable-objects-course
---

# Durable Objects

What the course covers and who it's for, in a paragraph or two.
```

- `name`: lowercase letters, numbers, and single hyphens, at most 64 characters.
- `description`: what the course teaches and who it's for, at most 1,024 characters.
- `metadata`: optional string keys and values. Two are defined:
  - `author`: who wrote the course, shown to students.
  - `url`: the course's canonical URL. Schools key students' progress by the course's URL, so set this if the course might move or get linked to in more than one way. Otherwise it's the URL the student gave their agent. Set it for every course in a repo with several courses (see [Several courses in one repo](#several-courses-in-one-repo)), and make it unique.
- `license` and `compatibility` (prerequisites: accounts, tools, or other courses, at most 500 characters): optional, as in an Agent Skill's `SKILL.md`.
- No other keys. Schools may reject unknown ones, so a typo fails loudly instead of being ignored.
- Then a `# Title` and an introduction: what the course is about, who it's for, and what the student will end up with. Don't repeat the list of exercises; schools usually show it next to the introduction.

## Exercises

In a repo, each exercise is a file in `exercises/`:

```text
durable-objects-course/
├── COURSE.md
└── exercises/
    ├── 00-interview.md      optional
    ├── 01-first-object.md
    └── 02-websockets.md
```

- Order: natural filename order, so `2-alarms.md` comes before `10-cleanup.md`.
- Slug: the filename without `.md` or its number prefix, so `01-first-object.md` is `first-object`. Renumbering files to insert an exercise doesn't change slugs, so students keep their progress. Slugs follow the same rules as `name`.
- Title: the file's first `#` heading.
- Frontmatter is optional: a one-line `description`, and `agent-instructions`, which only the student's agent reads. No other keys.

```markdown title="exercises/01-first-object.md"
---
description: "Build a counter that keeps its state between Worker requests."
agent-instructions: |
  Help the student add a counter Durable Object to their Worker and
  deploy it. Before marking this exercise complete, fetch the deployed
  URL twice yourself and check the count went up.
---

# Create a counter

What the student will build and why, written for the student.
```

The body is for the student and their agent alike. Schools may show it to students on the web as a preview, so keep anything only the agent needs in `agent-instructions`.

In a single file, each `##` section of `COURSE.md` is an exercise, in order. Its title is the heading's text and its slug is the heading's GitHub-style anchor, so `## Create a counter` is `create-a-counter`. There's no frontmatter per exercise, so address any notes for the agent in the section itself.

```markdown title="COURSE.md"
---
name: kv-in-ten-minutes
description: "Store and read data with Workers KV, for developers who've deployed a Worker."
---

# KV in ten minutes

An introduction.

## Create a namespace

...

## Read it back

...
```

### Write clear titles and descriptions

- Keep exercise titles short and descriptive. Use an imperative verb-object phrase, such as "Create a counter" or "Deploy a Worker", to say what the student will accomplish. Keep the interview title as "Interview".
- When an exercise has a `description`, aim for one clear sentence summarizing the student's action or outcome at a high level. Add context beyond the title instead of repeating it, and avoid comma-separated task lists. Put individual steps in the body.

### Write the body as a tutorial

Make the body a complete tutorial with a default example: every step as its own section (`##` in an exercise file, `###` in a single-file course), with its commands and code. A student can follow it on the web, and every student's agent builds the same thing from it. Keep `agent-instructions` to short cues on top: the choices to ask the student for, where to ask for a prediction, the check, and what to shorten for students who already know a part. The agent swaps in the student's names and pitches each step to them.

If the student builds on the same thing across exercises, like an app or a test page, keep its shape stable, so each exercise's change stays small.

## The interview

Every course starts with an interview, so the student's agent can pitch the course at the right level. To write your own, add an exercise with the slug `interview` (`00-interview.md`, or a `## Interview` section). It always comes first, whatever its filename.

- Ask at most four short, independent questions, to keep the interview brief.
- Write them as plain prose, like a list, saying where an answer is free text or can be several choices. There's no question format: the student's agent decides how to ask them, so don't prescribe a harness or question UI, and it shouldn't invent choices for open questions.
- Ask about the course's subject, not the student's general background. Schools usually ask that once, in their own interview, and share the answers with every course.
- Interviews aren't quizzed.

Leave it out and the school adds a default interview, usually one where the agent writes a few questions from your course's content.

## Personalize every exercise

The interview is only worth asking if its answers change the course. Plan for that from the start:

- Use every answer somewhere in the course, or don't ask the question.
- If students will want different amounts of detail, ask how deep they want to go: for example the big picture with no code, how it works with the key settings, or hands-on with all the code. Ask about depth, not job titles: few students describe themselves with the terms your company uses. Example roles can be hints.
- Repeat a one-line cue for each level in every exercise. A later exercise may be taught in a fresh session whose agent never read the interview's instructions.
- Let the student change their answer anytime, for example by saying "less code" or "go deeper".

## Make every exercise checkable

An exercise is complete when the student's agent says so, so give the agent something concrete to check first: fetch a deployed URL and compare the response, run a command and read its output, or look at a file the student changed. Say what the check is in `agent-instructions`, and say plainly that completion waits on it. Some schools also have the agent quiz the student after each exercise, written from the exercise itself.

## Involve the student

The student's agent does the work: it runs the commands, writes the code, and deploys. Left to itself, it will do the whole exercise in one go while the student watches, and the student finishes knowing that it works but not why. So point out the moments where the student should take part. Pick what fits each exercise; none of these are required:

- Let the student make the choices: a name, the text a page shows, what to store.
- Before a command runs, ask the student to predict what it will do.
- Have the agent show the key change (a config line, a handler) and wait for the student's OK before it ships.
- Ask a "what would change if…" question that applies the idea to a new case.
- Give the student something to try once it works: change it and redeploy, or store a few values of their own.
- Let the student see the problem before the fix, and let them investigate it: have them run the traffic or click the buttons and guess what's wrong, instead of finding an answer the agent set up for them.

Tell the agent to wait for the student's reply at each of these moments, and put try-it steps before the check that completes the exercise. Agents mark an exercise complete and move on, so anything written after that gets skipped.

Be honest where a demo cuts corners (for example, a button that stands in for a signed-in user), and make sure the course's code doesn't contradict what the course teaches.

## Interactive components

Interactive components mark the moments where the student answers something: a question that leads into the next section, a quiz, a matching exercise, or an explanation in their own words. Authors describe what the student does and what it's for. Each school decides how to show it, as buttons, drag-and-drop, or plain chat, and how to record the result. The tags sit in the exercise body, so the course is still one Markdown file per exercise.

| Tag                 | Graded | The agent may reword the prompt | For                                               |
| ------------------- | ------ | ------------------------------- | ------------------------------------------------- |
| `course-question`   | no     | yes                             | An open question that leads into the next section |
| `course-quiz`       | yes    | no                              | Multiple choice, true/false, or short answer      |
| `course-matching`   | yes    | no                              | Matching items to targets                         |
| `course-teach-back` | yes    | yes                             | The student explains something in their own words |

Graded means there's a right answer or a rubric, not that the school records a score. Interactive components never complete an exercise: the check in `agent-instructions` does. Interviews are plain prose, so they don't use these tags.

### Questions

A `course-question` is the question that ends a section and leads into the next one. `<goal>` tells the agent what the question is for, and an optional `<sample-answer>` shows the kind of reply you expect. There's no branching: if a reply should change what happens next, say so in `<goal>`.

```html
<course-question id="equipment">
  <prompt>Which equipment detail would you like to check before gathering the ingredients?</prompt>
  <goal>If the student's pan or oven differs from the one specified, pause and point them to the equipment requirements.</goal>
</course-question>
```

A `---` thematic break ends a section, so a `course-question` is always the last thing before a `---` or the end of the exercise, and a section has at most one. To ask something in the middle of a section, use a quiz or a teach-back.

### Quizzes

A quiz has two to eight `<choice>`s with exactly one marked `correct`, or an `<answer>` and no choices for short answer. Choices can each have `feedback`, and the quiz can have one `<explanation>` shown after any answer. `required` means the student has to answer correctly, with retries, before moving on. Without it, the quiz is practice and can be skipped.

```html
<course-quiz id="stop-mixing" required>
  <prompt>When should you stop mixing?</prompt>
  <choice id="no-dry-flour" correct feedback="A few lumps are fine.">When no dry flour remains</choice>
  <choice id="smooth" feedback="Mixing that long can make the cake tough.">When the batter is completely smooth</choice>
  <choice id="one-minute" feedback="Look at the batter, not the clock.">After one minute</choice>
</course-quiz>
```

True/false is two choices:

```html
<course-quiz id="wax-paper">
  <prompt>Wax paper can replace baking parchment in the oven.</prompt>
  <choice id="true">True</choice>
  <choice id="false" correct>False</choice>
  <explanation>Wax paper isn't oven-safe. Use baking parchment.</explanation>
</course-quiz>
```

A short-answer quiz can have a `<rubric>` that says what counts as correct, with accepted forms and common wrong answers:

```html
<course-quiz id="check-again">
<prompt>

You check the cake at 25 minutes and the skewer comes out with wet batter. How many more minutes should it bake before you check again?

</prompt>
<answer>3 to 5 minutes.</answer>
<rubric>
  <criterion>Accept any number from 3 to 5, with or without "minutes".</criterion>
  <criterion>10 means the student is following the timer instead of checking. Ask what tells them the cake is done.</criterion>
</rubric>
</course-quiz>
```

Use short answer only when there's one clear answer, like a number, a name, or a term. Otherwise use a teach-back. The school decides how replies are checked: by the agent, by a separate grader, or by exact matching. Whoever checks judges meaning, not wording, asks one follow-up when a reply is unclear, and shows the expected answer when it marks a reply wrong.

Show a quiz's prompt and choices as written, in order.

### Matching

`<target>`s are the answers, and each `<item>` names its target with `match`. Several items can share a target, and every target needs at least one item.

```html
<course-matching id="which-bowl">
  <prompt>Which bowl does each ingredient go in?</prompt>
  <target id="dry">The dry bowl</target>
  <target id="wet">The wet bowl</target>
  <item match="dry">Flour</item>
  <item match="dry">Baking powder</item>
  <item match="wet">Eggs</item>
  <item match="wet">Milk</item>
</course-matching>
```

### Teach-backs

The student explains something in their own words. The `<rubric>` says what to listen for and what to follow up on.

```html
<course-teach-back id="bake-again">
  <prompt>How would you tell a friend to mix the batter and check that the cake is done?</prompt>
  <rubric>
    <criterion>Stop folding when no dry flour remains. A few lumps are fine.</criterion>
    <criterion>Check the center and skewer for doneness rather than relying on the timer.</criterion>
  </rubric>
</course-teach-back>
```

### Writing the tags

- Put each tag's opening and closing lines on lines of their own, with a blank line before and after the block.
- `<prompt>`, `<explanation>`, `<goal>`, and `<sample-answer>` are Markdown, and schools render them that way. GitHub and other Markdown viewers only render it when it's separated from the tags by blank lines, as in the short-answer example, so add blank lines when it has formatting like code or links.
- `<choice>`, `<target>`, `<item>`, `<answer>`, and `<criterion>` are one line of plain text, with no Markdown.
- No other HTML inside the tags, and the tags don't nest.
- `correct` and `required` have no value: `correct`, not `correct="true"`.
- `id` is required on quizzes, matching, and teach-backs, so schools can record results, and optional on questions. IDs follow the slug rules, are unique within an exercise (choice and target IDs within their tag), and shouldn't change once students have taken the course.
- Limits: 2 to 8 choices, 2 to 8 targets, up to 16 items, and up to 8 criteria. Prompts can be up to 1,024 characters. Choices, targets, items, answers, and criteria can be up to 512. Feedback, explanations, goals, and sample answers can be up to 2,048.

### Hiding answers

Schools may show the body on the web. Until the student has answered, schools hide `correct`, `feedback`, `<answer>`, `<explanation>`, each item's `match`, `<goal>`, `<sample-answer>`, and `<rubric>` from them. Schools that check answers separately may also keep the answer key (`correct`, `feedback`, `<answer>`, `<explanation>`, and each item's `match`) out of the teaching agent's context until the student replies. Goals, sample answers, and rubrics are for whoever evaluates the reply, so the evaluator always sees them.

On GitHub and other Markdown viewers, the tags are stripped and their text runs together. Attribute values like `correct` are hidden, but child text like `<answer>` isn't.

### Custom components

A school can add its own components without changing the spec. Name them `course-<school>-<name>`, like `course-sherpa-poll`, and document them in the school's own docs. One-word names like `course-poll` are reserved for the spec. A custom component that several schools want can become a spec component with a one-word name.

Write custom components like the spec's: tags on lines of their own, a blank line before and after, and readable text inside. A school that doesn't know a component passes its text to the agent, so it should make sense as plain text.

### Unknown tags

Linting fails on a `course-*` tag that isn't a spec component or a valid custom name, and on an unknown child or attribute of a spec component, so typos fail loudly. It checks custom components' layout, not their contents.

Schools are forgiving instead, so components can grow without breaking older schools. A school ignores attributes and children it doesn't know, and passes a component it doesn't know, or one with errors, to the agent as text.

Because older schools ignore what they don't know, new attributes and children should be optional additions. A change that would mean something different to an older school, like allowing two correct choices, needs a new attribute or a new component instead.

## Videos

Exercises can include videos stored in the course: `.mp4`, `.webm`, or `.mov` files, anywhere in the course's directory. Each video can have a transcript, so the student's agent knows what the video says and shows and can help the student with it.

A transcript is a [WebVTT](https://www.w3.org/TR/webvtt1/) file next to its video, with the same name and a `.vtt` extension:

```text
bake-a-cake/
├── COURSE.md
├── assets/
│   ├── prepare-the-batter.mp4
│   └── prepare-the-batter.vtt
└── exercises/
    └── 03-prepare-the-batter.md
```

- Transcripts are optional, and each video has at most one.
- When an exercise links to or embeds a video, the student's agent reads its transcript before teaching that part. In a single-file course, the transcript's URL is the video's URL with `.vtt` in place of its extension.
- Add cues for anything important the video shows but doesn't say, like code, a command's output, or where to click, for example `[The terminal shows: Deployed to https://counter.example.workers.dev]`. The agent can't watch the video.
- Embed the video with a `<track>` that points at its transcript, so browsers show it as captions. Add a link to the video too, since GitHub and other Markdown viewers strip `<video>`.
- A video doesn't replace the body. The tutorial's steps are still written out, so a student who doesn't watch can follow them.

```html
<video controls preload="metadata" src="../assets/prepare-the-batter.mp4">
  <track kind="captions" src="../assets/prepare-the-batter.vtt" srclang="en" label="English" default>
</video>

[Watch the video](../assets/prepare-the-batter.mp4)
```

Linting fails on a `.vtt` file that doesn't start with `WEBVTT`, or that has no video next to it with the same name.

## Cleanup

At the end of a course, offer to clean up local and deployed resources created during it. Explain any ongoing costs and ask what the student wants to keep. Get approval before deleting anything, preserve pre-existing or shared resources, and keep local source code by default. Cleanup is optional and doesn't block course completion.

## Examples

[Cloudflare Dev School](https://github.com/agentschools/cfdev.school/tree/main/courses)'s built-in courses use this format:

- [Agent setup's COURSE.md](https://github.com/agentschools/cfdev.school/blob/main/courses/agent-setup/COURSE.md) and [its interview](https://github.com/agentschools/cfdev.school/blob/main/courses/agent-setup/exercises/00-interview.md)
- [The Workers course's COURSE.md](https://github.com/agentschools/cfdev.school/blob/main/courses/fundamentals/workers/COURSE.md) and ["Deploy a Worker"](https://github.com/agentschools/cfdev.school/blob/main/courses/fundamentals/workers/exercises/01-deploy-a-worker.md), which checks the deployed URL before completing

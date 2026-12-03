# AGENTS.md

This repo defines the COURSE.md format: a school-agnostic format for courses that students' AI agents teach. It's inspired by the Agent Skills spec (https://agentskills.io/specification), and `COURSE.md` uses the same frontmatter fields as `SKILL.md`.

## Layout

- `SPEC.md`: the format, for authors and schools. The source of truth for the prose rules.
- `skills/`: authoring skills used from this repo. `create-course` plans, scaffolds, validates, and tests a course, using `create-lesson` to write and revise individual teaching exercises. `create-course` links to `SPEC.md` by its raw GitHub URL instead of repeating it, so the skill directory can be installed on its own. `README.md`'s copy-paste prompt points at the same skill by raw URL.
- `skills/assessment-quizzes/SKILL.md`: writing and reviewing quizzes, as interactive components when the course uses the COURSE.md format.
- `skills/learning-companion/SKILL.md`: a learner-facing Agent Skill for following existing courses and tutorials while the agent implements them. It teaches product choices and API connections, uses authored checkpoints, and infers missing checkpoints at major concept boundaries.
- `src/rules.ts`: ordering, slug, title, and interview-first rules, and which files are videos and where their `.vtt` transcripts go. `src/schemas.ts`: Zod schemas for `COURSE.md` and exercise frontmatter, and for interactive component data. Only the frontmatter schemas have generated JSON Schemas. `src/components.ts`: `parseComponents`, which finds and checks the interactive components (`course-*` tags) in an exercise body and returns their data (shaped by the component schemas in `src/schemas.ts`) with source offsets, so schools can render them. Linting is strict and parsing is forgiving: unknown attributes and children are reported but ignored, and unusable blocks come back as fallbacks. Custom components (`course-<school>-<name>`) come back unparsed with their positions; only their layout is checked. Keep it that way so new component features don't break schools on older versions. `src/lint.ts`: `lintCourse`, which checks a whole course (given as a map of paths to contents) against the spec, including its interactive components and its `.vtt` transcripts (WebVTT, next to a video with the same name), and `lintCourses`, which checks every course in a repo (any directory with a `COURSE.md`) plus the cross-course rules: no nesting, unique names and `metadata.url`s. `src/index.ts` re-exports all of them.
- `src/cli.ts`: the `course-spec lint [path]` command, which reads every course's `COURSE.md`, exercises, and transcripts under a directory, and lists its videos without reading them (the files `git ls-files` doesn't ignore, or a walk skipping `node_modules` and dot-directories outside git) and prints `lintCourses`'s problems, or `lintCourse`'s for a single-file course. Only rules that don't need judgment belong in the linter. When the format changes, update `SPEC.md`, the code, and the linter together.
- `src/spec.test.ts`: checks `SPEC.md`'s stated rules and the frontmatter in its examples against the code, and the skill's frontmatter against the Agent Skills rules. When the format changes, update `SPEC.md` and the code in the same commit.
- `dist/`: compiled JavaScript and type declarations, built from `src/` with `npm run build` (`tsconfig.build.json`). It's committed so git installs and `npx` work without a build step. Don't edit it by hand; `script/test` fails when it's out of date. Source imports use `.js` extensions so the output runs in Node.
- `schemas/`: JSON Schemas generated from the Zod schemas, for consumers that don't use TypeScript. Don't edit them by hand. `src/json-schemas.test.ts` fails when they drift; run `npx vitest run -u` to regenerate.

## Interactive components

The components are documented in several places. When you change a component or add one, update all of them in the same commit:

- `SPEC.md`'s "Interactive components" section, its table, and its table of contents.
- `README.md`'s "Add interactive components" section, which has one example of each component.
- `src/schemas.ts`, `src/components.ts`, and `src/lint.ts`, then `npm run build`.
- The skills that name the components: `create-course` (outline step), `create-lesson` (participation step), `assessment-quizzes`, and `learning-companion` (what to hide before the learner answers).

`src/spec.test.ts` fails when `SPEC.md` or `README.md` is missing an example of a component, or has one that doesn't parse.

## School-agnostic

Nothing here may depend on a particular school. School-specific behavior (default interviews, quizzes, tracks, progress APIs, enrollment) belongs in each school's own docs, which can link here. Examples may link to a school's courses as real-world examples.

## Consumers

Schools install it from npm:

```sh
npm install @agentschools/course-spec
```

Git installs (`github:agentschools/course-spec#<commit sha>`) still work because `dist/` is committed. Cloudflare Dev School installs it that way for now.

`exports` points at the compiled JavaScript in `dist/` (with type declarations), `SPEC.md`, and `schemas/`, so it works in plain Node as well as bundlers. Node won't strip TypeScript types from files in `node_modules`, which is why `dist/` exists. `zod` is a peer dependency and `yaml` is a dependency. Authors can run the linter without installing anything: `npx @agentschools/course-spec@latest lint`. Docs use the `@latest` suffix so `npx` doesn't reuse an older copy from its cache. Cloudflare Dev School (https://github.com/agentschools/cfdev.school) is the first consumer.

## Scripts

- `script/test`: typecheck (`tsc --noEmit`), check that `dist/` matches a fresh build, then `vitest run`. No code linter is configured.
- `npm run build`: rebuild `dist/`. Run it and commit the result whenever `src/` changes.
- `.github/workflows/ci.yml` runs `script/test` on pushes to `main` and on pull requests.
- `.github/workflows/semantic-pull-request.yml` checks that pull request titles have a Conventional Commit prefix.

## Releases

Every merge to `main` that calls for a release publishes one, with no manual steps. `.github/workflows/publish.yml` runs `script/test` and then [semantic-release](https://github.com/semantic-release/semantic-release), which reads the commits since the last `v*` tag and picks the version: `feat:` is minor, `fix:` is patch, and `feat!:` (or a `BREAKING CHANGE:` footer) is major. `docs:`, `chore:`, `ci:`, `test:`, and `refactor:` don't release. It publishes to npm as `@agentschools/course-spec` with trusted publishing (OIDC, no token), then pushes the tag and creates a GitHub release with generated notes.

- Pull requests are squash merged with their title as the commit message, so the title decides the release. Pick the prefix by what changes for schools and authors.
- Never bump `version` in `package.json` by hand. It stays `0.0.0-development` in git; semantic-release sets the real version in the published package. The latest version is the newest `v*` tag or `npm view @agentschools/course-spec version`.
- npm trusts `publish.yml` by filename (configured on npmjs.com under the package's settings). Renaming it, moving the publish step into a reusable workflow, or adding a GitHub environment breaks publishing until the trusted publisher is updated.
- Don't set `registry-url` in `publish.yml`'s `setup-node` step: the `.npmrc` it writes conflicts with semantic-release's npm auth.

## Style

Sentence case for headings. No em dashes. Plain, short prose, matching `SPEC.md`.

## Keep this file current

Update this file whenever you add a file or directory, change the format, change how schools consume this repo, or change how releases work.

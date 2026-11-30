import { describe, expect, it } from "vitest";
import { parseComponents } from "./components.js";

const parse = (markdown: string) => parseComponents(markdown);
const only = (markdown: string) => {
  const { components, problems } = parse(markdown);
  expect(problems).toEqual([]);
  expect(components).toHaveLength(1);
  return components[0]!.component;
};
const messages = (markdown: string) => parse(markdown).problems.map(({ line, rule, message }) => `${line} ${rule}: ${message}`);

describe("parseComponents", () => {
  it("parses a leading question", () => {
    expect(
      only(`Intro.

<course-question id="equipment">
  <prompt>Which equipment detail would you like to check?</prompt>
  <goal>If the pan differs, pause.</goal>
</course-question>
`),
    ).toEqual({ type: "question", id: "equipment", prompt: "Which equipment detail would you like to check?", goal: "If the pan differs, pause." });
  });

  it("keeps Markdown children as dedented Markdown source", () => {
    expect(
      only(`<course-question>
<prompt>

Why does the cake have to **cool** first? Run \`ls\`.

    indented code stays indented

</prompt>
<sample-answer>

Frosting melts on a warm cake.

</sample-answer>
</course-question>
`),
    ).toEqual({
      type: "question",
      prompt: "Why does the cake have to **cool** first? Run `ls`.\n\n    indented code stays indented",
      sampleAnswer: "Frosting melts on a warm cake.",
    });
  });

  it("parses a multiple-choice quiz with feedback and required", () => {
    expect(
      only(`<course-quiz id="stop-mixing" required>
  <prompt>When should you stop mixing?</prompt>
  <choice id="no-dry-flour" correct feedback="A few lumps are fine.">When no dry flour remains</choice>
  <choice id="smooth" feedback='Mixing "that long" can make it tough.'>When the batter is completely smooth</choice>
  <choice id="one-minute">After one minute &amp; no more</choice>
</course-quiz>
`),
    ).toEqual({
      type: "quiz",
      id: "stop-mixing",
      required: true,
      prompt: "When should you stop mixing?",
      choices: [
        { id: "no-dry-flour", label: "When no dry flour remains", correct: true, feedback: "A few lumps are fine." },
        { id: "smooth", label: "When the batter is completely smooth", correct: false, feedback: 'Mixing "that long" can make it tough.' },
        { id: "one-minute", label: "After one minute & no more", correct: false },
      ],
    });
  });

  it("parses a short-answer quiz with a rubric", () => {
    expect(
      only(`<course-quiz id="check-again">
<prompt>

How many more minutes?

</prompt>
<answer>3 to 5 minutes.</answer>
<rubric>
  <criterion>Accept any number from 3 to 5.</criterion>
  <criterion>10 means they're following the timer.</criterion>
</rubric>
</course-quiz>
`),
    ).toEqual({
      type: "quiz",
      id: "check-again",
      required: false,
      prompt: "How many more minutes?",
      choices: [],
      answer: "3 to 5 minutes.",
      rubric: ["Accept any number from 3 to 5.", "10 means they're following the timer."],
    });
  });

  it("parses matching and teach-back", () => {
    expect(
      only(`<course-matching id="which-bowl">
  <prompt>Which bowl?</prompt>
  <target id="dry">The dry bowl</target>
  <target id="wet">The wet bowl</target>
  <item match="dry">Flour</item>
  <item match="wet">Eggs</item>
  <item match="wet">Milk</item>
  <explanation>Wet and dry mix separately.</explanation>
</course-matching>
`),
    ).toMatchObject({ type: "matching", targets: [{ id: "dry" }, { id: "wet" }], items: [{ match: "dry" }, { match: "wet" }, { match: "wet" }] });

    expect(
      only(`<course-teach-back id="bake-again">
  <prompt>How would you tell a friend?</prompt>
  <rubric>
    <criterion>Stop folding when no dry flour remains.</criterion>
  </rubric>
</course-teach-back>
`),
    ).toEqual({ type: "teach-back", id: "bake-again", prompt: "How would you tell a friend?", rubric: ["Stop folding when no dry flour remains."] });
  });

  it("returns lines and offsets for each block", () => {
    const markdown = "# Title\n\n<course-question>\n  <prompt>Q?</prompt>\n</course-question>\n\n---\n";
    const [block] = parse(markdown).components;
    expect(block).toMatchObject({ line: 3 });
    expect(markdown.slice(block!.start, block!.end)).toBe("<course-question>\n  <prompt>Q?</prompt>\n</course-question>");
  });

  it("ignores tags in code fences, inline code, and comments, and other HTML", () => {
    expect(
      parse(`\`\`\`html
<course-quiz id="example">
\`\`\`

Write \`<course-quiz>\` to add a quiz. <!-- <course-nope> -->

<video controls src="x.mp4"></video>
`),
    ).toEqual({ components: [], custom: [], fallbacks: [], problems: [] });
  });

  it("follows Markdown's code rules", () => {
    const question = "<course-question>\n<prompt>Q?</prompt>\n</course-question>\n";
    // Backticks in the info string make this inline code, not a fence.
    expect(parse(`\`\`\`example\`\`\`\n\n${question}`).components).toHaveLength(1);
    // Indented code, at the top level and in a list item.
    expect(parse(`Text.\n\n    <course-quiz id="x">\n\n1. Step:\n\n   \`\`\`\n   <course-quiz id="y">\n   \`\`\`\n\n${question}`)).toMatchObject({
      components: [{ line: 11 }],
      problems: [],
    });
    // List item text indented four spaces isn't code.
    expect(messages("1.  Step:\n\n    Then <course-quiz id=\"x\"> text.\n")).toEqual([
      "3 component-syntax: <course-quiz> is never closed.",
      "3 component-syntax: Put <course-quiz> on a line of its own.",
    ]);
  });

  it("masks code in Markdown children by their dedented indentation", () => {
    expect(only('<course-question>\n  <prompt>\n\n  Run:\n\n      console.log("<div>")\n\n  </prompt>\n</course-question>\n')).toEqual({
      type: "question",
      prompt: 'Run:\n\n    console.log("<div>")',
    });
    expect(only('<course-question>\n<prompt>\n\n```js\nconsole.log("</prompt>")\n```\n\n</prompt>\n</course-question>\n')).toEqual({
      type: "question",
      prompt: '```js\nconsole.log("</prompt>")\n```',
    });
  });

  it("doesn't treat indented children after blank lines as code", () => {
    expect(
      only(
        '<course-teach-back id="t">\n    <prompt>Explain.</prompt>\n\n    <rubric>\n        <criterion>A</criterion>\n\n        <criterion>B</criterion>\n    </rubric>\n</course-teach-back>\n',
      ),
    ).toMatchObject({ rubric: ["A", "B"] });
  });
});

describe("parseComponents forward compatibility", () => {
  it("ignores unknown attributes and children, but still reports them", () => {
    const { components, fallbacks, problems } = parse(
      '<course-quiz id="q" shuffle>\n  <prompt>Q?</prompt>\n  <hint>Think about texture.</hint>\n  <choice id="a" correct weight="2">A</choice>\n  <choice id="b">B</choice>\n</course-quiz>\n',
    );
    expect(components.map(({ component }) => component)).toEqual([
      {
        type: "quiz",
        id: "q",
        required: false,
        prompt: "Q?",
        choices: [
          { id: "a", label: "A", correct: true },
          { id: "b", label: "B", correct: false },
        ],
      },
    ]);
    expect(fallbacks).toEqual([]);
    expect(problems.map(({ line, rule }) => `${line} ${rule}`)).toEqual(["1 component-unknown", "3 component-unknown", "4 component-unknown"]);
  });

  it("returns unknown tags and components with errors as fallbacks, with offsets", () => {
    const poll = '<course-poll id="p">\n  <prompt>Pick one.</prompt>\n</course-poll>';
    const broken = '<course-quiz id="q">\n  <prompt>Q?</prompt>\n</course-quiz>';
    const markdown = `Intro.\n\n${poll}\n\n${broken}\n`;
    const { components, fallbacks } = parse(markdown);
    expect(components).toEqual([]);
    expect(fallbacks.map(({ tag, line }) => ({ tag, line }))).toEqual([
      { tag: "course-poll", line: 3 },
      { tag: "course-quiz", line: 7 },
    ]);
    expect(fallbacks.map(({ start, end }) => markdown.slice(start, end))).toEqual([poll, broken]);
  });

  it("returns blocks that are never closed as fallbacks, through their last tag", () => {
    const quiz = '<course-quiz id="q">\n  <prompt>Q?</prompt>\n  <answer>A</answer>';
    const custom = "<course-sherpa-poll>\n  <prompt>Pick one.</prompt>";
    const markdown = `${quiz}\n\nMore text.\n`;
    for (const [source, block] of [
      [markdown, quiz],
      [`${custom}\n`, custom],
      ["<course-question>\n", "<course-question>"],
    ] as const) {
      const { components, custom: customs, fallbacks } = parse(source);
      expect({ components, customs }).toEqual({ components: [], customs: [] });
      expect(fallbacks.map(({ start, end }) => source.slice(start, end))).toEqual([block]);
    }
  });
});

describe("parseComponents custom components", () => {
  it("returns course-<school>-<name> tags unparsed, with positions", () => {
    const poll = '<course-sherpa-poll id="flavor" multiple>\n  <prompt>Which flavors?</prompt>\n  <option>Vanilla</option>\n</course-sherpa-poll>';
    const short = "<course-x-quiz>\n  <prompt>Q?</prompt>\n</course-x-quiz>";
    const markdown = `Intro.\n\n${poll}\n\n${short}\n`;
    const { components, custom, fallbacks, problems } = parse(markdown);
    expect({ components, fallbacks, problems }).toEqual({ components: [], fallbacks: [], problems: [] });
    expect(custom.map(({ tag, line }) => ({ tag, line }))).toEqual([
      { tag: "course-sherpa-poll", line: 3 },
      { tag: "course-x-quiz", line: 8 },
    ]);
    expect(custom.map(({ start, end }) => markdown.slice(start, end))).toEqual([poll, short]);
  });

  it("checks their layout", () => {
    expect(messages("Text.\n<course-sherpa-poll>\n  <prompt>Q?</prompt>\n</course-sherpa-poll>\n")).toEqual([
      "2 component-syntax: Add a blank line before <course-sherpa-poll>.",
    ]);
    expect(messages("<course-sherpa-poll>\n  <prompt>Q?</prompt>\n")).toEqual(["1 component-syntax: <course-sherpa-poll> is never closed."]);
  });
});

describe("parseComponents edge cases", () => {
  const quiz = (extra: string, feedback = "ok") =>
    `<course-quiz id="q">\n  <prompt>Q?</prompt>\n  <choice id="a" correct feedback="${feedback}">A</choice>\n  <choice id="b">B</choice>\n${extra}</course-quiz>\n`;
  const feedbackOf = (markdown: string) => {
    const [first] = parse(markdown).components;
    return first?.component.type === "quiz" ? first.component.choices[0]?.feedback : undefined;
  };

  it("keeps inline code in attribute values", () => {
    expect(feedbackOf(quiz("", "Run `npm install` first."))).toBe("Run `npm install` first.");
  });

  it("doesn't find inherited properties for tag, attribute, or entity names", () => {
    expect(messages(quiz("  <constructor>typo</constructor>\n"))).toEqual(["5 component-unknown: <constructor> isn't allowed in <course-quiz>."]);
    expect(
      messages('<course-teach-back id="t">\n  <prompt>Explain.</prompt>\n  <rubric>\n    <criterion>A</criterion>\n    <toString>x</toString>\n  </rubric>\n</course-teach-back>\n'),
    ).toEqual(["5 component-unknown: <tostring> isn't allowed in <rubric>."]);
    expect(messages('<course-quiz id="q" constructor>\n  <prompt>Q?</prompt>\n  <answer>A</answer>\n</course-quiz>\n')).toEqual([
      "1 component-unknown: <course-quiz> doesn't take constructor.",
    ]);
    expect(feedbackOf(quiz("", "&constructor; &amp;"))).toBe("&constructor; &");
  });

  it("returns prompts as Markdown with or without blank lines", () => {
    const prompt = (markdown: string) => {
      const [first] = parse(markdown).components;
      return first?.component.type === "question" ? first.component.prompt : undefined;
    };
    expect(prompt("<course-question>\n  <prompt>Pick **one**.</prompt>\n</course-question>\n")).toBe("Pick **one**.");
    expect(prompt("<course-question>\n<prompt>\n\nPick **one**.\n\n</prompt>\n</course-question>\n")).toBe("Pick **one**.");
  });
});

describe("parseComponents problems", () => {
  it("reports unknown tags, children, and attributes", () => {
    expect(messages('<course-poll id="x">\n</course-poll>\n')).toEqual([
      "1 component-unknown: Unknown component <course-poll>. Use <course-question>, <course-quiz>, <course-matching>, <course-teach-back>, or name a custom component with your school's name, like <course-yourschool-poll>.",
    ]);
    expect(messages("<course-quizz>\n</course-quizz>\n")).toEqual(["1 component-unknown: Unknown component <course-quizz>. Did you mean <course-quiz>?"]);
    for (const name of ["course--poll", "course-school-"]) {
      expect(messages(`<${name}>\n</${name}>\n`)).toEqual([
        `1 component-unknown: Unknown component <${name}>. Name a custom component with your school's name and the component's name, separated by single hyphens, like <course-yourschool-poll>.`,
      ]);
    }
    expect(messages("<course-teach-bak>\n</course-teach-bak>\n")).toEqual([
      "1 component-unknown: Unknown component <course-teach-bak>. Did you mean <course-teach-back>?",
    ]);
    expect(messages('<course-quiz id="x" mode="practice">\n  <prompt>Q?</prompt>\n  <hint>H</hint>\n  <answer>A</answer>\n</course-quiz>\n')).toEqual([
      "1 component-unknown: <course-quiz> doesn't take mode.",
      "3 component-unknown: <hint> isn't allowed in <course-quiz>.",
    ]);
    expect(messages("<course-question>\n<prompt>\n\nSay <b>this</b>.\n\n</prompt>\n</course-question>\n")).toEqual([
      "4 component-syntax: <b> isn't allowed in <prompt>. Use Markdown instead of HTML.",
    ]);
  });

  it("checks boolean attributes and required ones", () => {
    expect(
      messages('<course-quiz required="true">\n  <prompt>Q?</prompt>\n  <choice id="a" correct="yes">A</choice>\n  <choice>B</choice>\n</course-quiz>\n'),
    ).toEqual([
      "1 component-syntax: Write required on its own, without a value.",
      "1 component-invalid: <course-quiz> needs an id.",
      "3 component-syntax: Write correct on its own, without a value.",
      "4 component-invalid: <choice> needs an id.",
    ]);
  });

  it("checks quiz rules", () => {
    const quiz = (body: string) => messages(`<course-quiz id="q">\n  <prompt>Q?</prompt>\n${body}</course-quiz>\n`);
    expect(quiz('  <choice id="a">A</choice>\n  <choice id="b">B</choice>\n')).toEqual(["3 component-invalid: <choice>: Mark exactly one <choice> correct."]);
    expect(quiz('  <choice id="a" correct>A</choice>\n')).toEqual(["3 component-invalid: <choice>: Add at least 2 choices."]);
    expect(quiz("")).toEqual(["1 component-invalid: <course-quiz>: Add 2 to 8 <choice>s, or an <answer> for a short-answer quiz."]);
    expect(quiz('  <choice id="a" correct>A</choice>\n  <choice id="a">B</choice>\n  <answer>A</answer>\n')).toEqual([
      "3 component-invalid: <choice>: Give every <choice> a different id.",
      "5 component-invalid: <answer>: Use either <choice>s or an <answer>, not both.",
    ]);
    expect(quiz('  <choice id="a" correct>A</choice>\n  <choice id="b">B</choice>\n  <rubric><criterion>x</criterion></rubric>\n')).toEqual([
      "5 component-invalid: <criterion>: A <rubric> is only allowed in a short-answer quiz, with an <answer>.",
    ]);
  });

  it("checks matching references", () => {
    expect(
      messages(
        '<course-matching id="m">\n  <prompt>Match.</prompt>\n  <target id="a">A</target>\n  <target id="b">B</target>\n  <item match="a">1</item>\n  <item match="c">2</item>\n</course-matching>\n',
      ),
    ).toEqual([
      "4 component-invalid: <target>: No <item> matches the \"b\" target.",
      '6 component-invalid: <item>: match="c" doesn\'t name a <target>.',
    ]);
  });

  it("checks required and single children", () => {
    expect(messages('<course-teach-back id="t">\n  <prompt>A</prompt>\n  <prompt>B</prompt>\n</course-teach-back>\n')).toEqual([
      "1 component-invalid: <course-teach-back> can only have one <prompt>.",
      "1 component-invalid: <course-teach-back> needs a <rubric>.",
    ]);
  });

  it("checks plain text and limits", () => {
    const quiz = (choice: string) =>
      messages(`<course-quiz id="q">\n  <prompt>Q?</prompt>\n  <choice id="a" correct>${choice}</choice>\n  <choice id="b">B</choice>\n</course-quiz>\n`);
    expect(quiz("Use `npm`")).toEqual(["3 component-invalid: <choice>: Use plain text here, not Markdown."]);
    expect(quiz("Two\nlines")).toEqual(["3 component-invalid: <choice>: Keep it on one line."]);
    expect(quiz("x".repeat(513))).toEqual(["3 component-invalid: <choice>: Keep it to 512 characters or fewer."]);
    expect(messages(`<course-question>\n  <prompt>${"x".repeat(1025)}</prompt>\n</course-question>\n`)).toEqual([
      "2 component-invalid: <prompt>: Keep it to 1,024 characters or fewer.",
    ]);
  });

  it("checks IDs are valid and unique", () => {
    const quiz = (id: string) => `<course-quiz id="${id}">\n  <prompt>Q?</prompt>\n  <answer>A</answer>\n</course-quiz>\n`;
    expect(messages(quiz("Bad_ID"))).toEqual(["1 component-invalid: <course-quiz>: Use only lowercase letters, numbers, and single hyphens."]);
    expect(messages(`${quiz("same")}\n${quiz("same")}`)).toEqual(['6 duplicate-component-id: The id "same" is already used on line 1.']);
  });

  it("reports nesting, unclosed, unmatched, and malformed tags", () => {
    expect(messages('<course-quiz id="a">\n  <prompt>Q</prompt>\n  <answer>A</answer>\n\n<course-question>\n')).toEqual([
      "1 component-syntax: <course-quiz> is never closed.",
      "5 component-syntax: <course-question> can't go inside <course-quiz>. Close it first.",
    ]);
    expect(messages("</course-quiz>\n")).toEqual(["1 component-syntax: </course-quiz> has no opening tag."]);
    expect(messages('<course-quiz id="a>\n')).toEqual(["1 component-syntax: This tag isn't well formed. Check its quotes and closing >."]);
    expect(messages("<course-question/>\n")).toEqual(["1 component-syntax: Close <course-question> with </course-question> instead of />."]);
    expect(messages("<course-question>\n  Stray\n  <prompt>Q</prompt>\n</course-question>\n")).toEqual([
      "1 component-syntax: Put text inside <course-question> in a child tag.",
    ]);
  });

  it("requires blocks on their own lines with blank lines around them", () => {
    const question = "<course-question>\n  <prompt>Q?</prompt>\n</course-question>";
    expect(messages(`Text right before.\n${question}\n`)).toEqual(["2 component-syntax: Add a blank line before <course-question>."]);
    expect(messages(`Inline ${question}\n`)).toEqual(["1 component-syntax: Put <course-question> on a line of its own."]);
    expect(messages(`${question} after\n`)).toEqual(["3 component-syntax: Put </course-question> on a line of its own."]);
    expect(messages('<course-quiz id="q">\n  <prompt>Q?</prompt>\n  <answer>A</answer>\n</course-quiz>\nRight after.\n')).toEqual([
      "4 component-syntax: Add a blank line after </course-quiz>.",
    ]);
  });

  it("requires a question to end its section", () => {
    const question = "<course-question>\n  <prompt>Q?</prompt>\n</course-question>\n";
    expect(messages(`${question}\n---\n\n## Next\n\n${question}`)).toEqual([]);
    expect(messages(`${question}\nMore text.\n\n---\n`)).toEqual([
      "1 component-placement: A <course-question> must be the last thing in its section, before a --- or the end of the exercise.",
    ]);
    expect(messages(`${question}\n${question}`)).toEqual([
      "1 component-placement: A <course-question> must be the last thing in its section, before a --- or the end of the exercise.",
    ]);
  });
});

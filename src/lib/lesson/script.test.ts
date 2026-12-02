import { describe, expect, it } from "vitest";
import {
  countSentences,
  DEFAULT_RIGHT,
  LessonScript,
  parseLessonScript,
  parseSteps,
  scriptToSegments,
  segmentsToScript,
  validateLessonScript,
  distractorFor,
  feedbackFor,
  skillsOf,
  SCRIPT_BOARD,
  speechText,
  TUTOR_NAMES,
  TUTOR_TOKEN,
  englishCaption,
  englishCount,
  englishLines,
  MAX_ENGLISH_PER_LINE,
  withTutor,
  type AskStep,
  type LessonScript as Script,
  type Step,
} from "./script";
import { DEMO_LESSONS } from "@/lib/ai/mock/lessons";
import { DEMO_SCRIPTS } from "@/data/lessons";
import { LessonSegment, type BoardCommand } from "@/lib/ai/schema";

const base = (steps: unknown[]) => ({ id: "t", skillId: "frac-add-unlike", title: "Test", skills: ["frac-add-unlike"], steps });
const ask = (over: Record<string, unknown> = {}) => ({
  kind: "ask",
  id: "q1",
  text: "Ikki qo‘shuv ikki nechaga teng?",
  expect: { kind: "number", answer: "4" },
  hints: ["Barmoqlaringda sana."],
  skills: ["frac-add-unlike"],
  right: "To‘g‘ri!",
  wrong: "Yana urinib ko‘r.",
  ...over,
});
const mustParse = (data: unknown): Script => {
  const r = parseLessonScript(data);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.value;
};
const issuesOf = (steps: unknown[]) => validateLessonScript(mustParse(base(steps))).issues;

describe("parseLessonScript", () => {
  it("parses a minimal script from an object or a JSON string", () => {
    const data = base([{ kind: "say", id: "s1", text: "Salom!" }, ask(), { kind: "pause", ms: 300 }]);
    expect(parseLessonScript(data).ok).toBe(true);
    expect(parseLessonScript(JSON.stringify(data)).ok).toBe(true);
  });

  it("names the step index, kind and id in errors", () => {
    const { expect: _drop, ...noExpect } = ask();
    void _drop;
    const r = parseLessonScript(base([{ kind: "say", id: "s1", text: "Salom!" }, noExpect]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join("\n")).toMatch(/^steps\[1\] \(ask "q1"\)\.expect: /m);
  });

  it("reports bad JSON, unknown step kinds and empty text readably", () => {
    const bad = parseLessonScript("{nope");
    expect(!bad.ok && bad.errors[0]).toMatch(/not valid JSON/);
    const kind = parseLessonScript(base([{ kind: "dance", id: "d" }]));
    expect(!kind.ok && kind.errors[0]).toMatch(/^steps\[0\] \(dance "d"\)/);
    const empty = parseLessonScript(base([{ kind: "say", id: "s", text: "  " }]));
    expect(!empty.ok && empty.errors[0]).toMatch(/steps\[0\] \(say "s"\)\.text: text is empty/);
  });

  it("chalk is strict by default and lenient on request (LLM output)", () => {
    const steps = [{ kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: 10, y: 10, text: "1 + 1" }, { op: "explode", id: "b" }] }];
    const strict = parseLessonScript(base(steps));
    expect(strict.ok).toBe(false);
    if (!strict.ok) expect(strict.errors[0]).toMatch(/^steps\[0\] \(write "w"\)\.chalk\[1\]/);
    const loose = parseLessonScript(base(steps), { lenientChalk: true });
    expect(loose.ok && loose.value.steps[0].kind === "write" && loose.value.steps[0].chalk.length).toBe(1);
  });

  it("parseSteps accepts a bare array or {steps}", () => {
    const steps = [{ kind: "say", id: "s1", text: "Salom!" }];
    expect(parseSteps(steps).ok).toBe(true);
    expect(parseSteps(JSON.stringify({ steps })).ok).toBe(true);
    const r = parseSteps([{ kind: "ask", id: "q" }]);
    expect(!r.ok && r.errors[0]).toMatch(/^steps\[0\]|^\[0\]|^0|expect|text/);
  });
});

describe("countSentences", () => {
  it.each([
    ["Salom!", 1],
    ["Salom! Bugun kasrlarni qo'shamiz.", 2],
    ["Hmm… bo'laklar har xil. Bizga bir xil bloklar kerak!", 2],
    ["Voy, to'g'ri, olti! Endi bo'lamiz. Bloklar bir xil!", 3],
    ["Nega?! Chunki", 2],
  ])("%s → %i", (t, n) => expect(countSentences(t)).toBe(n));
});

describe("validateLessonScript", () => {
  it("a clean script has no issues", () => {
    expect(issuesOf([{ kind: "say", id: "s1", text: "Salom!" }, ask()])).toEqual([]);
  });

  it("spoken lines: max 2 sentences (error), digits/symbols (warn)", () => {
    const iss = issuesOf([{ kind: "say", id: "s1", text: "Bir. Ikki. Uch." }, ask({ right: "To‘g‘ri, 4!" })]);
    expect(iss.find((i) => i.rule === "sentences")).toMatchObject({ level: "error", stepId: "s1" });
    expect(iss.find((i) => i.rule === "tts-symbols")).toMatchObject({ level: "warn", stepId: "q1" });
  });

  it("asks need a hint; choice asks need the answer among distinct choices", () => {
    expect(issuesOf([ask({ hints: [] })]).map((i) => i.rule)).toContain("ask-hints");
    const notIn = issuesOf([ask({ expect: { kind: "number", answer: "4", choices: ["3", "5", "6"] } })]);
    expect(notIn.map((i) => i.message)).toContainEqual(expect.stringMatching(/not one of the choices/));
    const dup = issuesOf([ask({ expect: { kind: "choice", answer: "a", choices: ["a", "A ", "b"] } })]);
    expect(dup.map((i) => i.message)).toContainEqual(expect.stringMatching(/same/));
  });

  const three = (over: Record<string, unknown> = {}) =>
    ask({
      expect: { kind: "number", answer: "4", choices: ["3", "4", "22"] },
      distractors: [
        { answer: "3", misconception: "miscount", feedback: "Bittasini sanamading." },
        { answer: "22", misconception: "concat-digits", feedback: "Ikki va ikkini yonma-yon yozmaymiz, qo‘shamiz." },
      ],
      ...over,
    });

  it("a question shows exactly 3 answers, each wrong one with a named misconception", () => {
    expect(issuesOf([three()])).toEqual([]);
    const two = issuesOf([three({ expect: { kind: "number", answer: "4", choices: ["3", "4"] } })]);
    expect(two.map((i) => i.message)).toContainEqual(expect.stringMatching(/exactly 3 answers, this one has 2/));
    const four = issuesOf([three({ expect: { kind: "number", answer: "4", choices: ["3", "4", "22", "5"] } })]);
    expect(four.find((i) => i.rule === "ask-choices")?.level).toBe("error");
    expect(four.map((i) => i.message)).toContainEqual(expect.stringMatching(/choice "5" has no distractor/));
    const unnamed = issuesOf([three({ distractors: [{ answer: "3", misconception: "miscount", feedback: "Sana." }] })]);
    expect(unnamed.find((i) => i.rule === "distractors")).toMatchObject({ level: "error", message: expect.stringMatching(/"22" has no distractor/) });
  });

  it("distractors: kebab-case misconception, not the answer, no duplicates, among the choices", () => {
    const bad = parseLessonScript(base([three({ distractors: [{ answer: "3", misconception: "Miscount Groups", feedback: "Sana." }] })]));
    expect(!bad.ok && bad.errors[0]).toMatch(/misconception must be a kebab-case id/);
    const iss = issuesOf([
      three({
        distractors: [
          { answer: "3", misconception: "a", feedback: "Sana." },
          { answer: "3 ", misconception: "b", feedback: "Sana." },
          { answer: "4", misconception: "c", feedback: "Sana." },
          { answer: "7", misconception: "d", feedback: "Sana." },
        ],
      }),
    ]).filter((i) => i.rule === "distractors");
    const msgs = iss.map((i) => i.message).join(" | ");
    expect(msgs).toMatch(/two distractors have the same answer/);
    expect(msgs).toMatch(/equals the right answer/);
    expect(msgs).toMatch(/distractor "7" is not one of the choices/);
    // an open ask may list common typed mistakes without choices
    expect(issuesOf([ask({ distractors: [{ answer: "22", misconception: "concat-digits", feedback: "Qo‘shamiz." }] })])).toEqual([]);
  });

  it("skill tags: warned when missing, errors for unknown ids or a script that leaves out its own skill", () => {
    const { skills: _s, ...noSkills } = ask();
    void _s;
    const s = mustParse({ id: "t", skillId: "nat-mul", title: "T", steps: [noSkills] });
    expect(validateLessonScript(s).issues.filter((i) => i.rule === "skill-tags").map((i) => i.level)).toEqual(["warn", "warn"]);
    const known = { skillIds: ["nat-mul", "nat-add-sub"] };
    const bad = mustParse({ id: "t", skillId: "nat-mul", title: "T", skills: ["nat-add-sub", "nope"], steps: [ask({ skills: ["ghost"] })] });
    const msgs = validateLessonScript(bad, known).issues.filter((i) => i.level === "error").map((i) => i.message);
    expect(msgs).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/unknown skill "nope"/),
        expect.stringMatching(/skills does not include skillId "nat-mul"/),
        expect.stringMatching(/unknown skill "ghost"/),
      ]),
    );
    expect(skillsOf(s)).toEqual(["nat-mul"]);
    expect(skillsOf(bad, bad.steps[0])).toEqual(["ghost"]);
  });

  it("misconception ids can be checked against a catalogue", () => {
    const s = mustParse(base([three()]));
    const v = validateLessonScript(s, { misconceptionIds: ["miscount"] });
    expect(v.issues.map((i) => i.message)).toEqual(['unknown misconception "concat-digits"']);
  });

  it("feedbackFor: the named distractor's line, else the generic wrong line", () => {
    const a = mustParse(base([three()])).steps[0] as AskStep;
    expect(feedbackFor(a, " 22 ")).toMatch(/yonma-yon/);
    expect(distractorFor(a, "3")?.misconception).toBe("miscount");
    expect(feedbackFor(a, "9")).toBe(a.wrong);
  });

  it("o‘/g‘ in spoken lines use the typographic ‘ (warn); speechText gives TTS the ASCII form", () => {
    const iss = issuesOf([{ kind: "say", id: "s1", text: "Bugun qo'shamiz." }, { kind: "say", id: "s2", text: "Ya'ni, qo‘shamiz." }, ask()]);
    expect(iss.map((i) => `${i.level} ${i.stepId} ${i.rule}`)).toEqual(["warn s1 apostrophe"]);
    expect(speechText("To‘g‘ri, ya'ni o’n ikki, oʻn uch")).toBe("To'g'ri, ya'ni o'n ikki, o'n uch");
  });

  it("a tutor name in any spoken/caption line is an error; {tutor} is the only placeholder", () => {
    const rules = (steps: unknown[]) => issuesOf(steps).filter((i) => i.rule === "tutor-name").map((i) => `${i.level} ${i.stepId}`);
    expect(rules([{ kind: "say", id: "s1", text: "Salom, men {tutor}!" }, ask()])).toEqual([]);
    for (const name of TUTOR_NAMES)
      expect(rules([{ kind: "say", id: "s1", text: `Salom, men ${name}!` }, ask()]), name).toEqual(["error s1"]);
    // any case, "Shox" alone, a name split over two spaces, and every line kind (hint, right, wrong, distractor feedback)
    expect(rules([{ kind: "say", id: "s1", text: "LOLA bilan sanaymiz." }, ask()])).toEqual(["error s1"]);
    expect(rules([{ kind: "say", id: "s1", text: "Shox aytdi: sanaymiz." }, ask()])).toEqual(["error s1"]);
    expect(rules([{ kind: "say", id: "s1", text: "Men Agent  Shox." }, ask()])).toEqual(["error s1"]);
    expect(rules([ask({ hints: ["Ziyo kabi sana."] })])).toEqual(["error q1"]);
    expect(rules([ask({ right: "Barakalla, Blokbek xursand!" })])).toEqual(["error q1"]);
    expect(rules([ask({ distractors: [{ answer: "22", misconception: "concat-digits", feedback: "Sardor ham shunday adashgan." }] })])).toEqual(["error q1"]);
    // whole words only: "Lolazor" and "shadowing" are not names
    expect(rules([{ kind: "say", id: "s1", text: "Lolazor bog‘ida shadowing yo‘q." }, ask()])).toEqual([]);
    // unknown placeholders are errors too (the runner only fills {tutor})
    expect(rules([{ kind: "say", id: "s1", text: "Salom, {name}!" }, ask()])).toEqual(["error s1"]);
  });

  it("withTutor fills {tutor}; the TTS check and speechText are fine with the token", () => {
    expect(TUTOR_TOKEN).toBe("{tutor}");
    expect(withTutor("Salom, men {tutor}! {tutor} bilan o‘rganamiz.", "Lola")).toBe("Salom, men Lola! Lola bilan o‘rganamiz.");
    expect(withTutor("Salom!", "Ziyo")).toBe("Salom!");
    expect(issuesOf([{ kind: "say", id: "s1", text: "Salom, men {tutor}! Bugun qo‘shamiz." }, ask()])).toEqual([]);
    expect(speechText(withTutor("Salom, men {tutor}! To‘g‘ri.", "Agent Shox"))).toBe("Salom, men Agent Shox! To'g'ri.");
  });

  it("english: every listed word is said, stands on the board, and a line has at most 2 English items", () => {
    const rules = (steps: unknown[]) => issuesOf(steps).filter((i) => i.rule === "english").map((i) => `${i.stepId}: ${i.message}`);
    const board = { kind: "write", id: "b", chalk: [{ op: "write", id: "w1", x: 40, y: 30, text: "She is a teacher." }] };
    // fine: on the board, said once each
    expect(rules([board, { kind: "say", id: "s1", text: "Shi iz, ya'ni u.", english: [{ word: "She", say: "shi" }, { word: "is", say: "iz" }] }, ask()])).toEqual([]);
    // listed but not said
    expect(rules([board, { kind: "say", id: "s1", text: "Shi, ya'ni u.", english: [{ word: "is", say: "iz" }] }, ask()])[0]).toMatch(/s1: "is" is listed but its spoken form "iz"/);
    // said but not on the board (yet)
    expect(rules([{ kind: "say", id: "s1", text: "Bu ticher.", english: [{ word: "teacher", say: "ticher" }] }, board, ask()])[0]).toMatch(/"teacher" is not on the board/);
    // an ask may show the word among its answers instead
    expect(rules([ask({ text: "Em yoki iz?", expect: { kind: "choice", answer: "am", choices: ["am", "is", "are"] }, distractors: [
      { answer: "is", misconception: "x-y", feedback: "Yo‘q." }, { answer: "are", misconception: "x-z", feedback: "Yo‘q." }],
      english: [{ word: "am", say: "em" }, { word: "is", say: "iz" }] })])).toEqual([]);
    // three items in one line
    expect(rules([board, { kind: "say", id: "s1", text: "Shi iz e ticher.", english: [{ word: "She", say: "shi" }, { word: "is", say: "iz" }, { word: "teacher", say: "ticher" }] }, ask()]))
      .toEqual([expect.stringMatching(/s1: text has 3 English items \(max 2\)/)]);
    // the real spelling must be English letters
    expect(parseLessonScript(base([{ kind: "say", id: "s1", text: "O‘qituvchi.", english: [{ word: "o‘qituvchi", say: "o‘qituvchi" }] }, ask()])).ok).toBe(false);
  });

  it("english helpers: counting (longest form first), the lines with English, the caption with the real spelling", () => {
    const words = [{ word: "I am", say: "ay em" }, { word: "am", say: "em" }, { word: "pupil", say: "pyupil" }];
    expect(englishCount("Ay em pyupil, ya'ni men o‘quvchiman.", words)).toBe(2);
    expect(englishCount("Kitob, it va mushuk.", [{ word: "it", say: "it" }])).toBe(1); // whole words only: not inside "kitob"
    expect(englishCaption("Ay em pyupil, ya'ni men o‘quvchiman.", words)).toBe("I am pupil, ya'ni men o‘quvchiman.");
    const s = mustParse(base([
      { kind: "write", id: "b", chalk: [{ op: "write", id: "w1", x: 40, y: 30, text: "I am a pupil." }] },
      { kind: "say", id: "s1", text: "Ay em, ya'ni men.", english: [{ word: "I am", say: "ay em" }] },
      { kind: "say", id: "s2", text: "Endi o‘zing." },
      ask({ hints: ["Em, ya'ni ...man.", "Barmoqlaringda sana."], english: [{ word: "am", say: "em" }] }),
    ]));
    expect(englishLines(s).map((l) => `${l.stepId} ${l.label}`)).toEqual(["s1 text", "q1 hints[0]"]);
    expect(MAX_ENGLISH_PER_LINE).toBe(2);
  });

  it("tutorId is an optional hint", () => {
    expect(mustParse(base([ask()])).tutorId).toBeUndefined();
    expect(mustParse({ ...base([ask()]), tutorId: "lola" }).tutorId).toBe("lola");
  });

  it("chalk must stay inside the 1000×620 authoring box", () => {
    expect(SCRIPT_BOARD).toEqual({ w: 1000, h: 620 });
    const low = issuesOf([{ kind: "write", id: "w", chalk: [{ op: "rect", id: "r", x: 10, y: 560, w: 100, h: 62 }] }, ask()]);
    expect(low.find((i) => i.rule === "chalk-bounds")?.message).toMatch(/1000×620/);
    expect(issuesOf([{ kind: "write", id: "w", chalk: [{ op: "rect", id: "r", x: 10, y: 560, w: 100, h: 60 }] }, ask()])).toEqual([]);
  });

  it("chalk targets must already be on the board; erase removes them", () => {
    const iss = issuesOf([
      { kind: "write", id: "w1", chalk: [{ op: "highlight", target: "ghost" }] },
      { kind: "write", id: "w2", chalk: [{ op: "write", id: "a", x: 10, y: 10, text: "a" }, { op: "erase", target: "a" }, { op: "strike", id: "s", target: "a" }] },
      ask(),
    ]);
    expect(iss.filter((i) => i.rule === "chalk-target").map((i) => i.stepId)).toEqual(["w1", "w2"]);
  });

  it("chalk off the board and a second self-correction are warnings; duplicate ids are errors", () => {
    const iss = issuesOf([
      { kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: 980, y: 10, text: "juda uzun yozuv" }, { op: "strike", id: "s1", target: "a" }, { op: "strike", id: "s2", target: "a" }] },
      { kind: "say", id: "w", text: "Salom." },
      ask(),
    ]);
    expect(iss.find((i) => i.rule === "chalk-bounds")?.level).toBe("warn");
    expect(iss.find((i) => i.rule === "self-correction")?.level).toBe("warn");
    expect(iss.find((i) => i.rule === "duplicate-id")?.level).toBe("error");
  });

  it("re-checks chalk of hand-built (unparsed) scripts", () => {
    const s = { ...base([]), steps: [{ kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: "nope", y: 0, text: "a" }] }, ask()] } as unknown as Script;
    expect(validateLessonScript(s).issues.find((i) => i.rule === "chalk-invalid")).toBeTruthy();
  });

  it("a lesson with no ask gets a warning", () => {
    expect(issuesOf([{ kind: "say", id: "s1", text: "Salom!" }]).map((i) => i.rule)).toEqual(["no-ask"]);
  });
});

// ── converters ─────────────────────────────────────────────────────────────

const flatBoard = (segs: LessonSegment[]): BoardCommand[] => segs.flatMap((s) => s.board);
const spoken = (segs: LessonSegment[]) => segs.map((s) => s.say);

describe("segmentsToScript ⇄ scriptToSegments", () => {
  for (const [skill, lesson] of Object.entries(DEMO_LESSONS)) {
    it(`${skill}: segments → script → segments keeps every line, ask and board command in order`, () => {
      const segs = lesson.segments.filter((s) => s.layer !== "note");
      const script = segmentsToScript(segs, { id: `conv-${skill}`, skillId: skill, title: skill });
      // the converted script is a valid LessonScript
      const parsed = LessonScript.safeParse(script);
      expect(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues[0])).toBe(true);
      // every ask became an ask step with its expect, its praise became `right`
      const asks = script.steps.filter((s) => s.kind === "ask");
      expect(asks.length).toBe(segs.filter((s) => s.type === "ask").length);

      const back = scriptToSegments(script);
      expect(spoken(back)).toEqual(spoken(segs));
      expect(flatBoard(back)).toEqual(flatBoard(segs));
      expect(back.map((s) => s.type === "ask")).toEqual(segs.map((s) => s.type === "ask"));
      expect(back.filter((s) => s.expect).map((s) => s.expect)).toEqual(segs.filter((s) => s.expect).map((s) => s.expect));
      // each praise keeps the board it had (it is drawn while the praise is spoken)
      segs.forEach((s, i) => {
        if (s.type === "praise" && segs[i - 1]?.type === "ask") expect(back[i].board).toEqual(s.board);
      });
      for (const s of back) expect(LessonSegment.safeParse(s).success).toBe(true);
    });
  }

  it("hint segments after an ask become its hints; note-layer segments are dropped", () => {
    const segs: LessonSegment[] = [
      { id: "a", type: "ask", emotion: "encouraging", say: "Nechta?", board: [], expect: { kind: "number", answer: "3" } },
      { id: "h", type: "hint", emotion: "encouraging", say: "Sanab ko'r.", board: [] },
      { id: "n", type: "explain", layer: "note", emotion: "neutral", say: "Savolga javob.", board: [] },
    ];
    const script = segmentsToScript(segs, { id: "x", skillId: "x", title: "x" });
    expect(script.steps).toEqual([
      { kind: "ask", id: "a", text: "Nechta?", expect: { kind: "number", answer: "3" }, hints: ["Sanab ko'r."], right: DEFAULT_RIGHT, wrong: expect.any(String) },
    ]);
  });

  it("text-less writes and pauses carry their chalk forward; at the end they join the last segment", () => {
    const w = (id: string): BoardCommand => ({ op: "write", id, x: 10, y: 10, text: id });
    const steps: Step[] = [
      { kind: "write", id: "w0", chalk: [w("a")] },
      { kind: "say", id: "s1", text: "Bir." },
      { kind: "pause", ms: 200 },
      { kind: "write", id: "w1", chalk: [w("b")] },
    ];
    const segs = scriptToSegments({ id: "x", skillId: "x", title: "x", steps });
    expect(segs).toHaveLength(1);
    expect(segs[0].board.map((c) => c.op === "write" ? c.id : c.op)).toEqual(["a", "pause", "b"]);
  });

  for (const s of Object.values(DEMO_SCRIPTS)) {
    it(`${s.skillId}: demo script → segments → script keeps spoken lines and chalk`, () => {
      const segs = scriptToSegments(s);
      for (const seg of segs) expect(LessonSegment.safeParse(seg).success).toBe(true);
      const again = segmentsToScript(segs, s);
      const lines = (x: Script) => x.steps.flatMap((st) => (st.kind === "ask" ? [st.text, st.right] : "text" in st && st.text ? [st.text] : []));
      const chalk = (x: Script) => x.steps.flatMap((st) => (st.kind === "say" || st.kind === "write" ? st.chalk ?? [] : []));
      expect(lines(again)).toEqual(lines(s));
      expect(chalk(again)).toEqual(chalk(s));
      expect(again.steps.filter((st) => st.kind === "ask").map((st) => (st.kind === "ask" ? st.expect : null))).toEqual(
        s.steps.filter((st) => st.kind === "ask").map((st) => (st.kind === "ask" ? st.expect : null)),
      );
    });
  }
});

// Lesson script (docs/interfaces-v4.md §4): a lesson is DATA, not code.
//
// Format
// ------
//   LessonScript = { id, skillId, title, tutorId?, skills?, steps: Step[] }
//   `tutorId` is a HINT only (a fallback when the learner has no tutor): the stage always plays the LEARNER's tutor.
//   Step =
//    | { kind: "say";   id, text, emotion?, gesture?, look?, chalk? }   // tutor speaks; chalk (if any) is drawn WHILE speaking
//    | { kind: "write"; id, text?, chalk }                              // tutor walks to the board and writes; text = optional line said while writing
//    | { kind: "ask";   id, text, expect, hints, right, wrong, answerMode?, skills?, distractors? }
//    | { kind: "pause"; ms }
//
// - Every spoken line (say/write text, ask text, hints, right, wrong) is Uzbek (Latin script), at most 2 sentences,
//   numbers spelled as words so TTS reads them well ("oltidan besh", not "5/6").
// - Never name a tutor in text: the learner may have any of the 8. Write the placeholder `{tutor}` ("Salom, men
//   {tutor}!"); the runner substitutes the learner's tutor name with `withTutor(text, name)`. `{tutor}` is the only
//   placeholder.
// - o‘/g‘ use the typographic ‘ (U+2018) like the UI and the captions; the tutuq belgisi is ’ (U+2019: ya’ni).
//   Before TTS (and its cache key) call `speechText(text)`: it maps every apostrophe variant back to ASCII ', so the
//   voice and the cached audio are exactly what they were with ASCII text.
// - `chalk` uses the existing board command language (`BoardCommand`, src/lib/ai/schema.ts). Coordinates are the flat
//   1000×625 board (BOARD_W × BOARD_H); scripts keep every stroke inside the 1000×620 authoring box (SCRIPT_BOARD),
//   agreed with To2-scene in docs/interfaces.md.
// - Skill tags: `skills` on the script and on each ask are ids from src/data/skills.uz.json (To2-plans / mastery use
//   them). `skillsOf(script, step?)` falls back to [script.skillId].
// - Choice asks show exactly CHOICE_COUNT (3) answers: the right one + 2 distractors. Every distractor is listed in
//   `distractors` with a named misconception id and a spoken `feedback` line (why it is tempting + the fix).
//   Open asks (`type` / `voice`) may list common wrong answers the same way. `feedbackFor(step, given)` picks the line.
// - `expect` is the existing `Expect`; the server/client checks answers with mathjs (src/lib/learning/checker.ts).
// - `ask`: the runner shows the answer UI (`answerMode`, default: "choice" when `expect.choices` exist, else "type"),
//   says `hints[n]` after the n-th miss (the last hint repeats), `wrong` on every miss and `right` on success.
//   The hint list is ordered: first the hint for the most common misconception, then a more concrete one.
// - `write` without `text`: the board changes silently (e.g. right after an `ask`, the answer is written in).
//
// API
//   parseLessonScript(json)        → zod parse with readable errors (string or object input)
//   parseSteps(json)               → the same for a bare Step[] (what the LLM returns, §5)
//   validateLessonScript(script)   → content rules (sentence count, ask completeness, chalk validity, board bounds…)
//   segmentsToScript(segments, m)  → converter from the existing LessonSegment[] format
//   scriptToSegments(script)       → the reverse, so a script can play on the existing segment player
import { ConverseStep } from "./converse";
import { z } from "zod";
import { BoardCommand, EMOTIONS, Expect, parseBoard, type LessonSegment } from "@/lib/ai/schema";
import { bbox, isDraw, WORK_AREA } from "@/lib/board/model";

// Mirrors of the tutor runtime types (§2). src/lib/tutor/** may not exist yet on every branch, so they live here as
// zod enums; when the runtime lands, these must stay equal to its `TripoId` / `GestureName` / lookAt string targets.
export const TRIPO_IDS = ["ziyo", "lola", "blokbek"] as const;
export const GESTURES = ["wave", "point", "thumbsUp", "cheer", "think", "nod", "shake", "shrug", "celebrate", "encourage"] as const;
export const LOOK_TARGETS = ["learner", "board", "chalk", "answers"] as const;
export const ANSWER_MODES = ["choice", "voice", "type"] as const;
export type TripoId = (typeof TRIPO_IDS)[number];
export type GestureName = (typeof GESTURES)[number];
export type LookTarget = (typeof LOOK_TARGETS)[number];
export type AnswerMode = (typeof ANSWER_MODES)[number];

const stepId = z.string().trim().min(1, "id is empty").max(64);
const spoken = z.string().trim().min(1, "text is empty").max(300, "text is longer than 300 characters");
const chalkList = z.array(BoardCommand).max(40);
const skillTag = z.string().trim().min(1).max(64);
const skillTags = z.array(skillTag).min(1, "skills is empty").max(6);

/** Choice questions show exactly this many answers (the right one + 2 distractors). */
export const CHOICE_COUNT = 3;
/** The authoring box for lesson chalk (agreed with To2-scene): inside the 1000×625 board, 5 px clear at the bottom. */
export const SCRIPT_BOARD = { w: 1000, h: 620 } as const;

/** A wrong answer tied to a named misconception. `feedback` is spoken when the learner gives exactly this answer. */
export const Distractor = z.object({
  answer: z.coerce.string().trim().min(1).max(60),
  misconception: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "misconception must be a kebab-case id"),
  feedback: spoken,
});

/**
 * An English word or short phrase inside an Uzbek line (English lessons). The Uzbek voice cannot read English
 * spelling, so the spoken text carries `say`, the way the Uzbek voice reads it ("ticher"), and the board shows `word`,
 * the real spelling ("teacher"). Listing it marks the line, so a runner/TTS can treat it specially later (show `word`
 * in the caption with `englishCaption`, switch to an English voice…).
 */
export const EnglishWord = z.object({
  word: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z][A-Za-z ._-]*$/, "word must be English letters (real spelling)"),
  say: z.string().trim().min(1).max(40),
});
const englishList = z.array(EnglishWord).min(1).max(8);
/** At most this many English items in one spoken line (the voice is Uzbek). */
export const MAX_ENGLISH_PER_LINE = 2;

export const SayStep = z.object({
  kind: z.literal("say"),
  id: stepId,
  text: spoken,
  emotion: z.enum(EMOTIONS).optional(),
  gesture: z.enum(GESTURES).optional(),
  /**
   * An animation cue for a tutor with its own clips (speaking-buddy: present_board, point_board, ta_da…). Such a
   * tutor plays it instead of `gesture`; every other tutor plays `gesture` (keep it set as the fallback).
   */
  cue: z
    .string()
    .trim()
    .regex(/^[a-z][a-z_]{1,31}$/, "cue must be a snake_case name")
    .optional(),
  look: z.enum(LOOK_TARGETS).optional(),
  chalk: chalkList.optional(),
  english: englishList.optional(),
});
export const WriteStep = z.object({
  kind: z.literal("write"),
  id: stepId,
  text: spoken.optional(),
  chalk: chalkList.min(1, "a write step needs at least one chalk command"),
  english: englishList.optional(),
});
export const AskStep = z.object({
  kind: z.literal("ask"),
  id: stepId,
  text: spoken,
  expect: Expect,
  hints: z.array(spoken).max(5),
  right: spoken,
  wrong: spoken,
  answerMode: z.enum(ANSWER_MODES).optional(),
  skills: skillTags.optional(),
  distractors: z.array(Distractor).max(6).optional(),
  english: englishList.optional(),
  /**
   * A pronunciation ask (English): the id of a PronItem (config/courses/english/pronunciation/items.ts). The runner
   * checks the spoken answer with checkPronunciation + teacherMove (near-miss → "fix this sound" line, two misses →
   * the tutor models it and moves on, no penalty) instead of checkAnswer, and the learner may skip it.
   */
  pronounce: z.string().trim().regex(/^[a-z0-9-]+$/).max(40).optional(),
});
export const PauseStep = z.object({ kind: z.literal("pause"), ms: z.number().int().min(0).max(10_000) });

/** `converse`: a short real conversation in English inside the lesson (src/lib/lesson/converse.ts) */
export { ConverseStep };
export const Step = z.discriminatedUnion("kind", [SayStep, WriteStep, AskStep, PauseStep, ConverseStep]);
export const Steps = z.array(Step).min(1).max(80);
export const LessonScript = z.object({
  id: z.string().trim().min(1).max(64),
  skillId: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(120),
  /** A hint only (fallback when there is no learner tutor). Text never depends on it: it uses {tutor}. */
  tutorId: z.enum(TRIPO_IDS).optional(),
  skills: skillTags.optional(),
  steps: Steps,
});

export type SayStep = z.infer<typeof SayStep>;
export type WriteStep = z.infer<typeof WriteStep>;
export type AskStep = z.infer<typeof AskStep>;
export type PauseStep = z.infer<typeof PauseStep>;
export type ConverseStepT = z.infer<typeof ConverseStep>;
export type Distractor = z.infer<typeof Distractor>;
export type EnglishWord = z.infer<typeof EnglishWord>;
export type Step = z.infer<typeof Step>;
export type LessonScript = z.infer<typeof LessonScript>;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export interface ParseOptions {
  /** Drop invalid / unknown chalk commands (logged) instead of failing — for LLM output. Default false (strict). */
  lenientChalk?: boolean;
}

// ── parsing ────────────────────────────────────────────────────────────────

function toData(json: unknown): { ok: true; data: unknown } | { ok: false; error: string } {
  if (typeof json !== "string") return { ok: true, data: json };
  try {
    return { ok: true, data: JSON.parse(json) };
  } catch (e) {
    return { ok: false, error: `not valid JSON: ${(e as Error).message}` };
  }
}

function lenient(steps: unknown): unknown {
  if (!Array.isArray(steps)) return steps;
  return steps.map((s) => (s && typeof s === "object" && "chalk" in s ? { ...s, chalk: parseBoard((s as { chalk: unknown }).chalk) } : s));
}

/** "steps.3.expect.answer" → `steps[3] (ask "f7").expect.answer` so the author can find the step. */
function describe(issue: { path: PropertyKey[]; message: string }, data: unknown, stepsAt: (string | number)[]): string {
  const path = issue.path;
  let where = "";
  let rest = path;
  const n = stepsAt.length;
  if (path.length > n && stepsAt.every((p, i) => path[i] === p) && typeof path[n] === "number") {
    const idx = path[n] as number;
    let steps: unknown = data;
    for (const p of stepsAt) steps = (steps as Record<string | number, unknown> | undefined)?.[p];
    const st = Array.isArray(steps) ? (steps[idx] as { kind?: unknown; id?: unknown } | undefined) : undefined;
    const tag = st && typeof st === "object" ? ` (${String(st.kind ?? "?")}${st.id !== undefined ? ` "${String(st.id)}"` : ""})` : "";
    where = `steps[${idx}]${tag}`;
    rest = path.slice(n + 1);
  }
  const tail = rest.map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`)).join("");
  const loc = (where + tail).replace(/^\./, "") || "(root)";
  return `${loc}: ${issue.message}`;
}

/** Parse a lesson script (object or JSON string). Errors name the step index, kind and id. */
export function parseLessonScript(json: unknown, opts: ParseOptions = {}): ParseResult<LessonScript> {
  const d = toData(json);
  if (!d.ok) return { ok: false, errors: [d.error] };
  let data = d.data;
  if (opts.lenientChalk && data && typeof data === "object" && !Array.isArray(data)) {
    data = { ...(data as object), steps: lenient((data as { steps?: unknown }).steps) };
  }
  const r = LessonScript.safeParse(data);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, errors: r.error.issues.map((i) => describe(i, data, ["steps"])) };
}

/** Parse a bare Step[] (or {steps:[…]}) — the LLM output shape of §5. */
export function parseSteps(json: unknown, opts: ParseOptions = {}): ParseResult<Step[]> {
  const d = toData(json);
  if (!d.ok) return { ok: false, errors: [d.error] };
  let data = d.data;
  if (data && !Array.isArray(data) && typeof data === "object" && Array.isArray((data as { steps?: unknown }).steps)) {
    data = (data as { steps: unknown[] }).steps;
  }
  if (opts.lenientChalk) data = lenient(data);
  const r = Steps.safeParse(data);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, errors: r.error.issues.map((i) => describe(i, data, [])) };
}

/** Parse or throw one readable Error (for bundled lesson data). */
export function loadLessonScript(json: unknown, name = "lesson"): LessonScript {
  const r = parseLessonScript(json);
  if (!r.ok) throw new Error(`${name}: invalid lesson script\n  ${r.errors.join("\n  ")}`);
  return r.value;
}

// ── content rules ───────────────────────────────────────────────────────────

export interface ScriptIssue {
  level: "error" | "warn";
  /** step index in script.steps (-1 = whole script) */
  index: number;
  stepId?: string;
  rule:
    | "duplicate-id"
    | "sentences"
    | "tts-symbols"
    | "ask-hints"
    | "ask-choices"
    | "chalk-invalid"
    | "chalk-bounds"
    | "chalk-target"
    | "self-correction"
    | "no-ask"
    | "skill-tags"
    | "distractors"
    | "apostrophe"
    | "tutor-name"
    | "english";
  message: string;
}

export const MAX_SENTENCES = 2;
/** At most one self-correction (a `strike`) per lesson — CLAUDE.md §5b rule 4. */
export const MAX_STRIKES = 1;

/** Sentences = chunks ended by . ! ? followed by a space or the end. "…" does not end a sentence (it is a pause). */
export function countSentences(text: string): number {
  return text
    .split(/[.!?]+(?=\s|$)/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
}

/** The placeholder for the learner's tutor name in spoken/caption text. */
export const TUTOR_TOKEN = "{tutor}";
/** The 8 tutors' display names (src/config/characters.ts; a test keeps them equal). None may appear in script text. */
export const TUTOR_NAMES = ["Blokbek", "Agent Shox", "Lola", "Ziyo", "Sardor", "Ravshan", "Diyorbek", "Shadow"] as const;
// Whole word, any case; "Shox" alone also counts. ‘/' are word letters in Uzbek (so "lola‘" style joins don't hide a name).
const TUTOR_NAME_RE = new RegExp(
  String.raw`(?<![\p{L}‘'])(` +
    [...TUTOR_NAMES, "Shox"].map((n) => n.replace(/ /g, String.raw`\s+`)).join("|") +
    String.raw`)(?![\p{L}‘'])`,
  "iu",
);

// ── English words in Uzbek lines ───────────────────────────────────────────

/** A whole-word, case-insensitive matcher for one spoken form (letters and ‘ ' count as word characters). */
const wordRe = (form: string, flags = "iu") =>
  new RegExp(String.raw`(?<![\p{L}‘'])` + form.trim().replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`).replace(/\s+/g, String.raw`\s+`) + String.raw`(?![\p{L}‘'])`, flags);

/** The English items a step lists (empty for steps without English). */
export function englishOf(step: Step): EnglishWord[] {
  return step.kind === "pause" || step.kind === "converse" ? [] : (step.english ?? []);
}

/** How many English items (their spoken forms) a line contains. */
export function englishCount(text: string, words: EnglishWord[]): number {
  // longest forms first, so "ay em" is counted once and not again as "em"
  let rest = text;
  let n = 0;
  for (const w of [...words].sort((a, b) => b.say.length - a.say.length)) {
    const re = wordRe(w.say, "giu");
    rest = rest.replace(re, () => {
      n++;
      return " ";
    });
  }
  return n;
}

/** The spoken lines of a script that contain English (what the voice has to say in English), in order. */
export function englishLines(script: LessonScript): { stepId: string; label: string; text: string }[] {
  return script.steps.flatMap((step) => {
    const words = englishOf(step);
    if (!words.length || !("id" in step)) return [];
    return spokenLines(step)
      .filter((l) => englishCount(l.text, words) > 0)
      .map((l) => ({ stepId: step.id, ...l }));
  });
}

/** A caption with the real English spelling in place of the Uzbek reading ("Shi iz e ticher" → "She is a teacher"). */
export function englishCaption(text: string, words: EnglishWord[]): string {
  let out = text;
  for (const w of [...words].sort((a, b) => b.say.length - a.say.length)) out = out.replace(wordRe(w.say, "giu"), w.word);
  return out;
}

/** Put the learner's tutor name into a line ("Salom, men {tutor}!" → "Salom, men Ziyo!"). */
export function withTutor(text: string, tutorName: string): string {
  return text.split(TUTOR_TOKEN).join(tutorName);
}

/** o‘/g‘ written with an ASCII ' or a look-alike (’ ʻ ʼ `): captions should use ‘ like the UI. */
const OKINA_NOT_TYPOGRAPHIC = /[oOgG]['’ʻʼ`]/;

/**
 * The text to send to TTS (and to key its audio cache): every apostrophe variant (‘ ’ ʻ ʼ `) → ASCII '.
 * Captions keep o‘/g‘; the voice gets the same text as before the switch, so pronunciation and cached audio don't change.
 */
export function speechText(text: string): string {
  return text.replace(/[‘’ʻʼ`]/g, "'");
}

/** Spoken text must be TTS-friendly: numbers as words, no math symbols. */
const TTS_UNFRIENDLY = /[0-9+=/%*×÷·<>^−]/;

/** Spoken lines of a step, with a label for messages. */
export function spokenLines(step: Step): { label: string; text: string }[] {
  switch (step.kind) {
    case "say":
      return [{ label: "text", text: step.text }];
    case "write":
      return step.text ? [{ label: "text", text: step.text }] : [];
    case "ask":
      return [
        { label: "text", text: step.text },
        ...step.hints.map((h, i) => ({ label: `hints[${i}]`, text: h })),
        { label: "right", text: step.right },
        { label: "wrong", text: step.wrong },
        ...(step.distractors ?? []).map((d, i) => ({ label: `distractors[${i}].feedback`, text: d.feedback })),
      ];
    case "pause":
      return [];
    case "converse":
      // the Uzbek lines the tutor's voice says (the English lines go to the English voice: englishTalkLines)
      return [
        { label: "intro", text: step.intro },
        ...step.turns.map((t, i) => ({ label: `turns[${i}].hint_uz`, text: t.hint_uz })),
        { label: "outro", text: step.outro },
      ];
  }
}

const normChoice = (s: string) => s.trim().toLowerCase().replace(/[’`ʻʼ‘]/g, "'").replace(/\s+/g, " ");

/** Resolve the answer mode the runner should use. */
export function answerModeOf(step: AskStep): AnswerMode {
  return step.answerMode ?? (step.expect.choices?.length ? "choice" : "type");
}

/** Skill tags of an ask (or of the whole script): its own `skills`, else the script's, else [script.skillId]. */
export function skillsOf(script: Pick<LessonScript, "skillId" | "skills">, step?: Step): string[] {
  if (step?.kind === "ask" && step.skills?.length) return step.skills;
  return script.skills?.length ? script.skills : [script.skillId];
}

/** The distractor the learner's answer matches (same text, ignoring case/spaces/apostrophe style), if any. */
export function distractorFor(step: AskStep, given: string): Distractor | undefined {
  const g = normChoice(given);
  return step.distractors?.find((d) => normChoice(d.answer) === g);
}

/** What the tutor says after a miss: the matching distractor's feedback, else the generic `wrong` line. */
export function feedbackFor(step: AskStep, given: string): string {
  return distractorFor(step, given)?.feedback ?? step.wrong;
}

export interface ValidateOptions {
  /** Known skill ids (e.g. from src/data/skills.uz.json); unknown tags become errors. Omit to skip the check. */
  skillIds?: Iterable<string>;
  /** Known misconception ids (e.g. src/data/lessons/misconceptions.ts); unknown ids become errors. */
  misconceptionIds?: Iterable<string>;
}

/**
 * Content rules for a script (on top of the zod shape):
 * - every spoken line ≤ 2 sentences (error) and TTS-friendly, no digits or math symbols (warn);
 * - every ask has ≥ 1 hint, non-empty right/wrong (zod), choices when shown as choices, the answer among them;
 * - choice asks show exactly 3 answers, each wrong one listed in `distractors` with a named misconception (error);
 * - skill tags on the script and every ask (warn if missing; error if unknown when `opts.skillIds` is given);
 * - every chalk command is valid against the board command schema; draw commands stay in the 1000×620 box (warn);
 *   highlight/strike/erase/arrow targets were drawn earlier (error);
 * - at most one self-correction (`strike`) per lesson (warn); at least one ask (warn); unique step ids (error).
 */
export function validateLessonScript(script: LessonScript, opts: ValidateOptions = {}): { ok: boolean; issues: ScriptIssue[] } {
  const issues: ScriptIssue[] = [];
  const knownSkills = opts.skillIds ? new Set(opts.skillIds) : null;
  const knownMis = opts.misconceptionIds ? new Set(opts.misconceptionIds) : null;
  const add = (level: ScriptIssue["level"], index: number, step: Step | undefined, rule: ScriptIssue["rule"], message: string) =>
    issues.push({ level, index, stepId: step && "id" in step ? step.id : undefined, rule, message });

  const checkSkills = (tags: string[], index: number, step: Step | undefined, where: string) => {
    if (new Set(tags).size !== tags.length) add("error", index, step, "skill-tags", `${where} has a skill tag twice`);
    if (knownSkills) for (const t of tags) if (!knownSkills.has(t)) add("error", index, step, "skill-tags", `${where}: unknown skill "${t}"`);
  };
  if (!script.skills?.length) add("warn", -1, undefined, "skill-tags", "the script has no skill tags (skills)");
  else {
    checkSkills(script.skills, -1, undefined, "skills");
    if (!script.skills.includes(script.skillId)) add("error", -1, undefined, "skill-tags", `skills does not include skillId "${script.skillId}"`);
  }
  if (knownSkills && !knownSkills.has(script.skillId)) add("error", -1, undefined, "skill-tags", `unknown skillId "${script.skillId}"`);

  const seen = new Set<string>();
  const drawn = new Set<string>();
  /** where each drawn element starts (x), for erase "work"; the divider under a reserved key */
  const drawnX = new Map<string, number>();
  const dividers = new Set<string>();
  const boardText: string[] = [];
  let strikes = 0;
  let asks = 0;

  script.steps.forEach((step, i) => {
    if ("id" in step) {
      if (seen.has(step.id)) add("error", i, step, "duplicate-id", `step id "${step.id}" is used twice`);
      seen.add(step.id);
    }
    for (const { label, text } of spokenLines(step)) {
      const n = countSentences(text);
      if (n > MAX_SENTENCES) add("error", i, step, "sentences", `${label} has ${n} sentences (max ${MAX_SENTENCES}): "${text}"`);
      if (TTS_UNFRIENDLY.test(text)) add("warn", i, step, "tts-symbols", `${label} has digits or math symbols; spell numbers as words: "${text}"`);
      const name = TUTOR_NAME_RE.exec(text)?.[1];
      if (name) add("error", i, step, "tutor-name", `${label} names the tutor "${name}"; write ${TUTOR_TOKEN} (the learner may have any tutor): "${text}"`);
      for (const ph of text.match(/\{[^}]*\}/g) ?? [])
        if (ph !== TUTOR_TOKEN) add("error", i, step, "tutor-name", `${label} has the unknown placeholder ${ph}; only ${TUTOR_TOKEN} exists: "${text}"`);
      if (OKINA_NOT_TYPOGRAPHIC.test(text)) add("warn", i, step, "apostrophe", `${label} writes o'/g' without the typographic ‘ (o‘, g‘): "${text}"`);
    }
    // English: every listed word is said (its Uzbek reading is in a line of this step), stands on the board (this
    // step's chalk or earlier, or the ask's answers), and no line carries more than MAX_ENGLISH_PER_LINE items
    for (const c of step.kind === "say" || step.kind === "write" ? step.chalk ?? [] : [])
      if (c.op === "write") boardText.push(c.text);
    const words = englishOf(step);
    if (words.length) {
      const lines = spokenLines(step);
      const shown = [...boardText, ...(step.kind === "ask" ? [...(step.expect.choices ?? []), step.expect.prompt ?? "", step.expect.answer] : [])];
      for (const w of words) {
        if (!lines.some((l) => wordRe(w.say).test(l.text)))
          add("error", i, step, "english", `"${w.word}" is listed but its spoken form "${w.say}" is in no line of this step`);
        if (!shown.some((t) => wordRe(w.word).test(t)))
          add("error", i, step, "english", `"${w.word}" is not on the board (write the real spelling before or while it is said)`);
      }
      for (const { label, text } of lines) {
        const n = englishCount(text, words);
        if (n > MAX_ENGLISH_PER_LINE) add("error", i, step, "english", `${label} has ${n} English items (max ${MAX_ENGLISH_PER_LINE}): "${text}"`);
      }
    }
    if (step.kind === "ask") {
      asks++;
      if (step.hints.length < 1) add("error", i, step, "ask-hints", "an ask needs at least one hint");
      if (new Set(step.hints.map(normChoice)).size !== step.hints.length) add("warn", i, step, "ask-hints", "two hints are the same");
      const choices = step.expect.choices ?? [];
      const answer = normChoice(step.expect.answer);
      // an open ask may still carry choices (a fallback the runner can show); then the same rules apply
      const hasChoices = answerModeOf(step) === "choice" || step.expect.kind === "choice" || choices.length > 0;
      if (hasChoices) {
        if (choices.length !== CHOICE_COUNT)
          add("error", i, step, "ask-choices", `a question shows exactly ${CHOICE_COUNT} answers, this one has ${choices.length}`);
        if (!choices.some((c) => normChoice(c) === answer))
          add("error", i, step, "ask-choices", `the answer "${step.expect.answer}" is not one of the choices`);
      }
      if (new Set(choices.map(normChoice)).size !== choices.length) add("error", i, step, "ask-choices", "two choices are the same");
      if (!step.skills?.length) add("warn", i, step, "skill-tags", "the ask has no skill tags (skills)");
      else checkSkills(step.skills, i, step, "skills");
      const ds = step.distractors ?? [];
      const dAnswers = ds.map((d) => normChoice(d.answer));
      if (new Set(dAnswers).size !== dAnswers.length) add("error", i, step, "distractors", "two distractors have the same answer");
      if (dAnswers.includes(answer)) add("error", i, step, "distractors", `a distractor equals the right answer "${step.expect.answer}"`);
      if (hasChoices) {
        for (const c of choices) {
          const n = normChoice(c);
          if (n !== answer && !dAnswers.includes(n)) add("error", i, step, "distractors", `choice "${c}" has no distractor (name its misconception)`);
        }
        for (const d of ds)
          if (!choices.some((c) => normChoice(c) === normChoice(d.answer)))
            add("error", i, step, "distractors", `distractor "${d.answer}" is not one of the choices`);
      }
      if (knownMis) for (const d of ds) if (!knownMis.has(d.misconception)) add("error", i, step, "distractors", `unknown misconception "${d.misconception}"`);
    }
    const chalk = step.kind === "say" || step.kind === "write" ? step.chalk ?? [] : [];
    chalk.forEach((cmd, k) => {
      const r = BoardCommand.safeParse(cmd);
      if (!r.success) {
        add("error", i, step, "chalk-invalid", `chalk[${k}] (${String((cmd as { op?: unknown }).op)}): ${r.error.issues[0]?.message}`);
        return;
      }
      const c = r.data;
      const targets: string[] = [];
      if (c.op === "highlight" || c.op === "strike") targets.push(c.target);
      if (c.op === "erase" && c.target !== "all" && c.target !== "note" && c.target !== WORK_AREA) targets.push(c.target);
      if (c.op === "arrow") for (const end of [c.from, c.to]) if (typeof end === "string") targets.push(end);
      for (const t of targets) if (!drawn.has(t)) add("error", i, step, "chalk-target", `chalk[${k}] (${c.op}) targets "${t}", which is not on the board yet`);
      if (c.op === "strike") strikes++;
      if (c.op === "erase") {
        if (c.target === "all") drawn.clear();
        else if (c.target === WORK_AREA) {
          // the working area goes, the divider and the side column stay (model.ts applyCommand)
          const dx = drawnX.get("\u0000divider");
          for (const [id, x] of drawnX) if (dx == null || (id !== "\u0000divider" && x < dx && !dividers.has(id))) drawn.delete(id);
        } else drawn.delete(c.target);
      }
      if (isDraw(c)) {
        drawn.add(c.id);
        if (c.op === "divider") {
          drawnX.set("\u0000divider", c.x);
          dividers.add(c.id);
        } else drawnX.set(c.id, c.op === "strike" || (c.op === "arrow" && (typeof c.from === "string" || typeof c.to === "string")) ? 0 : bbox(c).x); // a strike is an element too (its own id): it can be erased with what it crossed out
        if (c.op !== "divider" && c.op !== "strike" && !(c.op === "arrow" && (typeof c.from === "string" || typeof c.to === "string"))) {
          const b = bbox(c);
          if (b.x < 0 || b.y < 0 || b.x + b.w > SCRIPT_BOARD.w || b.y + b.h > SCRIPT_BOARD.h)
            add("warn", i, step, "chalk-bounds", `chalk[${k}] (${c.op} "${c.id}") leaves the ${SCRIPT_BOARD.w}×${SCRIPT_BOARD.h} authoring box`);
        }
      }
    });
  });
  if (strikes > MAX_STRIKES) add("warn", -1, undefined, "self-correction", `${strikes} strikes; use at most ${MAX_STRIKES} self-correction per lesson`);
  if (asks === 0) add("warn", -1, undefined, "no-ask", "the lesson never asks the learner anything");
  return { ok: !issues.some((x) => x.level === "error"), issues };
}

// ── converters ─────────────────────────────────────────────────────────────

export interface ScriptMeta {
  id: string;
  skillId: string;
  title: string;
  tutorId?: TripoId;
  skills?: string[];
}

/** Used when a converted `ask` has no following praise / no wrong line in the source. */
export const DEFAULT_RIGHT = "To‘g‘ri, barakalla!";
export const DEFAULT_WRONG = "Hechqisi yo‘q, yana bir urinib ko‘ramiz.";

/**
 * Existing LessonSegment[] → LessonScript.
 * - explain / check / praise / hint (not attached to an ask) → `say` (emotion kept, board → chalk).
 * - ask → a text-less `write` with its board (if any), then the `ask`.
 *   `hint` segments right after it become `hints`; the next `praise` becomes `right`, and its board a text-less `write`.
 * - `layer: "note"` (interruption answers) is not part of a lesson script and is dropped.
 * Converted asks may have no hints: run validateLessonScript and add them by hand.
 */
export function segmentsToScript(segments: LessonSegment[], meta: ScriptMeta): LessonScript {
  const steps: Step[] = [];
  const segs = segments.filter((s) => s.layer !== "note");
  const ids = new Set<string>();
  const uid = (base: string) => {
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    return id;
  };
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.type === "ask" && s.expect) {
      if (s.board.length) steps.push({ kind: "write", id: uid(`${s.id}-board`), chalk: s.board });
      const hints: string[] = [];
      while (segs[i + 1]?.type === "hint") hints.push(segs[++i].say);
      let right = DEFAULT_RIGHT;
      let after: BoardCommand[] = [];
      if (segs[i + 1]?.type === "praise") {
        const p = segs[++i];
        right = p.say;
        after = p.board;
      }
      steps.push({ kind: "ask", id: uid(s.id), text: s.say, expect: s.expect, hints, right, wrong: DEFAULT_WRONG });
      if (after.length) steps.push({ kind: "write", id: uid(`${s.id}-right`), chalk: after });
      continue;
    }
    steps.push({ kind: "say", id: uid(s.id), text: s.say, emotion: s.emotion, ...(s.board.length ? { chalk: s.board } : {}) });
  }
  return { ...meta, steps };
}

/**
 * LessonScript → LessonSegment[] (so a script can play on the existing segment player and few-shot prompts).
 * - say → explain; write with text → explain; ask → ask + a praise (`right`).
 * - A text-less write (and a pause) carries its chalk into the next segment. The first text-less write right after
 *   an ask goes to that ask's praise instead (segmentsToScript puts a praise's board there). At the very end,
 *   leftover chalk is appended to the last segment.
 * Hints and the wrong line have no place in a LessonSegment and are dropped.
 */
export function scriptToSegments(script: LessonScript): LessonSegment[] {
  const out: LessonSegment[] = [];
  let pending: BoardCommand[] = [];
  // the praise of the ask just before, still collecting the chalk of text-less writes
  const cur: { praise: LessonSegment | null } = { praise: null };
  const push = (seg: LessonSegment) => {
    out.push({ ...seg, board: [...pending, ...seg.board] });
    pending = [];
    cur.praise = null;
  };
  for (const step of script.steps) {
    if (step.kind === "pause") {
      (cur.praise ? cur.praise.board : pending).push({ op: "pause", ms: step.ms });
      continue;
    }
    // a conversation has no segment form (the classic player skips it)
    if (step.kind === "converse") continue;
    if (step.kind === "write" && !step.text) {
      // only the first text-less write after an ask is the praise's board; later ones lead into the next segment
      if (cur.praise) cur.praise.board.push(...step.chalk);
      else pending.push(...step.chalk);
      cur.praise = null;
      continue;
    }
    if (step.kind === "say") {
      push({ id: step.id, type: "explain", emotion: step.emotion ?? "neutral", say: step.text, board: step.chalk ?? [] });
    } else if (step.kind === "write") {
      push({ id: step.id, type: "explain", emotion: "neutral", say: step.text!, board: step.chalk });
    } else {
      push({ id: step.id, type: "ask", emotion: "encouraging", say: step.text, board: [], expect: step.expect });
      const p: LessonSegment = { id: `${step.id}-right`, type: "praise", emotion: "happy", say: step.right, board: [] };
      out.push(p);
      cur.praise = p;
    }
  }
  if (pending.length && out.length) out[out.length - 1].board.push(...pending);
  return out;
}

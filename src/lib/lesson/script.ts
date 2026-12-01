// Lesson script (docs/interfaces-v4.md §4): a lesson is DATA, not code.
//
// Format
// ------
//   LessonScript = { id, skillId, title, tutorId?, steps: Step[] }
//   Step =
//    | { kind: "say";   id, text, emotion?, gesture?, look?, chalk? }   // tutor speaks; chalk (if any) is drawn WHILE speaking
//    | { kind: "write"; id, text?, chalk }                              // tutor walks to the board and writes; text = optional line said while writing
//    | { kind: "ask";   id, text, expect, hints, right, wrong, answerMode? }
//    | { kind: "pause"; ms }
//
// - Every spoken line (say/write text, ask text, hints, right, wrong) is Uzbek (Latin script), at most 2 sentences,
//   numbers spelled as words so TTS reads them well ("oltidan besh", not "5/6").
// - `chalk` uses the existing board command language (`BoardCommand`, src/lib/ai/schema.ts) on the 1000×625 board.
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
import { z } from "zod";
import { BoardCommand, EMOTIONS, Expect, parseBoard, type LessonSegment } from "@/lib/ai/schema";
import { BOARD_H, BOARD_W, bbox, isDraw } from "@/lib/board/model";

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

export const SayStep = z.object({
  kind: z.literal("say"),
  id: stepId,
  text: spoken,
  emotion: z.enum(EMOTIONS).optional(),
  gesture: z.enum(GESTURES).optional(),
  look: z.enum(LOOK_TARGETS).optional(),
  chalk: chalkList.optional(),
});
export const WriteStep = z.object({
  kind: z.literal("write"),
  id: stepId,
  text: spoken.optional(),
  chalk: chalkList.min(1, "a write step needs at least one chalk command"),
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
});
export const PauseStep = z.object({ kind: z.literal("pause"), ms: z.number().int().min(0).max(10_000) });

export const Step = z.discriminatedUnion("kind", [SayStep, WriteStep, AskStep, PauseStep]);
export const Steps = z.array(Step).min(1).max(80);
export const LessonScript = z.object({
  id: z.string().trim().min(1).max(64),
  skillId: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(120),
  tutorId: z.enum(TRIPO_IDS).optional(),
  steps: Steps,
});

export type SayStep = z.infer<typeof SayStep>;
export type WriteStep = z.infer<typeof WriteStep>;
export type AskStep = z.infer<typeof AskStep>;
export type PauseStep = z.infer<typeof PauseStep>;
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
    | "no-ask";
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
      ];
    case "pause":
      return [];
  }
}

const normChoice = (s: string) => s.trim().toLowerCase().replace(/[’`ʻʼ‘]/g, "'").replace(/\s+/g, " ");

/** Resolve the answer mode the runner should use. */
export function answerModeOf(step: AskStep): AnswerMode {
  return step.answerMode ?? (step.expect.choices?.length ? "choice" : "type");
}

/**
 * Content rules for a script (on top of the zod shape):
 * - every spoken line ≤ 2 sentences (error) and TTS-friendly, no digits or math symbols (warn);
 * - every ask has ≥ 1 hint, non-empty right/wrong (zod), choices when shown as choices, the answer among them;
 * - every chalk command is valid against the board command schema; draw commands stay on the 1000×625 board (warn);
 *   highlight/strike/erase/arrow targets were drawn earlier (error);
 * - at most one self-correction (`strike`) per lesson (warn); at least one ask (warn); unique step ids (error).
 */
export function validateLessonScript(script: LessonScript): { ok: boolean; issues: ScriptIssue[] } {
  const issues: ScriptIssue[] = [];
  const add = (level: ScriptIssue["level"], index: number, step: Step | undefined, rule: ScriptIssue["rule"], message: string) =>
    issues.push({ level, index, stepId: step && "id" in step ? step.id : undefined, rule, message });

  const seen = new Set<string>();
  const drawn = new Set<string>();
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
    }
    if (step.kind === "ask") {
      asks++;
      if (step.hints.length < 1) add("error", i, step, "ask-hints", "an ask needs at least one hint");
      if (new Set(step.hints.map(normChoice)).size !== step.hints.length) add("warn", i, step, "ask-hints", "two hints are the same");
      const choices = step.expect.choices ?? [];
      if (answerModeOf(step) === "choice" || step.expect.kind === "choice") {
        if (choices.length < 2) add("error", i, step, "ask-choices", "a choice question needs at least 2 choices");
        else if (!choices.some((c) => normChoice(c) === normChoice(step.expect.answer)))
          add("error", i, step, "ask-choices", `the answer "${step.expect.answer}" is not one of the choices`);
      }
      if (new Set(choices.map(normChoice)).size !== choices.length) add("error", i, step, "ask-choices", "two choices are the same");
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
      if (c.op === "erase" && c.target !== "all" && c.target !== "note") targets.push(c.target);
      if (c.op === "arrow") for (const end of [c.from, c.to]) if (typeof end === "string") targets.push(end);
      for (const t of targets) if (!drawn.has(t)) add("error", i, step, "chalk-target", `chalk[${k}] (${c.op}) targets "${t}", which is not on the board yet`);
      if (c.op === "strike") strikes++;
      if (c.op === "erase") {
        if (c.target === "all") drawn.clear();
        else drawn.delete(c.target);
      }
      if (isDraw(c)) {
        if (c.op !== "strike") drawn.add(c.id);
        if (c.op !== "divider" && c.op !== "strike" && !(c.op === "arrow" && (typeof c.from === "string" || typeof c.to === "string"))) {
          const b = bbox(c);
          if (b.x < 0 || b.y < 0 || b.x + b.w > BOARD_W || b.y + b.h > BOARD_H)
            add("warn", i, step, "chalk-bounds", `chalk[${k}] (${c.op} "${c.id}") leaves the ${BOARD_W}×${BOARD_H} board`);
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
}

/** Used when a converted `ask` has no following praise / no wrong line in the source. */
export const DEFAULT_RIGHT = "To'g'ri, barakalla!";
export const DEFAULT_WRONG = "Hechqisi yo'q, yana bir urinib ko'ramiz.";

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

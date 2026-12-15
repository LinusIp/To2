// POST /api/tutor → Server-Sent Events, one `segment` event per validated LessonSegment.
//   mode "lesson":    demo lesson (instant, pre-cached audio) or LLM-generated lesson (cached in KV)
//   mode "interrupt": answer a learner question on the orange "note" layer, ending with a check
// Every LLM segment is zod-validated; invalid output → retry once with the error → canned fallback.
//
// format "steps" (design v4, docs/interfaces-v4.md §5): the same stream, but `step` events carrying lesson-script
// Steps (src/lib/lesson/script.ts) for the lesson runner (src/lib/lesson/runner.ts):
//   lesson    → demo-first: a bundled lesson SCRIPT (src/data/lessons: the 4 demos + the grade-5 path lessons; meta
//               source "demo") unless `fresh`; then the cached generated steps, or the LLM writing Step[]
//               (stepsLessonMessages), each object zod-validated with parseSteps, made safe, fitted to script v4.1
//               (3 choices, named distractors — else a typed ask), laid out; retry once; canned fallback.
//   interrupt → the same answer sources as segments (pinned, mock, cache, LLM); each laid-out answer segment goes out
//               as a `say` step (the runner asks "Tushunarli bo'ldimi?" itself, so the check is not sent).
// Safety (both formats): unsafe / personal / off-topic questions get a fixed redirect line before any LLM call, and
// every LLM line is sanitised (no links, no personal data, no markdown) before it is sent — and so before TTS.
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { getAI } from "@/lib/ai";
import { LessonSegment, parseSegments, type LessonSegment as Seg } from "@/lib/ai/schema";
import { continuationMessages, segmentFromLLM } from "@/lib/ai/llmSegments";
import { INTERRUPT_LIMIT_PER_HOUR, LLM_FAILED_LINE, RATE_LIMIT_LINE, answerDisplay, type AnswerDisplay } from "@/lib/ai/answers";
import { interruptKey, interruptKeys } from "@/lib/ai/interruptKey";
import { logAnswer } from "@/lib/server/answerLog";
import { createObjectSplitter } from "@/lib/ai/streamJson";
import { interruptMessages, lessonMessages } from "@/lib/ai/prompts/tutor.uz";
import { demoLessonFor, mockInterrupt } from "@/lib/ai/mock/lessons";
import { cannedLesson } from "@/lib/ai/canned";
import { TOPIC_EXAMPLE_SEGMENTS } from "@/lib/ai/prompts/examples";
import { getSkill } from "@/data/skills";
import { scriptFor } from "@/data/lessons";
import { Step, parseSteps, type Step as ScriptStep } from "@/lib/lesson/script";
import { newStepState, segmentToAnswerStep, segmentsToSteps, stepContinuationMessages, stepFromLLM, stepsFromText } from "@/lib/ai/llmSteps";
import { stepsLessonMessages } from "@/lib/ai/prompts/tutor.uz";
import { stepWithTutor } from "@/lib/lesson/tutorName";
import { classifyQuestion, redirectLine, sanitizeSpoken } from "@/lib/ai/safety";
import { lessonCharacter } from "@/config/courses/english/speaking/persona";
import { CANONICAL, matchPinned, normalizeQuestion, pinnedAnswer } from "@/lib/ai/pinned";
import { storeGetJson, storeGetText, storePut } from "@/lib/server/store";
import { emptyBoard, fitToBoard, freeArea, noteLayouter } from "@/lib/board/model";
import { mainLayouter } from "@/lib/board/layout";
import { bad, clientKey, rateLimit, userIdFor } from "@/lib/server/session";
import { getMastery, recentMistakes, startLessonRow } from "@/lib/server/repo";
import type { Msg } from "@/lib/ai/types";

const Body = z.object({
  mode: z.enum(["lesson", "interrupt"]),
  /** "steps" = lesson-script Steps for the v4 lesson runner; "segments" (default) = the v1 segment player */
  format: z.enum(["segments", "steps"]).default("segments"),
  skillId: z.string().max(128),
  characterId: z.string().max(32).default("blokbek"),
  grade: z.coerce.number().int().min(5).max(9).default(6),
  question: z.string().max(500).optional(),
  simpler: z.boolean().optional(),
  fresh: z.boolean().optional(),
  segment: z.string().max(600).optional(),
  board: z.array(z.object({ id: z.string(), op: z.string(), text: z.string().optional(), x: z.number(), y: z.number() })).max(80).optional(),
  history: z.array(z.object({ role: z.string(), text: z.string().max(600) })).max(12).optional(),
  /** interrupt: the lesson step the learner is on (0-based) and how many steps there are */
  step: z.coerce.number().int().min(0).max(99).optional(),
  steps: z.coerce.number().int().min(0).max(99).optional(),
  /**
   * Retry after a stream that closed without `done`: the client already has `prior` (in order).
   * Deterministic sources (demo, cache, pinned, mock, canned) are re-sent minus what the client has;
   * an LLM lesson/answer is continued from `prior` (it can't be regenerated identically).
   */
  resume: z
    .object({
      source: z.string().max(16),
      // v4 lesson scripts can be longer than 30 steps (Steps allows 80)
      prior: z.array(z.unknown()).max(80),
    })
    .optional(),
});

/** On phones the lesson toolbar (replay / speed / sound) sits over the board's top-right corner. */
const PHONE_TOOLBAR = { x: 470, y: 0, w: 530, h: 112 };
/** On phones the back button sits over the board's top-left corner. */
const PHONE_BACK = { x: 0, y: 0, w: 92, h: 76 };
/** a main-board answer's first row (below that band) */
const ANSWER_TOP = 122;

/**
 * A live answer must reach the learner before the runner gives up (src/lib/lesson/tutorClient.ts: no step within 34 s).
 * Past INTERRUPT_BUDGET_MS the LLM stream is cut and whatever arrived is played (or the "couldn't answer" line); the
 * one retry only runs if there is time for it (a fresh call takes ~6–10 s).
 */
const INTERRUPT_BUDGET_MS = 28_000;
const INTERRUPT_RETRY_BEFORE_MS = 17_000;
/** 1–2 short steps fit easily (a 2-step answer is ~250–400 tokens); fewer tokens = the model is told to stop sooner */
const INTERRUPT_MAX_TOKENS = 600;
const INTERRUPT_TTL_SEC = 60 * 60 * 24 * 7;

/**
 * An answer that may be shared by every step of a lesson: it points at nothing on the lesson board (no highlight, no
 * erase). Where it is written does not matter any more: the v4 runner places it in the board's free space itself
 * (lib/board/answerPlace.ts), the v2 player writes it on the slate or a wiped board.
 */
function shareableAnswer(_display: AnswerDisplay, segs: Seg[]): boolean {
  return segs.every((s) => s.board.every((c) => c.op !== "highlight" && c.op !== "erase"));
}

/**
 * An answer in the v4 lesson is written at the board's normal size: the small "s" left from the old corner slate is
 * dropped from every text command (write AND latex — live check 7 Dec: the LLM's latex lines kept "s" and came out
 * small on the main board).
 */
const fullSize = (s: Seg): Seg => ({
  ...s,
  board: s.board.map((c) => ("size" in c && c.size === "s" ? (({ size: _s, ...rest }) => rest)(c) : c) as typeof c),
});

const CHECK: Seg = { id: "chk", type: "check", layer: "note", emotion: "encouraging", say: "Tushunarli bo'ldimi? Davom etamizmi?", board: [] };

function sse() {
  const ts = new TransformStream<Uint8Array, Uint8Array>();
  const w = ts.writable.getWriter();
  const enc = new TextEncoder();
  const send = (event: string, data: unknown) => w.write(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
  const res = new Response(ts.readable, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
  return { res, send, close: () => w.close().catch(() => {}) };
}

/**
 * Stream an LLM reply, emitting each segment as soon as its JSON object is complete. An object that
 * fails validation is dropped (logged) and the stream continues — it never stalls the lesson.
 * `prior` = segments the learner already has (continuation after a broken stream): ids stay unique.
 */
async function streamLLM(
  messages: Msg[],
  emit: (s: Seg) => Promise<void>,
  opts: { note: boolean; maxTokens: number; prior?: Seg[]; stop?: () => boolean },
): Promise<{ count: number; raw: string; error?: string }> {
  const { llm } = getAI();
  const split = createObjectSplitter();
  let raw = "";
  let count = 0;
  let lastErr: string | undefined;
  const st = { count: opts.prior?.length ?? 0, seen: new Set((opts.prior ?? []).map((s) => s.id)), note: opts.note };
  for await (const delta of llm.stream(messages, { maxTokens: opts.maxTokens })) {
    // out of time: stop reading (ends the upstream request); what was emitted stays
    if (opts.stop?.()) return { count, raw, error: lastErr ?? "time budget" };
    raw += delta;
    for (const obj of split(delta)) {
      const r = segmentFromLLM(obj, st, fitToBoard);
      if (!r.ok) {
        lastErr = r.error;
        console.warn("[tutor] dropped an invalid segment:", r.error);
        continue;
      }
      count++;
      await emit({ ...r.seg, say: sanitizeSpoken(r.seg.say).text });
    }
  }
  return { count, raw, error: lastErr };
}

/** Stream an LLM lesson in the script format: each complete object → a valid, safe step (bad ones are dropped). */
async function streamStepsLLM(messages: Msg[], emit: (s: ScriptStep) => Promise<void>, opts: { maxTokens: number; prior?: ScriptStep[] }) {
  const { llm } = getAI();
  const split = createObjectSplitter();
  const st = newStepState(opts.prior);
  let raw = "";
  let count = 0;
  let lastErr: string | undefined;
  for await (const delta of llm.stream(messages, { maxTokens: opts.maxTokens })) {
    raw += delta;
    for (const obj of split(delta)) {
      const r = stepFromLLM(obj, st);
      if (!r.ok) {
        lastErr = r.error;
        console.warn("[tutor] dropped an invalid step:", r.error);
        continue;
      }
      count++;
      await emit(r.step);
    }
  }
  return { count, raw, error: lastErr };
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("So'rov noto'g'ri");
  const b = parsed.data;
  const skill = getSkill(b.skillId);
  if (!skill) return bad("Mavzu topilmadi", 404);
  // the learner's tutor, or a subject's fixed teacher (English: the speaking tutor) with his own persona
  const ch = lessonCharacter(b.characterId);
  const userId = await userIdFor(req);
  const env = getEnv();
  const ai = getAI(env);
  const { res, send: sendRaw, close } = sse();
  // Every main-layer lesson segment goes through the auto-layout, so nothing is written on top of
  // what's already on the board (LLM coordinates are only a hint). Covers LLM, KV cache and demo
  // lessons; note-layer (interrupt) segments pass through and keep using noteLayouter.
  // lessons keep the phone's toolbar band (top-right) and back button (top-left) free, so the
  // first heading and lines are never hidden under them
  // board repair (src/lib/board/repair.ts): in a coordinates lesson a written point "A(2; 3)" brings a real plane
  const repair = { coordinates: /koordinat/i.test(`${skill.section} ${skill.title_uz}`) };
  const layMain = mainLayouter({ reserve: [PHONE_TOOLBAR, PHONE_BACK], repair });
  // Retry after a broken stream: the client already has the first `skip` segments. They still go
  // through the layouter (so the board state matches what the client shows) but aren't re-sent.
  const prior = (b.resume?.prior ?? []).map((p) => LessonSegment.safeParse(p)).flatMap((r) => (r.success ? [r.data] : []));
  // format "steps": the client has Steps, not segments (an LLM step lesson resumes in lessonSteps; an LLM interrupt
  // answer in steps is simply asked again)
  const skip = b.format === "steps" ? (b.resume?.prior ?? []).filter((p) => Step.safeParse(p).success).length : prior.length;
  const llmResume = b.resume?.source === "llm" && skip > 0 && b.format !== "steps";
  let segIndex = 0;
  // the lesson opens by writing its topic in chalk, top-left ("Mavzu: …"); it goes through the
  // layouter with the first segment, so nothing else is written on top of it
  // short, so it stays clear of the phone's toolbar over the board's top-right: "EKUK — eng kichik…"
  // → "EKUK"; a short title as is; else the section ("Maxrajlari har xil…" → "Kasrlar")
  // it sits between the phone's back button and toolbar (~360 px): ≤ 18 characters after "Mavzu: "
  const fit = (x: string) => (x.length <= 18 ? x : x.slice(0, 17).trimEnd() + "…");
  const topicRaw = skill.title_uz.includes(" — ") ? skill.title_uz.split(" — ")[0] : skill.title_uz.length <= 18 ? skill.title_uz : skill.section;
  const topic = fit(topicRaw);
  const withTitle = (s: Seg): Seg =>
    s.board.some((c) => "id" in c && c.id === "_title")
      ? s
      : { ...s, board: [{ op: "write", id: "_title", x: PHONE_BACK.x + PHONE_BACK.w + 10, y: 12, size: "s", color: "ink", text: `Mavzu: ${topic}` }, ...s.board] };
  const steps = b.format === "steps";
  // every step that goes out names the learner's tutor: {tutor} → ch.name (bundled, cached, LLM, canned, answers)
  const tutorStep = (st: ScriptStep): ScriptStep => stepWithTutor(st, ch.name);
  // v4 stage: no phone toolbar over the board, and scripts write their own heading
  const layStep = mainLayouter({ repair });
  const send = (ev: string, data: unknown) => {
    if (ev === "step") {
      // generated lesson steps: chalk through the auto-layout (main layer), validated once more on the way out
      const st = data as ScriptStep;
      const laid: ScriptStep =
        st.kind === "say" && st.chalk?.length
          ? { ...st, chalk: layStep({ board: st.chalk }).board }
          : st.kind === "write"
            ? { ...st, chalk: layStep({ board: st.chalk }).board }
            : st;
      const ok = Step.safeParse(laid);
      if (!ok.success || segIndex++ < skip) return Promise.resolve();
      return sendRaw("step", tutorStep(ok.data));
    }
    if (ev !== "segment") return sendRaw(ev, data);
    if (steps) {
      // interrupt answers in the script format: the laid-out answer segment → a say step (the check is the runner's)
      const step = segmentToAnswerStep(data as Seg);
      if (segIndex++ < skip || !step) return Promise.resolve();
      return sendRaw("step", tutorStep(step));
    }
    const first = segIndex === 0;
    const out = b.mode === "lesson" ? layMain(first ? withTitle(data as Seg) : (data as Seg)) : data;
    if (segIndex++ < skip) return Promise.resolve();
    return sendRaw(ev, out);
  };

  /** format "steps", mode "lesson": demo script → cached steps → canned (mock / rate limit) → LLM (retry once) → canned */
  const lessonSteps = async () => {
    // demo-first: a bundled lesson script (the 4 demos + the grade-5 path lessons) always wins, unless `fresh`
    const script = scriptFor(skill.id);
    const cacheKey = `lesson-steps:v1:${skill.id}:${ch.id}`;
    const priorSteps = (b.resume?.prior ?? []).flatMap((p) => {
      const r = Step.safeParse(p);
      return r.success ? [r.data] : [];
    });
    const sendAll = async (list: ScriptStep[]) => {
      for (const s of list) await send("step", s);
    };
    const canned = () => segmentsToSteps(cannedLesson(skill), skill.id);
    if (b.resume?.source === "llm" && priorSteps.length) {
      // continue the SAME generated lesson; the client already has `priorSteps` (they only rebuild the layout state)
      await send("meta", { source: "llm", format: "steps", resumedAt: priorSteps.length });
      for (const s of priorSteps) if (s.kind === "say" || s.kind === "write") layStep({ board: s.chalk ?? [] });
      segIndex = skip; // only the new steps are sent (none of them is skipped)
      const mastery = userId ? ((await getMastery(userId))[skill.id] ?? 0.3) : 0.3;
      const msgs = stepContinuationMessages(stepsLessonMessages({ ch, skill, grade: b.grade, mastery, mistakes: [] }), priorSteps);
      await streamStepsLLM(msgs, (s) => send("step", s), { maxTokens: 4000, prior: priorSteps }).catch((e) =>
        console.warn("[tutor] steps continuation failed", (e as Error).message),
      );
      return;
    }
    if (script && !b.fresh) {
      await send("meta", { source: "demo", format: "steps", scriptId: script.id, title: script.title, tutorId: script.tutorId ?? null });
      // hand-laid-out by the content team: sent as is (no auto-layout)
      for (const s of script.steps) if (segIndex++ >= skip) await sendRaw("step", tutorStep(s));
      return;
    }
    const cached = !b.fresh ? await storeGetJson<unknown[]>(cacheKey) : null;
    const cachedOk = cached?.length ? parseSteps(cached) : null;
    if (cachedOk?.ok) {
      await send("meta", { source: "cache", format: "steps", scriptId: `gen-${skill.id}` });
      // through the layout like a fresh LLM lesson, so lessons cached before a board repair (e.g. the 7 Dec
      // coordinates lesson with its Y axis drawn as a number line) are repaired too; laid-out steps come out the same
      for (const s of cachedOk.value) await send("step", s);
      return;
    }
    if (ai.mock || !(await rateLimit(`llm:${clientKey(req, userId)}`, 20))) {
      await send("meta", { source: "canned", format: "steps", scriptId: `gen-${skill.id}`, reason: ai.mock ? "mock" : "rate-limited" });
      await sendAll(canned());
      return;
    }
    const mastery = userId ? ((await getMastery(userId))[skill.id] ?? 0.3) : 0.3;
    const mistakes = userId ? await recentMistakes(userId, skill.id).catch(() => []) : [];
    const msgs = stepsLessonMessages({ ch, skill, grade: b.grade, mastery, mistakes });
    const got: ScriptStep[] = [];
    await send("meta", { source: "llm", format: "steps", scriptId: `gen-${skill.id}` });
    const emit = async (s: ScriptStep) => {
      got.push(s);
      await send("step", s);
    };
    const r = await streamStepsLLM(msgs, emit, { maxTokens: 4000 }).catch((e) => ({ count: 0, raw: "", error: (e as Error).message }));
    if (!got.length) {
      // retry once with the validation error appended
      const retry = [
        ...msgs,
        { role: "assistant" as const, content: r.raw.slice(0, 2000) },
        { role: "user" as const, content: `Xato: ${r.error ?? "JSON emas"}. Faqat to'g'ri JSON massiv (qadamlar) qaytar.` },
      ];
      const text = await ai.llm.complete(retry, { maxTokens: 4000 }).catch(() => "");
      for (const s of stepsFromText(text).steps) await emit(s);
    }
    if (!got.some((s) => s.kind === "say" || s.kind === "ask")) {
      console.warn("[tutor] LLM steps failed, canned fallback", r.error);
      await send("meta", { source: "canned", format: "steps", scriptId: `gen-${skill.id}`, reason: "llm-failed" });
      await sendAll(canned());
      return;
    }
    if (got.some((s) => s.kind === "ask")) await storePut(cacheKey, JSON.stringify(got), { ttlSec: 60 * 60 * 24 * 7 });
  };

  const t0 = Date.now();
  /** what answered this question (logged to D1 answer_log, shown in /dev/answers and the console) */
  const ans = { source: "", reason: "", question: "", key: "", display: "note" as AnswerDisplay, segments: 0 };
  /** cache writes and the answer log: run after `done`, so they never delay the learner (the stream stays open for them) */
  const later: (() => Promise<unknown>)[] = [];
  const run = async () => {
    try {
      if (b.mode === "lesson" && steps) {
        if (userId) await startLessonRow(userId, skill.id).catch(() => {});
        await lessonSteps();
        return;
      }
      if (b.mode === "lesson") {
        if (userId) await startLessonRow(userId, skill.id).catch(() => {});
        const demo = demoLessonFor(skill.id);
        const cacheKey = `lesson:v1:${skill.id}:${ch.id}`;
        if (llmResume) {
          // continue the SAME generated lesson from where the learner's stream broke
          await send("meta", { source: "llm", resumedAt: skip });
          for (const s of prior) await send("segment", s); // layout state only (skipped)
          const mastery = userId ? ((await getMastery(userId))[skill.id] ?? 0.3) : 0.3;
          const msgs = continuationMessages(lessonMessages({ ch, skill, grade: b.grade, mastery, mistakes: [] }), prior);
          const got: Seg[] = [...prior];
          await streamLLM(msgs, async (s) => {
            got.push(s);
            await send("segment", s);
          }, { note: false, maxTokens: 3500, prior }).catch((e) => console.warn("[tutor] continuation failed", (e as Error).message));
          if (got.length > skip && got.some((s) => s.type === "ask")) await storePut(cacheKey, JSON.stringify(got), { ttlSec: 60 * 60 * 24 * 7 });
          return;
        }
        if (demo && !b.fresh && demo.skillId === skill.id) {
          await send("meta", { source: "demo" });
          for (const s of demo.segments) await send("segment", s);
          return;
        }
        const cached = !b.fresh ? await storeGetJson<Seg[]>(cacheKey) : null;
        if (cached?.length) {
          await send("meta", { source: "cache" });
          for (const s of cached) await send("segment", s);
          return;
        }
        if (ai.mock || !(await rateLimit(`llm:${clientKey(req, userId)}`, 20))) {
          // offline "Istalgan mavzu": only the Fotosintez example exists; any other topic → honest notice
          const mockTopic = ai.mock && skill.subject === "any" && /fotosintez/i.test(skill.title_uz) ? TOPIC_EXAMPLE_SEGMENTS : null;
          // rate-limited (not mock): never another skill's demo lesson in disguise — only this skill's own
          // demo, else the generated (maths) / honest notice (other subjects) lesson, reported in meta
          const ownDemo = demo && (ai.mock || demo.skillId === skill.id) ? demo : null;
          const segs = ownDemo?.segments ?? mockTopic ?? cannedLesson(skill);
          const reason = ai.mock ? "mock" : "rate-limited";
          if (!ai.mock) console.warn("[tutor] lesson rate-limited → fallback", skill.id);
          await send("meta", { source: ownDemo ? "demo" : mockTopic ? "mock" : "canned", reason });
          for (const s of segs) await send("segment", s);
          return;
        }
        const mastery = userId ? ((await getMastery(userId))[skill.id] ?? 0.3) : 0.3;
        const mistakes = userId ? await recentMistakes(userId, skill.id).catch(() => []) : [];
        const msgs = lessonMessages({ ch, skill, grade: b.grade, mastery, mistakes });
        const got: Seg[] = [];
        await send("meta", { source: "llm" });
        const emit = async (s: Seg) => {
          got.push(s);
          await send("segment", s);
        };
        let r = await streamLLM(msgs, emit, { note: false, maxTokens: 3500 }).catch((e) => ({ count: 0, raw: "", error: (e as Error).message }));
        if (got.length === 0) {
          // retry once with the validation error appended
          const retry = [...msgs, { role: "assistant" as const, content: r.raw.slice(0, 2000) }, { role: "user" as const, content: `Xato: ${r.error ?? "JSON emas"}. Faqat to'g'ri JSON massiv qaytar.` }];
          const text = await ai.llm.complete(retry, { maxTokens: 3500 }).catch(() => "");
          const p = parseSegments(text);
          if (p.ok) for (const s of p.segments) await emit(s);
          r = { count: got.length, raw: text };
        }
        if (got.length === 0) {
          console.warn("[tutor] LLM lesson failed, canned fallback", r.error);
          await send("meta", { source: "canned" });
          for (const s of demo?.segments ?? cannedLesson(skill)) await send("segment", s);
          return;
        }
        if (got.filter((s) => s.type === "ask").length >= 1) await storePut(cacheKey, JSON.stringify(got), { ttlSec: 60 * 60 * 24 * 7 });
        return;
      }

      // ── interrupt ── (every answer reports its source; nothing canned is ever served silently)
      ans.question = normalizeQuestion(b.question ?? "");
      const question = (b.question ?? "").trim();
      const step = b.step ?? 0;
      if (!question) {
        await send("segment", CHECK);
        return;
      }
      const keys = await interruptKeys({ skillId: skill.id, characterId: ch.id, simpler: !!b.simpler, step, question });
      ans.key = keys.step ?? keys.exact;
      /** send the answer's meta (once) + its segments, laid out for the chosen display */
      let metaSent = false;
      let lay: ((s: Seg) => Seg) | null = null;
      const emitAnswer = async (s: Seg, display?: AnswerDisplay) => {
        if (!metaSent) {
          ans.display = display ?? answerDisplay(s, ans.source === "pinned");
          // a main-board answer is written on a wiped (empty) board, below the phone toolbar band
          const main = mainLayouter({ top: ANSWER_TOP, reserve: [PHONE_TOOLBAR], repair });
          const note = noteLayouter();
          // v4 lesson (steps): EVERY answer is laid out full-size like main-board writing — the runner then finds it a
          // free spot on the lesson's board, or wipes the board for it (board monitor 7 Dec 2026, owner's Bug 2: the
          // corner slate was too small and dropped every drawing). v2 player: the slate for a short note, as before.
          lay =
            ans.display === "main" || steps
              ? (x: Seg) => main({ ...(steps ? fullSize(x) : x), layer: "main" })
              : (x: Seg) => note({ ...x, layer: "note" });
          await send("meta", { source: ans.source, display: ans.display, norm: ans.question, key: ans.key, step, ...(skip ? { resumedAt: skip } : {}) });
          metaSent = true;
        }
        const out = lay!(s);
        ans.segments++;
        await send("segment", out);
        return out;
      };
      // always `return await say(…)`: without the await, the `finally` below sends `done` first and the client drops the line
      const say = async (source: string, line: string, reason: string) => {
        ans.source = source;
        ans.reason = reason;
        await emitAnswer({ id: "sys1", type: "explain", layer: "note", emotion: "encouraging", say: line, board: [] }, "note");
        await emitAnswer(CHECK, "note");
      };
      // Kid safety first: unsafe / personal-data / off-topic questions get a fixed friendly line, no LLM call.
      const cls = classifyQuestion(question);
      const line = redirectLine(cls);
      // log nothing identifying: personal data / self-harm questions are not stored in the answer log
      if (cls === "personal" || cls === "selfharm") ans.question = `(${cls}: not logged)`;
      if (line) return await say("safety", line, cls);
      // Demo questions (and close variants, full phrase) → the pinned, reviewed answer for this tutor.
      // It stays on the side slate: it circles the lesson's own fraction bars, which a wipe would remove.
      const pin = b.simpler ? null : matchPinned(skill.id, question);
      if (pin) {
        ans.source = "pinned";
        ans.reason = pin;
        const sent: Seg[] = [];
        for (const s of pinnedAnswer(pin, ch.id)) sent.push(await emitAnswer(s, "note"));
        const key = await interruptKey({ skillId: skill.id, characterId: ch.id, simpler: false, step: 0, question: CANONICAL[pin] });
        const json = JSON.stringify({ display: "note", segs: sent });
        later.push(async () => {
          if ((await storeGetText(key)) !== json) await storePut(key, json); // no TTL: pinned
        });
        return;
      }
      if (ai.mock) {
        ans.source = "mock";
        ans.reason = "MOCK_AI (offline dev)";
        for (const s of mockInterrupt(question, skill.id)) await emitAnswer(s);
        return;
      }
      // The same question (or a variant of it: src/lib/ai/questionKey.ts) at this step, or a self-contained one anywhere
      // in the lesson → the cached answer. All three keys are read at once; an older (v4) hit is copied to the v5 keys.
      type Cached = { display: AnswerDisplay; segs: Seg[] };
      const get = (k: string | null) => (k ? storeGetJson<Cached>(k).catch(() => null) : Promise.resolve(null));
      const [byExact, byStep, bySkill] = await Promise.all([get(keys.exact), get(keys.step), get(keys.skill)]);
      const shared = bySkill?.segs?.length && shareableAnswer(bySkill.display, bySkill.segs) ? bySkill : null;
      const cachedInt = [byStep, byExact, shared].find((c) => c?.segs?.length) ?? null;
      if (cachedInt) {
        ans.source = "interrupt-cache";
        ans.reason = cachedInt === byStep ? "step" : cachedInt === byExact ? "exact" : "lesson";
        for (const s of cachedInt.segs) await emitAnswer(s, cachedInt.display);
        const json = JSON.stringify(cachedInt);
        later.push(async () => {
          if (!byStep?.segs?.length && keys.step) await storePut(keys.step, json, { ttlSec: INTERRUPT_TTL_SEC });
          if (!bySkill?.segs?.length && keys.skill && shareableAnswer(cachedInt.display, cachedInt.segs)) await storePut(keys.skill, json, { ttlSec: INTERRUPT_TTL_SEC });
        });
        return;
      }
      if (!(await rateLimit(`llm-int:${clientKey(req, userId)}`, INTERRUPT_LIMIT_PER_HOUR, 3600)))
        return await say("rate-limited", RATE_LIMIT_LINE, `over ${INTERRUPT_LIMIT_PER_HOUR}/h`);
      ans.source = "llm";
      const sent: Seg[] = [];
      const boardDesc = b.board ?? [];
      const free = freeArea({ ...emptyBoard(), els: [] });
      const msgs = interruptMessages({
        ch,
        skill,
        grade: b.grade,
        question,
        segment: b.segment ?? "",
        step: step + 1,
        steps: b.steps ?? 0,
        board: boardDesc,
        history: b.history ?? [],
        simpler: !!b.simpler,
        free: boardDesc.some((e) => e.x > 560) ? { x: 600, y: 520 } : free,
      });
      let sawCheck = false;
      const outOfTime = () => Date.now() - t0 > INTERRUPT_BUDGET_MS;
      const emit = async (s: Seg) => {
        if (sawCheck || outOfTime()) return;
        if (s.type === "check") sawCheck = true;
        sent.push(await emitAnswer(s));
      };
      if (llmResume) {
        // continue the same answer from what the learner already has (same display as before)
        const display: AnswerDisplay = prior[0]?.layer === "main" ? "main" : "note";
        for (const s of prior) await emitAnswer(s, display); // skipped by send(), keeps layout state
        sawCheck = prior.some((s) => s.type === "check");
        if (!sawCheck) await streamLLM(continuationMessages(msgs, prior), emit, { note: false, maxTokens: INTERRUPT_MAX_TOKENS, prior, stop: outOfTime }).catch((e) => console.warn("[tutor] continuation failed", (e as Error).message));
        if (!sawCheck) await emitAnswer(CHECK);
        return;
      }
      // a stream that stalls (no delta at all) is also cut at the budget: the watchdog wins the race, emit drops the rest
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      const expired = new Promise<{ count: number; raw: string; error?: string }>((res) => {
        watchdog = setTimeout(() => res({ count: sent.length, raw: "", error: "time budget (stalled)" }), Math.max(0, INTERRUPT_BUDGET_MS - (Date.now() - t0)));
      });
      let r = await Promise.race([
        streamLLM(msgs, emit, { note: false, maxTokens: INTERRUPT_MAX_TOKENS, stop: outOfTime }).catch((e) => ({ count: 0, raw: "", error: (e as Error).message })),
        expired,
      ]);
      clearTimeout(watchdog);
      if (!sent.length && Date.now() - t0 < INTERRUPT_RETRY_BEFORE_MS) {
        // one retry with the error appended (like lessons), then say so — never a canned explanation
        const retry = [...msgs, { role: "assistant" as const, content: r.raw.slice(0, 1500) }, { role: "user" as const, content: `Xato: ${r.error ?? "JSON emas"}. Faqat to'g'ri JSON massiv qaytar.` }];
        const text = await ai.llm.complete(retry, { maxTokens: INTERRUPT_MAX_TOKENS }).catch((e) => {
          r = { ...r, error: (e as Error).message };
          return "";
        });
        const p = parseSegments(text);
        if (p.ok) for (const s of p.segments) await emit(s);
      }
      if (!sent.length) return await say("llm-failed", LLM_FAILED_LINE, r.error ?? "no valid segment");
      if (!sawCheck) sent.push(await emitAnswer(CHECK));
      if (sent.length >= 2) {
        const json = JSON.stringify({ display: ans.display, segs: sent });
        const display = ans.display;
        later.push(async () => {
          if (keys.step) await storePut(keys.step, json, { ttlSec: INTERRUPT_TTL_SEC });
          else await storePut(keys.exact, json, { ttlSec: INTERRUPT_TTL_SEC });
          if (keys.skill && shareableAnswer(display, sent)) await storePut(keys.skill, json, { ttlSec: INTERRUPT_TTL_SEC });
        });
      }
    } catch (e) {
      console.error("[tutor]", (e as Error).message);
      await send("error", { message: "tutor_failed" }).catch(() => {});
    } finally {
      // ALWAYS end with done (the client treats a stream that closes without it as broken → retry). The client stops
      // reading at `done`, so the cache writes and the answer log after it cost the learner nothing.
      await sendRaw("done", { segments: segIndex }).catch(() => {});
      const ms = Date.now() - t0;
      for (const f of later) await f().catch((e) => console.warn("[tutor] cache write failed", (e as Error).message));
      if (b.mode === "interrupt") await logAnswer({ ...ans, userId, skillId: skill.id, tutor: ch.id, step: b.step ?? 0, ms }).catch(() => {});
      await close();
    }
  };

  // Keep the worker alive while streaming.
  void run();
  return res;
}

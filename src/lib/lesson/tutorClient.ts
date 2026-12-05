// Browser side of the v4 lesson runner's I/O: /api/tutor in the "steps" format.
//   fetchLessonScript(...)  → the lesson as a LessonScript (demo script, cached, LLM or canned — `source` says which)
//   interruptVia(...)       → RunnerIO.interrupt: a barge-in question → Step[] for the note layer
// Every step from the wire is validated again with parseSteps (the server already did; this guards the client).
import { Step, parseSteps, type LessonScript, type Step as ScriptStep } from "./script";
import { readTutorStream, TutorStreamError } from "./sse";
import type { InterruptRequest } from "./runner";

export interface TutorTarget {
  skillId: string;
  characterId: string;
  grade: number;
}

export interface FetchedLesson {
  script: LessonScript;
  /** "demo" | "cache" | "llm" | "canned" */
  source: string;
  /** false = the stream broke before `done` (the steps so far are still playable) */
  complete: boolean;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function postSteps(body: Record<string, unknown>, fetchImpl: FetchLike, signal?: AbortSignal, onStep?: (s: ScriptStep) => void) {
  const res = await fetchImpl("/api/tutor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, format: "steps" }),
    signal,
  });
  const steps: ScriptStep[] = [];
  let meta: Record<string, unknown> = {};
  try {
    const r = await readTutorStream(res, {
      onSegment: () => {},
      onMeta: (m) => void (meta = { ...meta, ...m }),
      onStep: (s) => {
        const ok = Step.safeParse(s);
        if (ok.success) {
          steps.push(ok.data);
          try {
            onStep?.(ok.data);
          } catch (e) {
            console.warn("[tutorClient] onStep failed", e);
          }
        } else console.warn("[tutorClient] dropped an invalid step", ok.error.issues[0]?.message);
      },
    });
    return { steps, meta, complete: r.done };
  } catch (e) {
    // the connection dropped mid-stream: what arrived is still playable, marked incomplete (retry with `resume`)
    if (steps.length && !(e instanceof TutorStreamError)) return { steps, meta, complete: false };
    throw e;
  }
}

export interface LessonResume {
  /** `source` of the fetch that broke (FetchedLesson.source): "llm" continues the SAME generated lesson */
  source: string;
  /** the steps that already arrived (FetchedLesson.script.steps of the broken fetch) */
  prior: ScriptStep[];
}

/**
 * The whole lesson for a skill, as a script the runner can play. Throws if nothing playable came back.
 * `resume` (after `complete: false`): the server sends only the steps after `prior` — deterministic sources (demo,
 * cache, canned) are re-sent minus what you have, an LLM lesson is continued from `prior` — and the returned script
 * is `prior` + the rest, so playback goes on at index `prior.length`.
 */
export async function fetchLessonScript(
  t: TutorTarget,
  opts: { fresh?: boolean; resume?: LessonResume; signal?: AbortSignal; fetchImpl?: FetchLike } = {},
): Promise<FetchedLesson> {
  const f = opts.fetchImpl ?? ((i, init) => fetch(i, init));
  const prior = opts.resume?.prior ?? [];
  const body = { mode: "lesson", ...t, fresh: opts.fresh, ...(opts.resume ? { resume: { source: opts.resume.source, prior } } : {}) };
  const got = await postSteps(body, f, opts.signal);
  const { meta, complete } = got;
  const steps = [...prior, ...got.steps];
  const parsed = parseSteps(steps);
  if (!parsed.ok) throw new Error(`lesson ${t.skillId}: no playable steps`);
  return {
    script: {
      id: typeof meta.scriptId === "string" ? meta.scriptId : `gen-${t.skillId}`,
      skillId: t.skillId,
      title: typeof meta.title === "string" ? meta.title : t.skillId,
      steps: parsed.value,
    },
    source: String(meta.source ?? opts.resume?.source ?? "unknown"),
    complete,
  };
}

/** What came back for one barge-in question (for the screen: report button, "answer was cut" retry). */
export interface InterruptAnswer {
  question: string;
  steps: ScriptStep[];
  /** false = the stream broke after part of the answer (the part still plays; offer a retry) */
  complete: boolean;
  /** the server's meta: `source` (pinned / mock / interrupt-cache / llm / safety / …), `key`, `display`… */
  meta: Record<string, unknown>;
}

/**
 * How long the client waits for an answer. The server always ends an interrupt within its own budget
 * (src/app/api/tutor/route.ts INTERRUPT_BUDGET_MS: the answer, or the "couldn't answer" line), so the first-step wait is
 * a little longer than that: a slow LLM answer that is still coming never shows the "Ustoz eshitmadi" error screen.
 * Once steps flow, only a stream that goes silent for IDLE_MS is cut (the part that arrived still plays).
 */
export const INTERRUPT_FIRST_STEP_MS = 34_000;
export const INTERRUPT_IDLE_MS = 20_000;

/**
 * RunnerIO.interrupt backed by /api/tutor { mode: "interrupt", format: "steps" }.
 * Steps STREAM: each validated step goes to `req.onStep` as it arrives (the runner plays the first while the rest is
 * still being written); the promise resolves with the whole answer.
 * `onAnswer` gets every answer with its `complete` flag and `meta` (a stream with NO answer throws instead → the
 * runner's AIErrorScreen state).
 */
export function interruptVia(
  t: TutorTarget,
  opts: { fetchImpl?: FetchLike; timeoutMs?: number; idleMs?: number; onAnswer?: (a: InterruptAnswer) => void } = {},
) {
  const f = opts.fetchImpl ?? ((i, init) => fetch(i, init));
  return async (req: InterruptRequest): Promise<ScriptStep[]> => {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const arm = (ms: number) => {
      if (!ctl) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => ctl.abort(), ms);
    };
    arm(opts.timeoutMs ?? INTERRUPT_FIRST_STEP_MS);
    const onStep = (s: ScriptStep) => {
      arm(opts.idleMs ?? INTERRUPT_IDLE_MS);
      req.onStep?.(s);
    };
    try {
      const { steps, complete, meta } = await postSteps(
        {
          mode: "interrupt",
          ...t,
          question: req.question,
          simpler: req.simpler,
          step: req.step,
          steps: req.steps,
          segment: req.segment.slice(0, 600),
          board: req.board.slice(0, 80),
          // the route's history roles: "user" = learner, anything else = tutor
          history: req.history.map((h) => ({ role: h.role === "learner" ? "user" : "tutor", text: h.text.slice(0, 600) })),
        },
        f,
        ctl?.signal,
        onStep,
      );
      // a stream that broke before any answer arrived is an error (the runner shows the AIErrorScreen), not silence
      if (!complete && !steps.length) throw new TutorStreamError("tutor stream ended without an answer");
      try {
        opts.onAnswer?.({ question: req.question, steps, complete, meta });
      } catch (e) {
        console.warn("[tutorClient] onAnswer failed", e);
      }
      return steps;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
}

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

async function postSteps(body: Record<string, unknown>, fetchImpl: FetchLike, signal?: AbortSignal) {
  const res = await fetchImpl("/api/tutor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, format: "steps" }),
    signal,
  });
  const steps: ScriptStep[] = [];
  let meta: Record<string, unknown> = {};
  const r = await readTutorStream(res, {
    onSegment: () => {},
    onMeta: (m) => void (meta = { ...meta, ...m }),
    onStep: (s) => {
      const ok = Step.safeParse(s);
      if (ok.success) steps.push(ok.data);
      else console.warn("[tutorClient] dropped an invalid step", ok.error.issues[0]?.message);
    },
  });
  return { steps, meta, complete: r.done };
}

/** The whole lesson for a skill, as a script the runner can play. Throws if nothing playable came back. */
export async function fetchLessonScript(t: TutorTarget, opts: { fresh?: boolean; signal?: AbortSignal; fetchImpl?: FetchLike } = {}): Promise<FetchedLesson> {
  const f = opts.fetchImpl ?? ((i, init) => fetch(i, init));
  const { steps, meta, complete } = await postSteps({ mode: "lesson", ...t, fresh: opts.fresh }, f, opts.signal);
  const parsed = parseSteps(steps);
  if (!parsed.ok) throw new Error(`lesson ${t.skillId}: no playable steps`);
  return {
    script: {
      id: typeof meta.scriptId === "string" ? meta.scriptId : `gen-${t.skillId}`,
      skillId: t.skillId,
      title: typeof meta.title === "string" ? meta.title : t.skillId,
      steps: parsed.value,
    },
    source: String(meta.source ?? "unknown"),
    complete,
  };
}

/** RunnerIO.interrupt backed by /api/tutor { mode: "interrupt", format: "steps" }. */
export function interruptVia(t: TutorTarget, opts: { fetchImpl?: FetchLike; timeoutMs?: number } = {}) {
  const f = opts.fetchImpl ?? ((i, init) => fetch(i, init));
  return async (req: InterruptRequest): Promise<ScriptStep[]> => {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), opts.timeoutMs ?? 20_000) : null;
    try {
      const { steps, complete } = await postSteps(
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
      );
      // a stream that broke before any answer arrived is an error (the runner shows the AIErrorScreen), not silence
      if (!complete && !steps.length) throw new TutorStreamError("tutor stream ended without an answer");
      return steps;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
}

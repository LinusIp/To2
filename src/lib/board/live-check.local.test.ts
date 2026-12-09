// TEMPORARY (orchestrator, 7 Dec 2026, owner-approved ~100 LLM credits, no TTS): the board-drawing release's new prompt
// rules against VoiceLab's real LLM, through the real /api/tutor handler in-process. Not committed.
//   LIVE_LLM=1 pnpm vitest run --maxWorkers=1 src/lib/board/live-check.local.test.ts
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";

const KEY = (() => {
  for (const f of ["../../../.dev.vars", "C:/Users/Progress service/Desktop/To2/.dev.vars"]) {
    try {
      const m = /^VOICELAB_API_KEY\s*=\s*"?([^"\r\n]+)"?/m.exec(fs.readFileSync(f, "utf8"));
      if (m) return m[1].trim();
    } catch {}
  }
  return "";
})();

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ MOCK_AI: "0", VOICELAB_API_KEY: KEY, VOICELAB_LLM_MODEL: "aisha-gemma-4", VOICELAB_LANG: "uz" }),
  isMock: () => false,
}));
const store = new Map<string, string>();
vi.mock("@/lib/server/store", () => ({
  storeGetText: async (k: string) => store.get(k) ?? null,
  storeGetJson: async (k: string) => (store.has(k) ? JSON.parse(store.get(k)!) : null),
  storePut: async (k: string, v: string) => (store.set(k, v), true),
}));
vi.mock("@/lib/server/answerLog", () => ({ logAnswer: async () => {} }));
vi.mock("@/lib/server/repo", () => ({ getMastery: async () => ({}), recentMistakes: async () => [], startLessonRow: async () => {} }));
vi.mock("@/lib/server/session", () => ({
  bad: (m: string, status = 400) => new Response(JSON.stringify({ error: m }), { status }),
  clientKey: () => "livecheck",
  rateLimit: async () => true,
  userIdFor: async () => null,
}));

import { auditLesson } from "./audit";
import { measure } from "./layout";
import { applyAll, BOARD_H, BOARD_W, type BoardState } from "./model";
import { placeAnswerChalk } from "./answerPlace";
import { scriptFor } from "@/data/lessons";
import { stateBeforeStep } from "@/lib/lesson/runner";
import type { BoardCommand } from "@/lib/ai/schema";

type Ev = { e: string; d: any };
async function call(body: Record<string, unknown>) {
  const { POST } = await import("@/app/api/tutor/route");
  const t0 = Date.now();
  const res = await POST(new Request("http://live/api/tutor", { method: "POST", body: JSON.stringify({ format: "steps", grade: 6, ...body }) }));
  const text = await res.text();
  const ev: Ev[] = [...text.matchAll(/event: (\w+)\ndata: (.*)/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  const meta = Object.assign({}, ...ev.filter((x) => x.e === "meta").map((x) => x.d));
  return { steps: ev.filter((x) => x.e === "step").map((x) => x.d), meta, ms: Date.now() - t0, done: ev.some((x) => x.e === "done") };
}
const chalk = (s: any): BoardCommand[] => (s.chalk ?? []) as BoardCommand[];
const ov = (a: any, b: any) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const QUESTIONS: [string, number, string, string][] = [
  ["frac-add-unlike", 6, "blokbek", "Kasrni qanday qisqartiramiz?"],
  ["pct-of-number", 4, "ziyo", "Foiz nima degani o'zi?"],
  ["eq-two-step", 5, "lola", "Nega ikkala tomondan bir xil sonni ayiramiz?"],
  ["geo-area-rect", 4, "blokbek", "Perimetr bilan yuzning farqi nima?"],
  ["nat-div", 6, "ziyo", "Qoldiq nima degani?"],
];

describe.skipIf(!process.env.LIVE_LLM || !KEY)("live LLM check (board release)", () => {
  it.skipIf(!!process.env.LIVE_QUESTIONS_ONLY)("coordinates lesson (LLM, ziyo)", async () => {
    const r = await call({ mode: "lesson", skillId: "coord-plane", characterId: "ziyo" });
    const ops = r.steps.flatMap((s: any) => chalk(s).map((c) => c.op));
    const a = auditLesson(r.steps.map((s: any) => ({ board: chalk(s) })));
    const out = {
      source: r.meta.source, ms: r.ms, done: r.done, steps: r.steps.length,
      ops: [...new Set(ops)], planes: ops.filter((o: string) => o === "plane").length, points: ops.filter((o: string) => o === "point").length,
      numberlines: ops.filter((o: string) => o === "numberline").length,
      issues: a.issues.map((i: any) => `${i.kind} ${i.ids?.join("+") ?? ""}`),
      said: r.steps.map((s: any) => s.text ?? s.say ?? "").filter(Boolean).slice(0, 6),
    };
    console.log("LESSON coord-plane", JSON.stringify(out, null, 1));
    fs.writeFileSync(process.env.LIVE_OUT ?? "live-lesson.json", JSON.stringify(r.steps, null, 1));
    expect(r.done).toBe(true);
  }, 120_000);

  for (const [skill, k, tutor, q] of QUESTIONS) {
    it(`question on ${skill} @${k}`, async () => {
      const script = scriptFor(skill)!;
      const base = stateBeforeStep(script, k);
      const board = base.els.map((e: any) => ({ id: e.id, op: e.cmd.op, text: e.cmd.text, x: Math.round(measure(e.cmd).x), y: Math.round(measure(e.cmd).y) }));
      const r = await call({ mode: "interrupt", skillId: skill, characterId: tutor, question: q, step: k, steps: script.steps.length, board, history: [] });
      let st: BoardState = { ...base, notesOnBoard: true };
      const wipes: string[] = [];
      const lists = r.steps.map(chalk).filter((l: BoardCommand[]) => l.length);
      for (const [i, l] of lists.entries()) {
        const p = placeAnswerChalk(l, st, lists.slice(i + 1));
        wipes.push(p.wipe);
        if (p.wipe === "main") st = { ...st, els: st.els.filter((e) => e.layer === "note") };
        if (p.wipe === "all") st = { ...st, els: [] };
        st = applyAll(st, p.cmds, "note");
      }
      const probs: string[] = [];
      const notes = st.els.filter((e) => e.layer === "note");
      for (const n of notes) {
        const b = measure(n.cmd);
        if (b.x < 0 || b.y < 0 || b.x + b.w > BOARD_W || b.y + b.h > BOARD_H) probs.push(`${n.id} off-board`);
        for (const m of st.els.filter((e) => e.layer === "main")) if (ov(b, measure(m.cmd))) probs.push(`${n.id} on ${m.id}`);
        if ((n.cmd as any).size === "s") probs.push(`${n.id} size s`);
      }
      const out = {
        source: r.meta.source, ms: r.ms, done: r.done, steps: r.steps.length,
        lines: r.steps.map((s: any) => s.text ?? "").filter(Boolean),
        chalk: lists.flat().map((c: any) => `${c.op}${c.text ? ":" + c.text : ""}`),
        wipes, probs,
      };
      fs.appendFileSync((process.env.LIVE_OUT ?? "live") + ".questions.jsonl", JSON.stringify({ skill, k, tutor, q, ...out }) + "\n");
      expect(r.done).toBe(true);
    }, 90_000);
  }
});

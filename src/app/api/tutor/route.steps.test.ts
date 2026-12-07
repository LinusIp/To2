// /api/tutor format "steps" (design v4 lesson runner): Step[] out, zod-validated, safe, retried once, canned fallback;
// the cached / pinned / mock answers keep working. Stub LLM — 0 credits.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseSteps, type Step } from "@/lib/lesson/script";
import { DEMO_SCRIPTS, LESSON_SCRIPTS } from "@/data/lessons";
import { stepsWithTutor } from "@/lib/lesson/tutorName";
import { PERSONAL_LINE, UNSAFE_LINE, OFFTOPIC_LINE } from "@/lib/ai/safety";
import { LLM_FAILED_LINE } from "@/lib/ai/answers";

const store = new Map<string, string>();
const llm = {
  mock: false,
  calls: 0,
  completes: 0,
  stream: [] as string[],
  complete: "",
  /** the stream never yields (a stalled upstream) */
  stall: false,
};

vi.mock("@/lib/env", () => ({ getEnv: () => ({}), isMock: () => llm.mock }));
vi.mock("@/lib/server/store", () => ({
  storeGetText: async (k: string) => store.get(k) ?? null,
  storeGetJson: async (k: string) => (store.has(k) ? JSON.parse(store.get(k)!) : null),
  storePut: async (k: string, v: string) => (store.set(k, v), true),
}));
const logged: { question: string; source: string }[] = [];
vi.mock("@/lib/server/answerLog", () => ({ logAnswer: async (a: { question: string; source: string }) => void logged.push(a) }));
vi.mock("@/lib/server/repo", () => ({ getMastery: async () => ({}), recentMistakes: async () => [], startLessonRow: async () => {} }));
vi.mock("@/lib/server/session", () => ({
  bad: (m: string, status = 400) => new Response(JSON.stringify({ error: m }), { status }),
  clientKey: () => "test",
  rateLimit: async () => true,
  userIdFor: async () => null,
}));
vi.mock("@/lib/ai", () => ({
  getAI: () => ({
    mock: llm.mock,
    llm: {
      async *stream() {
        llm.calls++;
        if (llm.stall) await new Promise(() => {});
        for (const d of llm.stream) yield d;
      },
      complete: async () => {
        llm.completes++;
        return llm.complete;
      },
    },
  }),
}));

const { POST } = await import("./route");

async function tutor(body: Record<string, unknown>) {
  const res = await POST(new Request("http://x/api/tutor", { method: "POST", body: JSON.stringify({ characterId: "blokbek", grade: 6, format: "steps", ...body }) }));
  const text = await res.text();
  const ev = (name: string) => [...text.matchAll(new RegExp(`event: ${name}\\ndata: (.*)`, "g"))].map((m) => JSON.parse(m[1]));
  return { meta: ev("meta"), steps: ev("step") as Step[], segments: ev("segment"), done: ev("done").length === 1 };
}

/** a skill with no bundled lesson script (bundled scripts always come first — see the demo-first tests) */
const NO_SCRIPT = "lcm";
const say = (id: string, text: string, extra: object = {}) => ({ kind: "say", id, text, ...extra });
const ask = {
  kind: "ask",
  id: "q1",
  text: "Ikki qo'shuv uch nechchi?",
  expect: { kind: "number", answer: "5" },
  hints: ["Barmoqlaringda sana."],
  right: "Barakalla!",
  wrong: "Hechqisi yo'q.",
};

describe("/api/tutor format steps — lesson", () => {
  beforeEach(() => {
    store.clear();
    Object.assign(llm, { mock: false, calls: 0, completes: 0, stream: [], complete: "", stall: false });
  });

  it("a demo skill streams its lesson SCRIPT as valid steps (no LLM)", async () => {
    const r = await tutor({ mode: "lesson", skillId: "frac-add-unlike" });
    expect(r.done).toBe(true);
    expect(r.meta[0]).toMatchObject({ source: "demo", format: "steps", scriptId: DEMO_SCRIPTS["frac-add-unlike"].id });
    expect(r.steps).toEqual(stepsWithTutor(DEMO_SCRIPTS["frac-add-unlike"].steps, "Blokbek")); // {tutor} filled (QA M2)
    expect(parseSteps(r.steps).ok).toBe(true);
    expect(llm.calls).toBe(0);
  });

  it("a bundled script with {tutor} is sent with the requested tutor's name", async () => {
    const script = LESSON_SCRIPTS["nat-add-sub"];
    const orig = script.steps[0];
    // simulate To2-learning-content's {tutor} data in the first step
    (script.steps as Step[])[0] = { kind: "say", id: "hi", text: "Salom! Men {tutor}man." };
    try {
      const r = await tutor({ mode: "lesson", skillId: "nat-add-sub", characterId: "ziyo" });
      expect(r.steps[0]).toEqual({ kind: "say", id: "hi", text: "Salom! Men Ziyoman." });
    } finally {
      (script.steps as Step[])[0] = orig;
    }
  });

  it("demo-first: a bundled grade-5 path script (nat-add-sub) is served before cache / LLM", async () => {
    llm.stream = [JSON.stringify([say("a", "LLM darsi.")])];
    const r = await tutor({ mode: "lesson", skillId: "nat-add-sub" });
    expect(r.meta[0]).toMatchObject({ source: "demo", scriptId: LESSON_SCRIPTS["nat-add-sub"].id });
    expect(r.steps).toEqual(stepsWithTutor(LESSON_SCRIPTS["nat-add-sub"].steps, "Blokbek"));
    expect(llm.calls).toBe(0);
    // fresh: true skips the bundled script and asks the LLM
    const fresh = await tutor({ mode: "lesson", skillId: "nat-add-sub", fresh: true });
    expect(fresh.meta[0]).toMatchObject({ source: "llm" });
  });

  it("cached LLM steps go through the layout (the owner's 7 Dec percentages board: main sent them raw)", async () => {
    const { auditLesson } = await import("@/lib/board/audit");
    const bug = (await import("@/lib/board/__fixtures__/pct-intro-cache-7dec.json")).default;
    store.set("lesson-steps:v1:pct-intro:ziyo", JSON.stringify(bug.steps));
    const r = await tutor({ mode: "lesson", skillId: "pct-intro", characterId: "ziyo" });
    expect(r.meta[0]).toMatchObject({ source: "cache" });
    expect(llm.calls).toBe(0);
    expect(r.steps).toHaveLength(bug.steps.length);
    const boards = r.steps.map((s) => ({ board: (s.kind === "say" || s.kind === "write" ? s.chalk : undefined) ?? [] }));
    expect(auditLesson(boards).issues).toEqual([]);
  });

  it("LLM steps: each object validated (bad ones dropped), made safe, laid out; cached for next time", async () => {
    const steps = [
      say("a", "Salom! Batafsil: https://example.com saytiga kir.", { chalk: [{ op: "write", id: "t", x: 40, y: 40, text: "2 + 3", size: "m" }] }),
      { kind: "dance", id: "bad" }, // invalid kind → dropped
      ask,
      { kind: "write", id: "w", chalk: [{ op: "write", id: "ans", place: { row: "next" }, text: "5", size: "m" }] },
    ];
    const json = JSON.stringify(steps);
    llm.stream = [json.slice(0, 40), json.slice(40, 120), json.slice(120)];
    const r = await tutor({ mode: "lesson", skillId: NO_SCRIPT });
    expect(r.meta[0]).toMatchObject({ source: "llm", format: "steps" });
    expect(r.steps.map((s) => s.kind)).toEqual(["say", "ask", "write"]);
    expect(parseSteps(r.steps).ok).toBe(true);
    const first = r.steps[0] as Extract<Step, { kind: "say" }>;
    expect(first.text).not.toMatch(/https?:|example\.com/);
    const w = r.steps[2] as Extract<Step, { kind: "write" }>;
    expect(w.chalk[0]).toMatchObject({ op: "write", text: "5" });
    expect(typeof (w.chalk[0] as { y: number }).y).toBe("number");
    // cached → second time no LLM
    const again = await tutor({ mode: "lesson", skillId: NO_SCRIPT });
    expect(again.meta[0]).toMatchObject({ source: "cache" });
    expect(again.steps).toHaveLength(3);
    expect(llm.calls).toBe(1);
  });

  it("invalid JSON → one retry with the error → steps", async () => {
    llm.stream = ["Mana dars: hech qanday JSON yo'q"];
    llm.complete = "```json\n" + JSON.stringify([say("a", "Salom!"), ask]) + "\n```";
    const r = await tutor({ mode: "lesson", skillId: NO_SCRIPT });
    expect(llm.completes).toBe(1);
    expect(r.steps.map((s) => s.kind)).toEqual(["say", "ask"]);
  });

  it("still nothing valid after the retry → canned fallback (valid, playable steps)", async () => {
    llm.stream = ["[{\"kind\":\"oops\"}]"];
    llm.complete = "yo'q";
    const r = await tutor({ mode: "lesson", skillId: NO_SCRIPT });
    expect(r.meta.at(-1)).toMatchObject({ source: "canned", reason: "llm-failed" });
    expect(r.steps.length).toBeGreaterThan(2);
    expect(parseSteps(r.steps).ok).toBe(true);
    const asks = r.steps.filter((s) => s.kind === "ask");
    expect(asks.length).toBeGreaterThan(0);
    for (const a of asks) expect(a.kind === "ask" && a.hints.length).toBeGreaterThan(0);
  });

  it("mock mode: demo script for a demo skill, canned steps for any other (no LLM)", async () => {
    llm.mock = true;
    expect((await tutor({ mode: "lesson", skillId: "eq-two-step" })).meta[0]).toMatchObject({ source: "demo" });
    const r = await tutor({ mode: "lesson", skillId: "lcm" });
    expect(r.meta[0]).toMatchObject({ source: "canned", reason: "mock" });
    expect(parseSteps(r.steps).ok).toBe(true);
    expect(llm.calls).toBe(0);
  });

  it("resume after a broken stream: deterministic sources are re-sent minus what the client has", async () => {
    const all = DEMO_SCRIPTS["frac-add-unlike"].steps;
    const r = await tutor({ mode: "lesson", skillId: "frac-add-unlike", resume: { source: "demo", prior: all.slice(0, 4) } });
    expect(r.steps).toEqual(stepsWithTutor(all.slice(4), "Blokbek"));
  });

  it("resume of a broken LLM lesson: the continuation's new steps are all sent", async () => {
    llm.stream = [JSON.stringify([say("c", "Davomi."), ask])];
    const prior = [say("a", "Salom!"), say("b", "Boshlaymiz.")];
    const r = await tutor({ mode: "lesson", skillId: NO_SCRIPT, resume: { source: "llm", prior } });
    expect(r.meta[0]).toMatchObject({ source: "llm", resumedAt: 2 });
    expect(r.steps.map((s) => ("id" in s ? s.id : ""))).toEqual(["c", "q1"]);
  });

  it("{tutor} in LLM steps becomes the requested tutor's name (QA M2)", async () => {
    llm.stream = [JSON.stringify([say("a", "Salom! Men {tutor}man."), { ...ask, hints: ["{tutor} maslahati."] }])];
    const r = await tutor({ mode: "lesson", skillId: NO_SCRIPT, characterId: "ziyo" });
    expect(r.steps[0]).toMatchObject({ text: "Salom! Men Ziyoman." });
    expect(r.steps[1]).toMatchObject({ hints: ["Ziyo maslahati."] });
    expect(JSON.stringify(r.steps)).not.toContain("{tutor}");
  });

  it("the LLM prompt's few-shot scripts carry the tutor's own name, never the token", async () => {
    const { stepsLessonMessages } = await import("@/lib/ai/prompts/tutor.uz");
    const { getCharacter } = await import("@/config/characters");
    const { getSkill } = await import("@/data/skills");
    const msgs = stepsLessonMessages({ ch: getCharacter("ziyo"), skill: getSkill("lcm")!, grade: 6, mastery: 0.3, mistakes: [] });
    for (const m of msgs) expect(m.content).not.toContain("{tutor}");
  });

  it("the segments format is unchanged by default", async () => {
    llm.mock = true;
    const res = await POST(new Request("http://x/api/tutor", { method: "POST", body: JSON.stringify({ mode: "lesson", skillId: "frac-add-unlike" }) }));
    const text = await res.text();
    expect(text).toContain("event: segment");
    expect(text).not.toContain("event: step");
  });
});

describe("/api/tutor format steps — interrupt", () => {
  beforeEach(() => {
    store.clear();
    Object.assign(llm, { mock: false, calls: 0, completes: 0, stream: [], complete: "", stall: false });
  });
  const q = (question: string, skillId = "frac-add-unlike") => tutor({ mode: "interrupt", skillId, question, step: 2, board: [], history: [] });

  it("the pinned demo answer comes as say steps; the check is left to the runner", async () => {
    const r = await q("Nega maxrajlarni ko'paytirdik?");
    expect(r.meta[0]).toMatchObject({ source: "pinned" });
    expect(r.steps.length).toBeGreaterThan(0);
    expect(r.steps.every((s) => s.kind === "say")).toBe(true);
    expect(r.steps.some((s) => s.kind === "say" && /Tushunarli bo'ldimi/.test(s.text))).toBe(false);
    expect(parseSteps(r.steps).ok).toBe(true);
    expect(llm.calls).toBe(0);
  });

  it("an LLM answer is sanitised and cached; the repeat comes from the cache", async () => {
    llm.stream = [JSON.stringify([{ id: "a1", type: "explain", layer: "note", emotion: "neutral", say: "Maxraj **pastdagi** son. www.math.uz", board: [] }])];
    const r = await q("Maxraj nima o'zi?", "nat-add-sub");
    expect(r.meta[0]).toMatchObject({ source: "llm" });
    const t = (r.steps[0] as { text: string }).text;
    expect(t).toBe("Maxraj pastdagi son.");
    const again = await q("Maxraj nima o'zi?", "nat-add-sub");
    expect(again.meta[0]).toMatchObject({ source: "interrupt-cache" });
    expect(llm.calls).toBe(1);
  });

  it("a variant of a cached question hits the same answer (canonical key); a self-contained one at any step", async () => {
    llm.stream = [JSON.stringify([{ id: "a1", type: "explain", layer: "note", emotion: "neutral", say: "Maxraj pastdagi son.", board: [] }])];
    await q("Maxraj nima o'zi?", "nat-add-sub");
    const variant = await q("maxraj degani nima", "nat-add-sub");
    expect(variant.meta[0]).toMatchObject({ source: "interrupt-cache" });
    const otherStep = await tutor({ mode: "interrupt", skillId: "nat-add-sub", question: "Ustoz, maxraj nima?", step: 7, board: [], history: [] });
    expect(otherStep.meta[0]).toMatchObject({ source: "interrupt-cache" });
    const different = await q("Surat nima o'zi?", "nat-add-sub");
    expect(different.meta[0]).toMatchObject({ source: "llm" });
    expect(llm.calls).toBe(2);
  });

  it("an answer that points at the lesson board is never shared with other steps", async () => {
    llm.stream = [JSON.stringify([{ id: "a1", type: "explain", layer: "note", emotion: "neutral", say: "Mana shu son.", board: [{ op: "highlight", target: "fb1" }] }])];
    await q("Maxraj nima o'zi?", "nat-add-sub");
    const otherStep = await tutor({ mode: "interrupt", skillId: "nat-add-sub", question: "Maxraj nima o'zi?", step: 7, board: [], history: [] });
    expect(otherStep.meta[0]).toMatchObject({ source: "llm" });
  });

  it("an answer cached under the old (v4) key still hits, and is copied to the new keys", async () => {
    const { interruptKey, interruptKeys } = await import("@/lib/ai/interruptKey");
    const k = { skillId: "nat-add-sub", characterId: "blokbek", simpler: false, step: 2, question: "Maxraj nima o'zi?" };
    const segs = [{ id: "a1", type: "explain", layer: "note", emotion: "neutral", say: "Eski javob.", board: [] }];
    store.set(await interruptKey(k), JSON.stringify({ display: "note", segs }));
    const r = await q("Maxraj nima o'zi?", "nat-add-sub");
    expect(r.meta[0]).toMatchObject({ source: "interrupt-cache" });
    expect((r.steps[0] as { text: string }).text).toBe("Eski javob.");
    const keys = await interruptKeys(k);
    expect(store.has(keys.step!)).toBe(true);
    expect(store.has(keys.skill!)).toBe(true);
    expect(llm.calls).toBe(0);
  });

  it("a stalled LLM is cut at the server budget: the learner gets the 'couldn't answer' line, never a hang", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    try {
      llm.stall = true;
      let settled = false;
      const p = q("Bu qanday chiqdi?", "nat-add-sub").finally(() => (settled = true));
      // real async work (crypto digest) runs between the fake ticks: advance in small steps until the answer is out
      for (let i = 0; i < 400 && !settled; i++) {
        await vi.advanceTimersByTimeAsync(100);
        await new Promise((r) => setImmediate(r));
      }
      const r = await p;
      expect(r.done).toBe(true);
      expect(r.meta[0]).toMatchObject({ source: "llm-failed" });
      expect(llm.completes).toBe(0); // no time left for the retry
      expect((r.steps[0] as { text: string }).text).toBe(LLM_FAILED_LINE);
    } finally {
      vi.useRealTimers();
    }
  });

  it("an answer's small chalk (\"s\", the old slate size) is written full size: write AND latex (live check 7 Dec)", async () => {
    // frac-add-unlike@6 (blokbek, "Kasrni qanday qisqartiramiz?"): the latex line kept size "s" on the main board
    llm.stream = [
      JSON.stringify([
        {
          id: "a1",
          type: "explain",
          layer: "note",
          emotion: "neutral",
          say: "Surat va maxrajni bir xil songa bo'lamiz.",
          board: [
            { op: "write", id: "ex1", x: 620, y: 420, text: "ikkalasini 2 ga bo'lamiz", size: "s" },
            { op: "latex", id: "ex2", x: 620, y: 470, tex: "\frac{2}{4} = \frac{1}{2}", size: "s" },
          ],
        },
      ]),
    ];
    const r = await q("Kasrni qanday qisqartiramiz?", "nat-add-sub");
    expect(r.meta[0]).toMatchObject({ source: "llm" });
    const chalk = r.steps.flatMap((st) => ("chalk" in st && st.chalk ? st.chalk : [])) as { op: string; id?: string; size?: string }[];
    const text = chalk.filter((c) => c.op === "write" || c.op === "latex");
    expect(text.map((c) => c.id).sort()).toEqual(["ex1", "ex2"]);
    expect(text.every((c) => c.size !== "s")).toBe(true);
  });

  it("the interrupt prompt asks for real, short Uzbek words on the board and no small chalk (live check 7 Dec)", async () => {
    const { interruptMessages } = await import("@/lib/ai/prompts/tutor.uz");
    const { getCharacter } = await import("@/config/characters");
    const { getSkill } = await import("@/data/skills");
    const m = interruptMessages({ ch: getCharacter("lola"), skill: getSkill("eq-two-step")!, grade: 6, question: "Nega ikkala tomonga?", segment: "", board: [], history: [], simpler: false });
    expect(m[0].content).toContain("HAQIQIY o'zbekcha so'zlar");
    expect(m[0].content).toContain('"size":"s" ishlatma');
  });

  it("{tutor} in an interrupt answer becomes the requested tutor's name", async () => {
    llm.stream = [JSON.stringify([{ id: "a1", type: "explain", layer: "note", emotion: "neutral", say: "{tutor} aytadi: maxraj pastda.", board: [] }])];
    const r = await tutor({ mode: "interrupt", skillId: "nat-add-sub", characterId: "lola", question: "Maxraj qayerda?", step: 1, board: [], history: [] });
    expect((r.steps[0] as { text: string }).text).toBe("Lola aytadi: maxraj pastda.");
  });

  it("unsafe, personal and off-topic questions get the redirect line without an LLM call", async () => {
    const cases: [string, string][] = [
      ["Qurol qanday yasaladi?", UNSAFE_LINE],
      ["Mening telefon raqamim 90 123 45 67, yoz", PERSONAL_LINE],
      ["Messi zo'rmi yoki Ronaldo?", OFFTOPIC_LINE],
    ];
    for (const [question, line] of cases) {
      const r = await q(question);
      expect(r.meta[0]).toMatchObject({ source: "safety" });
      expect(r.steps).toEqual([{ kind: "say", id: "sys1", text: line, emotion: "encouraging" }]);
    }
    expect(llm.calls).toBe(0);
    // the phone number never reaches the answer log
    expect(logged.some((l) => /123/.test(l.question))).toBe(false);
    expect(logged.some((l) => l.question === "(personal: not logged)")).toBe(true);
  });
});

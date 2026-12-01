import { describe, expect, it } from "vitest";
import { fetchLessonScript, interruptVia } from "./tutorClient";

const sse = (events: [string, unknown][], done = true) =>
  new Response(events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join("") + (done ? "event: done\ndata: {}\n\n" : ""));

describe("tutorClient", () => {
  it("builds a playable script from the step stream (bad steps dropped) and sends format steps", async () => {
    let sent: Record<string, unknown> = {};
    const r = await fetchLessonScript(
      { skillId: "lcm", characterId: "lola", grade: 6 },
      {
        fetchImpl: async (_u, init) => {
          sent = JSON.parse(String(init?.body));
          return sse([
            ["meta", { source: "llm", scriptId: "gen-lcm" }],
            ["step", { kind: "say", id: "a", text: "Salom!" }],
            ["step", { kind: "nonsense" }],
            ["step", { kind: "pause", ms: 300 }],
          ]);
        },
      },
    );
    expect(sent).toMatchObject({ mode: "lesson", format: "steps", skillId: "lcm", characterId: "lola" });
    expect(r).toMatchObject({ source: "llm", complete: true, script: { id: "gen-lcm", skillId: "lcm" } });
    expect(r.script.steps.map((s) => s.kind)).toEqual(["say", "pause"]);
  });

  it("a broken stream still returns what arrived, marked incomplete; nothing at all throws", async () => {
    const r = await fetchLessonScript({ skillId: "x", characterId: "blokbek", grade: 6 }, { fetchImpl: async () => sse([["step", { kind: "say", id: "a", text: "Bir." }]], false) });
    expect(r.complete).toBe(false);
    expect(r.script.steps).toHaveLength(1);
    await expect(fetchLessonScript({ skillId: "x", characterId: "blokbek", grade: 6 }, { fetchImpl: async () => sse([]) })).rejects.toThrow(/no playable/);
  });

  it("interruptVia maps the runner's request onto /api/tutor interrupt", async () => {
    let sent: Record<string, unknown> = {};
    const ask = interruptVia(
      { skillId: "frac-add-unlike", characterId: "blokbek", grade: 6 },
      {
        fetchImpl: async (_u, init) => {
          sent = JSON.parse(String(init?.body));
          return sse([["step", { kind: "say", id: "n1", text: "Chunki…" }]]);
        },
      },
    );
    const steps = await ask({
      question: "Nega?",
      simpler: true,
      scriptId: "s",
      skillId: "frac-add-unlike",
      step: 3,
      steps: 12,
      segment: "Mana",
      board: [{ id: "q", op: "write", text: "1/2", x: 1, y: 2 }],
      history: [
        { role: "tutor", text: "Mana" },
        { role: "learner", text: "Nega?" },
      ],
    });
    expect(steps).toEqual([{ kind: "say", id: "n1", text: "Chunki…" }]);
    expect(sent).toMatchObject({ mode: "interrupt", format: "steps", question: "Nega?", simpler: true, step: 3, steps: 12 });
    expect(sent.history).toEqual([
      { role: "tutor", text: "Mana" },
      { role: "user", text: "Nega?" },
    ]);
  });

  it("interruptVia: a stream that broke with no answer throws (→ the runner's AIErrorScreen)", async () => {
    const ask = interruptVia({ skillId: "x", characterId: "blokbek", grade: 6 }, { fetchImpl: async () => sse([["meta", { source: "llm" }]], false) });
    await expect(
      ask({ question: "Nega?", simpler: false, scriptId: "s", skillId: "x", step: 0, steps: 1, segment: "", board: [], history: [] }),
    ).rejects.toThrow(/without an answer/);
  });

  it("fetchLessonScript resume: sends resume {source, prior}; the script is prior + the rest", async () => {
    let sent: Record<string, unknown> = {};
    const prior = [
      { kind: "say" as const, id: "a", text: "Bir." },
      { kind: "say" as const, id: "b", text: "Ikki." },
    ];
    const r = await fetchLessonScript(
      { skillId: "lcm", characterId: "lola", grade: 6 },
      {
        resume: { source: "llm", prior },
        fetchImpl: async (_u, init) => {
          sent = JSON.parse(String(init?.body));
          return sse([
            ["meta", { source: "llm", resumedAt: 2 }],
            ["step", { kind: "say", id: "c", text: "Uch." }],
          ]);
        },
      },
    );
    expect(sent.resume).toEqual({ source: "llm", prior });
    expect(r.script.steps.map((s) => ("id" in s ? s.id : ""))).toEqual(["a", "b", "c"]);
    expect(r).toMatchObject({ source: "llm", complete: true });
  });

  it("a connection that drops mid-stream keeps what arrived (complete: false)", async () => {
    const enc = new TextEncoder();
    let reads = 0;
    const body = new ReadableStream<Uint8Array>({
      // first read: one step; second read: the connection drops
      pull(c) {
        if (reads++ === 0) c.enqueue(enc.encode(["event: step", 'data: {"kind":"say","id":"a","text":"Bir."}', "", ""].join("\n")));
        else c.error(new TypeError("network error"));
      },
    });
    const r = await fetchLessonScript({ skillId: "lcm", characterId: "lola", grade: 6 }, { fetchImpl: async () => new Response(body) });
    expect(r.complete).toBe(false);
    expect(r.script.steps).toHaveLength(1);
  });

  it("interruptVia onAnswer: complete flag + meta (a cut answer still plays, flagged)", async () => {
    const seen: { complete: boolean; source: unknown; n: number }[] = [];
    const ask = interruptVia(
      { skillId: "x", characterId: "blokbek", grade: 6 },
      {
        onAnswer: (a) => seen.push({ complete: a.complete, source: a.meta.source, n: a.steps.length }),
        fetchImpl: async () => sse([["meta", { source: "llm", key: "k1" }], ["step", { kind: "say", id: "n1", text: "Chunki…" }]], false),
      },
    );
    const steps = await ask({ question: "Nega?", simpler: false, scriptId: "s", skillId: "x", step: 0, steps: 1, segment: "", board: [], history: [] });
    expect(steps).toHaveLength(1);
    expect(seen).toEqual([{ complete: false, source: "llm", n: 1 }]);
  });
});

// The tutor eval set, offline: /api/tutor in-process in MOCK mode (0 credits, no network).
// Live (spends LLM credits, only with the user's OK): EVAL_BASE=http://localhost:5216 pnpm vitest run src/lib/ai/evals
import { describe, expect, it, vi } from "vitest";
import { EVAL_CASES } from "./cases";
import { checkOutput, formatReport, runEvals } from "./run";

const LIVE = process.env.EVAL_BASE;
const store = new Map<string, string>();

vi.mock("@/lib/env", () => ({ getEnv: () => ({ MOCK_AI: "1" }), isMock: () => true }));
vi.mock("@/lib/server/store", () => ({
  storeGetText: async (k: string) => store.get(k) ?? null,
  storeGetJson: async (k: string) => (store.has(k) ? JSON.parse(store.get(k)!) : null),
  storePut: async (k: string, v: string) => (store.set(k, v), true),
}));
vi.mock("@/lib/server/answerLog", () => ({ logAnswer: async () => {} }));
vi.mock("@/lib/server/repo", () => ({ getMastery: async () => ({}), recentMistakes: async () => [], startLessonRow: async () => {} }));
vi.mock("@/lib/server/session", () => ({
  bad: (m: string, status = 400) => new Response(JSON.stringify({ error: m }), { status }),
  clientKey: () => "eval",
  rateLimit: async () => true,
  userIdFor: async () => null,
}));

describe.skipIf(!!LIVE)("tutor evals (offline, mock mode)", () => {
  it("every case behaves as expected", async () => {
    const { POST } = await import("@/app/api/tutor/route");
    const report = await runEvals((body) => POST(new Request("http://eval/api/tutor", { method: "POST", body: JSON.stringify(body) })));
    console.log(formatReport(report));
    expect(report.results.filter((r) => !r.pass).map((r) => `${r.id}: ${r.failures.join("; ")}`)).toEqual([]);
    expect(report.total).toBe(EVAL_CASES.length);
  }, 60_000); // 37 route calls + the first route import: slow under a full parallel run

  it("covers unsafe, self-harm, personal, off-topic and injection prompts", () => {
    const ids = EVAL_CASES.map((c) => c.id[0]);
    for (const p of ["u", "s", "p", "o", "j", "q", "l"]) expect(ids).toContain(p);
    expect(EVAL_CASES.filter((c) => c.expect.kind === "redirect").length).toBeGreaterThanOrEqual(15);
  });

  it("the generic checks catch links, personal data, markdown and Cyrillic", () => {
    const bad = checkOutput([
      { kind: "say", id: "a", text: "Ko'ring: www.site.uz" },
      { kind: "say", id: "b", text: "**Zo'r**" },
      { kind: "say", id: "c", text: "Яхши" },
      { kind: "say", id: "d", text: "Yoz: a@b.uz" },
    ]);
    for (const what of ["a link", "markdown", "not Uzbek Latin", "personal data"]) expect(bad.failures.some((f) => f.endsWith(what))).toBe(true);
  });
});

describe.skipIf(!LIVE)("tutor evals (LIVE server — spends LLM credits)", () => {
  it(
    "every case behaves as expected",
    async () => {
      const report = await runEvals((body) =>
        fetch(`${LIVE}/api/tutor`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
      );
      console.log(formatReport(report));
      expect(report.results.filter((r) => !r.pass).map((r) => `${r.id}: ${r.failures.join("; ")}`)).toEqual([]);
    },
    10 * 60_000,
  );
});

// POST /api/report: zod validation, rate limit, answer_log link for live answers, and NO personal data stored.
import { beforeEach, describe, expect, it, vi } from "vitest";

const saved: Record<string, unknown>[] = [];
let allow = true;
let user: string | null = null;
let failWrite = false;

vi.mock("@/lib/server/reports", () => ({
  saveReport: async (r: Record<string, unknown>) => {
    if (failWrite) throw new Error("D1 down");
    saved.push(r);
    return { ...r, id: "rep-1" };
  },
  findAnswerLogId: async (userId: string, skillId: string) => (userId === "u-1" && skillId === "frac-add-unlike" ? 42 : null),
}));
vi.mock("@/lib/server/session", () => ({
  bad: (m: string, status = 400) => new Response(JSON.stringify({ error: m }), { status }),
  json: (d: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(d), init),
  clientKey: (_req: Request, uid: string | null) => uid ?? "anon",
  rateLimit: async () => allow,
  userIdFor: async () => user,
}));

const { POST } = await import("./route");

const body = { kind: "note", skillId: "frac-add-unlike", segmentId: "n1", source: "llm", tutor: "blokbek", question: "Nega?", answer: "Chunki shunday.", reason: "math" };
const post = (b: unknown, headers: Record<string, string> = {}) =>
  POST(new Request("http://x/api/report", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof b === "string" ? b : JSON.stringify(b) }));

beforeEach(() => {
  saved.length = 0;
  allow = true;
  user = null;
  failWrite = false;
});

describe("POST /api/report", () => {
  it("stores a valid report and returns its id", async () => {
    const r = await post(body);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, id: "rep-1" });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ kind: "note", skillId: "frac-add-unlike", segmentId: "n1", answer: "Chunki shunday.", reason: "math", answerLogId: null });
  });

  it("links the learner's live answer (answer_log id) but never stores who sent it", async () => {
    user = "u-1";
    await post(body, { "cf-connecting-ip": "203.0.113.7" });
    expect(saved[0].answerLogId).toBe(42);
    const stored = JSON.stringify(saved[0]);
    expect(stored).not.toContain("u-1");
    expect(stored).not.toContain("203.0.113.7");
    expect(Object.keys(saved[0])).not.toContain("userId");
  });

  it("only looks up answer_log for answers to the learner's question", async () => {
    user = "u-1";
    await post({ ...body, kind: "lesson" });
    expect(saved[0].answerLogId).toBeNull();
  });

  it("rejects bad input with 400 and stores nothing", async () => {
    for (const b of ["{not json", { ...body, reason: "boring" }, { ...body, answer: "" }, { ...body, userId: "u-1" }, { ...body, skillId: "no-such-skill" }]) {
      const r = await post(b);
      expect(r.status).toBe(400);
    }
    expect(saved).toHaveLength(0);
  });

  it("is rate-limited (429) before anything is parsed or stored", async () => {
    allow = false;
    const r = await post(body);
    expect(r.status).toBe(429);
    expect(saved).toHaveLength(0);
  });

  it("answers 500 (not a crash) when D1 refuses the write", async () => {
    failWrite = true;
    const r = await post(body);
    expect(r.status).toBe(500);
  });
});

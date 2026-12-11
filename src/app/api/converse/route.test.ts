// /api/converse: the live AI only for unexpected answers, under the rate limit and the daily credit cap; every AI
// turn is logged; mock mode and failures fall back to the script. 0 credits: the LLM is a scripted fake.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockConverseLlm, startConverse, type LlmReply } from "@/lib/lesson/converse";
import { SPEAKING_CONVERSATIONS } from "@/config/courses/english/converse/specs";

const h = vi.hoisted(() => ({ mock: false, allowed: true, today: 0, logged: [] as { model: string; chars: number }[], replies: [] as unknown[] }));
vi.mock("@/lib/ai", async () => {
  const { mockConverseLlm: fakeLlm } = await import("@/lib/lesson/converse");
  return { getAI: () => ({ mock: h.mock, llm: fakeLlm(h.replies as never) }) };
});
vi.mock("@/lib/server/credits", () => ({ DAILY_CAP: 15_000, logCredits: async (e: { model: string; chars: number }) => void h.logged.push(e), todayCredits: async () => h.today }));
vi.mock("@/lib/server/session", () => ({
  bad: (m: string, status = 400) => new Response(JSON.stringify({ error: m }), { status }),
  json: (d: unknown, init?: ResponseInit) => new Response(JSON.stringify(d), init),
  clientKey: () => "t",
  rateLimit: async () => h.allowed,
  userIdFor: async () => null,
}));

const { POST } = await import("./route");
const spec = SPEAKING_CONVERSATIONS.firstSteps;
const call = async (transcript: string, extra: Record<string, unknown> = {}) => {
  const res = await POST(new Request("http://x/api/converse", { method: "POST", body: JSON.stringify({ skillId: "speaking", stepId: spec.id, state: startConverse(spec).state, transcript, ...extra }) }));
  return { status: res.status, body: (await res.json()) as { source?: string; say?: { en: string }[]; error?: string } };
};
const REPLY: LlmReply = { reply_en: "Cool! What's your name?", reply_say: "kul! uots yor neym?", reply_uz: "Zo‘r! Isming nima?", answered: false, off_topic: true, recast_en: null };

describe("/api/converse", () => {
  beforeEach(() => {
    Object.assign(h, { mock: false, allowed: true, today: 0, replies: [REPLY] });
    h.logged.length = 0;
  });
  it("an off-topic answer gets the AI's one friendly line + the same question, and the turn is logged as credits", async () => {
    const r = await call("I like minecraft and pizza very much");
    expect(r.status).toBe(200);
    expect(r.body.source).toBe("llm");
    expect(r.body.say?.[0].en).toBe("Cool! What's your name?");
    expect(h.logged).toEqual([expect.objectContaining({ model: "llm-turn", chars: 1 })]);
  });
  it("no AI in mock mode, over the rate limit, or over the daily cap: the scripted path, nothing logged", async () => {
    for (const set of [{ mock: true }, { allowed: false }, { today: 15_000 }]) {
      Object.assign(h, { mock: false, allowed: true, today: 0, ...set });
      const r = await call("I like minecraft and pizza very much");
      expect(r.body.source, JSON.stringify(set)).toBe("script");
    }
    expect(h.logged).toEqual([]);
  });
  it("a bad AI reply twice → the scripted hint (fallback), still logged (it was paid for)", async () => {
    h.replies = ["not json", "{}"];
    const r = await call("I like minecraft and pizza very much");
    expect(r.body.source).toBe("fallback");
    expect(h.logged).toHaveLength(1);
  });
  it("unknown conversations and forged states are refused", async () => {
    expect((await call("hi", { stepId: "nope" })).status).toBe(404);
    expect((await call("hi", { state: { ...startConverse(spec).state, turn: 99 } })).status).toBe(400);
    expect((await call("hi", { state: { evil: true } })).status).toBe(400);
  });
});
void mockConverseLlm;

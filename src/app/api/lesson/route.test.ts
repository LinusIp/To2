import { beforeEach, describe, expect, it, vi } from "vitest";

const log: string[] = [];
let open = false;
let user: string | null = "u1";
vi.mock("@/lib/server/session", () => ({
  bad: (m: string) => new Response(m, { status: 400 }),
  json: (j: unknown) => new Response(JSON.stringify(j)),
  userIdFor: async () => user,
}));
vi.mock("@/lib/server/repo", () => ({
  startLessonRow: async (_u: string, s: string) => void (log.push(`start ${s}`), (open = true)),
  finishLessonRow: async () => (open ? ((open = false), true) : false),
  addXp: async (_u: string, n: number) => void log.push(`xp ${n}`),
  bumpMastery: async (_u: string, s: string) => void log.push(`mastery ${s}`),
}));
import { POST } from "./route";

const send = async (body: unknown) => {
  const r = await POST(new Request("http://x/api/lesson", { method: "POST", body: JSON.stringify(body) }));
  return r.ok ? ((await r.json()) as { xp: number }).xp : r.status;
};

describe("POST /api/lesson", () => {
  beforeEach(() => {
    log.length = 0;
    open = false;
    user = "u1";
  });
  it("opening then finishing a lesson gives the bonus once", async () => {
    expect(await send({ skillId: "en-alphabet", finished: false })).toBe(0);
    expect(await send({ skillId: "en-alphabet", finished: true })).toBe(20);
    expect(await send({ skillId: "en-alphabet", finished: true })).toBe(0);
    expect(log).toEqual(["start en-alphabet", "xp 20", "mastery en-alphabet"]);
  });
  it("ignores unknown skills, free topics and visitors without a profile", async () => {
    for (const skillId of ["no-such-skill", "t:Fotosintez"]) expect(await send({ skillId, finished: false })).toBe(0);
    user = null;
    expect(await send({ skillId: "en-alphabet", finished: true })).toBe(0);
    expect(log).toEqual([]);
  });
  it("refuses a malformed body", async () => {
    expect(await send({ skillId: "en-alphabet" })).toBe(400);
  });
});

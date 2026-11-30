// GET /dev/reports: in production it is 404 unless the team key matches; on the dev server it needs a session.
import { afterEach, describe, expect, it, vi } from "vitest";

const KEY = "team-only-key-0123456789";
let configured: string | undefined = KEY;
let user: string | null = null;

vi.mock("@/lib/env", () => ({ getEnv: () => ({ DEV_REPORTS_KEY: configured }) }));
vi.mock("@/lib/server/session", () => ({ userIdFor: async () => user }));
vi.mock("@/lib/server/reports", () => ({
  listReports: async () => [{ id: "r1", createdAt: 0, kind: "lesson", skillId: "frac-add-unlike", answer: "…", reason: "math", comment: "Ali Valiyev" }],
}));

const { GET } = await import("./route");
const { devKeyAllows } = await import("@/lib/server/devKey");

const get = (q = "", headers: Record<string, string> = {}) => GET(new Request(`http://x/dev/reports${q}`, { headers }));

afterEach(() => {
  vi.unstubAllEnvs();
  configured = KEY;
  user = null;
});

describe("/dev/reports in production", () => {
  const prod = () => vi.stubEnv("NODE_ENV", "production");

  it("is 404 without a key, even with a guest session", async () => {
    prod();
    user = "u-guest";
    const r = await get();
    expect(r.status).toBe(404);
    expect(await r.text()).not.toContain("Ali");
  });
  it("is 404 with a wrong key", async () => {
    prod();
    expect((await get("?key=nope")).status).toBe(404);
    expect((await get("", { "x-dev-key": KEY.slice(0, -1) })).status).toBe(404);
    expect((await get("", { "x-dev-key": KEY + "x" })).status).toBe(404);
  });
  it("is 404 for everyone when no key is configured", async () => {
    prod();
    configured = undefined;
    expect((await get("?key=")).status).toBe(404);
    expect((await get("?key=undefined")).status).toBe(404);
  });
  it("is 200 with the right key (header or ?key=)", async () => {
    prod();
    const h = await get("", { "x-dev-key": KEY });
    expect(h.status).toBe(200);
    expect(h.headers.get("cache-control")).toBe("no-store");
    expect(((await h.json()) as { count: number }).count).toBe(1);
    expect((await get(`?key=${KEY}&limit=5`)).status).toBe(200);
  });
});

describe("/dev/reports on the dev server", () => {
  it("needs an app session (401), then lists reports without a key", async () => {
    expect((await get()).status).toBe(401);
    user = "u-1";
    expect((await get()).status).toBe(200);
  });
});

describe("devKeyAllows", () => {
  const req = (key?: string) => new Request("http://x/dev/reports", { headers: key ? { "x-dev-key": key } : {} });
  it("refuses a short configured key in production", () => {
    expect(devKeyAllows(req("short"), "short", true)).toBe(false);
  });
  it("is open off production", () => {
    expect(devKeyAllows(req(), undefined, false)).toBe(true);
  });
});

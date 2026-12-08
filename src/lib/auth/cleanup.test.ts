// The opportunistic sweep: dead sessions / tokens / throttle rows go, live ones stay, each table at most `limit` rows a run,
// and maybeSweep only fires on its odds and never throws into the request.
import { describe, expect, it, vi } from "vitest";
import { migratedDb } from "./testkit";
import { maybeSweep, sweepExpired, SWEEP_ODDS } from "./cleanup";
import { MAX_WINDOW_SEC } from "./throttle";

const NOW = Date.UTC(2026, 11, 8, 12);
const nowSec = Math.floor(NOW / 1000);

function seeded() {
  const db = migratedDb();
  const s = db.raw.prepare("INSERT INTO sessions (id, user_id, kind, created_at, expires_at, revoked_at) VALUES (?, 'u', 'account', 0, ?, ?)");
  s.run("live", NOW + 1000, null);
  s.run("expired", NOW - 1, null);
  s.run("revoked", NOW + 1000, NOW - 5);
  const t = db.raw.prepare("INSERT INTO auth_tokens (id, user_id, purpose, created_at, expires_at, used_at) VALUES (?, 'u', 'reset_password', 0, ?, ?)");
  t.run("t-live", NOW + 1000, null);
  t.run("t-expired", NOW - 1, null);
  t.run("t-used", NOW + 1000, NOW - 5);
  const th = db.raw.prepare("INSERT INTO auth_throttle (key, window_start, n) VALUES (?, ?, 1)");
  th.run("fresh", nowSec - 60);
  th.run("still-in-a-day-window", nowSec - MAX_WINDOW_SEC + 60);
  th.run("dead", nowSec - MAX_WINDOW_SEC - 1);
  return db;
}
const ids = (db: ReturnType<typeof migratedDb>, sql: string) => (db.raw.prepare(sql).all() as { id: string }[]).map((r) => r.id).sort();

describe("sweepExpired", () => {
  it("deletes expired/revoked sessions, used/expired tokens and ended throttle windows; keeps the rest", async () => {
    const db = seeded();
    expect(await sweepExpired(db, NOW)).toEqual({ sessions: 2, tokens: 2, throttle: 1 });
    expect(ids(db, "SELECT id FROM sessions")).toEqual(["live"]);
    expect(ids(db, "SELECT id FROM auth_tokens")).toEqual(["t-live"]);
    expect(ids(db, "SELECT key AS id FROM auth_throttle")).toEqual(["fresh", "still-in-a-day-window"]);
    expect(await sweepExpired(db, NOW)).toEqual({ sessions: 0, tokens: 0, throttle: 0 }); // nothing left to do
  });

  it("is bounded: at most `limit` rows per table per run", async () => {
    const db = migratedDb();
    const s = db.raw.prepare("INSERT INTO sessions (id, user_id, kind, created_at, expires_at) VALUES (?, 'u', 'guest', 0, 1)");
    for (let i = 0; i < 25; i++) s.run(`s${i}`);
    expect((await sweepExpired(db, NOW, 10)).sessions).toBe(10);
    expect((db.raw.prepare("SELECT count(*) AS n FROM sessions").get() as { n: number }).n).toBe(15);
  });
});

describe("maybeSweep", () => {
  it("runs only on its odds (about 1 in 50)", async () => {
    const db = seeded();
    expect(maybeSweep(async () => db, () => SWEEP_ODDS)).toBeNull();
    expect(maybeSweep(async () => db, () => 0.99)).toBeNull();
    const job = maybeSweep(async () => db, () => 0);
    expect(job).not.toBeNull();
    expect((await job)?.sessions).toBeGreaterThan(0);
  });

  it("a failing database is logged, never thrown", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const job = maybeSweep(async () => {
      throw new Error("D1 down");
    }, () => 0);
    expect(await job).toBeNull();
    expect(warn.mock.calls[0][0]).toContain("D1 down");
    warn.mockRestore();
  });
});

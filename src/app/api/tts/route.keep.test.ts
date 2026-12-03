// keep=1 (lesson script / fixed lines): audio, joined line and lip-sync envelope are stored WITHOUT expiry; the default
// keeps the 60-day TTL; the cache keys are identical; persist=1 only clears expiries and never synthesizes.
import { beforeEach, describe, expect, it, vi } from "vitest";

const puts: { key: string; ttlSec?: number }[] = [];
const persisted: string[] = [];
const cached = new Set<string>();
const looked: string[] = [];
let synth = 0;

/** a tiny valid 16-bit mono WAV (joinWav / computeEnvelope parse it) */
function wav(ms = 100) {
  const sr = 8000;
  const n = Math.round((sr * ms) / 1000);
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const s = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF");
  b.setUint32(4, 36 + n * 2, true);
  s(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, sr, true);
  b.setUint32(28, sr * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  s(36, "data");
  b.setUint32(40, n * 2, true);
  return b.buffer;
}

vi.mock("@/lib/env", () => ({ getEnv: () => ({}), isMock: () => false }));
vi.mock("@/lib/server/exists", () => ({ cachedExists: async (k: string) => (looked.push(k), cached.has(k)) }));
vi.mock("@/lib/server/store", () => ({
  storeGetText: async () => null,
  storeGetBytes: async (k: string) => (cached.has(k) ? { bytes: wav(), mime: "audio/wav" } : null),
  storePut: async (key: string, _v: unknown, o: { ttlSec?: number } = {}) => (puts.push({ key, ttlSec: o.ttlSec }), true),
  storePersist: async (key: string) => (persisted.push(key), cached.has(key) ? "kept" : "absent"),
  storeDelete: async () => {},
}));
vi.mock("@/lib/server/credits", () => ({ HARD_CAP: 1e9, creditsFor: (_m: string, c: number) => c, dayOf: () => "d", logCredits: async () => {}, todayCredits: async () => 0, warnCapFor: () => 1e9 }));
vi.mock("@/lib/server/session", () => ({ clientKey: () => "t", rateLimit: async () => true, userIdFor: async () => null }));
vi.mock("next/server", () => ({ after: (p: Promise<unknown>) => void p }));
vi.mock("@/lib/ai", () => ({
  getAI: () => ({ mock: false, tts: { synthesize: async () => (synth++, { audio: wav(), mime: "audio/wav" }) } }),
  voiceIdFor: (v: string) => `voice_${v}`,
}));

const { GET } = await import("./route");
const TEXT = "Salom! Bugun o'rganamiz.";
const tts = (extra = "") => GET(new Request(`http://x/api/tts?voice=lola&emotion=happy&text=${encodeURIComponent(TEXT)}${extra}`));

describe("/api/tts keep=1 (permanent lesson audio)", () => {
  beforeEach(() => {
    puts.length = 0;
    persisted.length = 0;
    looked.length = 0;
    cached.clear();
    synth = 0;
  });

  it("keep=1: the line is stored ONCE (joined audio + its envelope, no clip rows), with no expiry", async () => {
    const r = await tts("&keep=1");
    expect(r.status).toBe(200);
    expect(r.headers.get("x-tts-stored")).toBe("1");
    expect(synth).toBeGreaterThan(0);
    expect(puts).toHaveLength(2);
    expect(puts.every((p) => p.ttlSec === undefined)).toBe(true);
    expect(puts.filter((p) => p.key.endsWith(":env"))).toHaveLength(1);
  });

  it("without keep: the 60-day TTL stays", async () => {
    await tts();
    expect(puts).toHaveLength(2);
    expect(puts.every((p) => p.ttlSec === 60 * 60 * 24 * 60)).toBe(true);
  });

  it("keep never changes the cache keys", async () => {
    await tts("&check=1");
    const plain = [...looked];
    looked.length = 0;
    await tts("&check=1&keep=1");
    expect(looked).toEqual(plain);
    expect(plain.length).toBeGreaterThan(0);
  });

  it("persist=1: clears the expiry of what is cached and never synthesizes (0 credits), even for an uncached line", async () => {
    await tts("&check=1"); // learn the keys
    const [segKey, ...clipKeys] = looked;
    cached.add(segKey);
    clipKeys.forEach((k) => cached.add(k));
    const r = await tts("&keep=1&check=1&persist=1");
    const body = (await r.json()) as { persisted: boolean; clips: number; of: number };
    expect(body.persisted).toBe(true);
    expect(body.clips).toBe(body.of);
    expect(persisted).toContain(segKey);
    expect(persisted).toContain(segKey + ":env");
    expect(synth).toBe(0);
    expect(puts).toEqual([]);
    // nothing cached at all → nothing generated either
    cached.clear();
    const none = (await (await tts("&keep=1&persist=1")).json()) as { persisted: boolean };
    expect(none.persisted).toBe(false);
    expect(synth).toBe(0);
  });

  it("persist agrees with check=1: a line stored only as clips (no joined entry) is reported kept and its clips persisted", async () => {
    await tts("&check=1");
    const [segKey, ...clipKeys] = looked;
    expect(clipKeys.length).toBeGreaterThan(0);
    clipKeys.forEach((k) => cached.add(k)); // joined line too big to store (> MAX_STORE_BYTES): clips only
    cached.add(segKey + ":env");
    const check = (await (await tts("&check=1")).json()) as { cached: boolean };
    expect(check.cached).toBe(true); // what the dry run sees …
    persisted.length = 0;
    const r = (await (await tts("&keep=1&check=1&persist=1")).json()) as { persisted: boolean; seg: boolean; env: boolean; clips: number; of: number };
    expect(r).toMatchObject({ persisted: true, seg: false, env: true }); // … persist reports the same
    expect(r.clips).toBe(r.of);
    for (const k of [...clipKeys, segKey + ":env"]) expect(persisted).toContain(k);
    expect(synth).toBe(0);
    // one clip missing: neither check nor persist call it cached
    cached.delete(clipKeys[0]);
    expect(((await (await tts("&check=1")).json()) as { cached: boolean }).cached).toBe(false);
    expect(((await (await tts("&keep=1&check=1&persist=1")).json()) as { persisted: boolean }).persisted).toBe(false);
  });

  it("a keep=1 cache hit makes the old (TTL) entry permanent without rewriting it", async () => {
    await tts("&check=1");
    const segKey = looked[0];
    cached.add(segKey);
    const r = await tts("&keep=1");
    expect(r.headers.get("x-tts-cache")).toBe("hit");
    await new Promise((res) => setTimeout(res, 0));
    expect(persisted).toContain(segKey);
    expect(puts.filter((p) => p.key === segKey)).toEqual([]);
    expect(synth).toBe(0);
  });
});

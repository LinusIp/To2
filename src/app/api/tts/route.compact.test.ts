// Compact TTS storage (D1 hit its 500 MB free-plan limit): lines stored ONCE, µ-law 16 kHz, served as PCM; failed
// writes reported (x-tts-stored: 0 + credits log); old rows read unchanged and migrated with 0 credits.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { compactWav, isCompact } from "@/lib/ai/audioCompact";
import { parseWav } from "@/lib/audio/wav";

const rows = new Map<string, { value: ArrayBuffer | string; ttlSec?: number }>();
const deleted: string[] = [];
const logged: { source: string; text?: string }[] = [];
let synth = 0;
let failWrites = false;

/** VoiceLab-like 24 kHz 16-bit mono WAV with a tone */
function wav24(ms = 400, hz = 300) {
  const sr = 24000;
  const n = Math.round((sr * ms) / 1000);
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const s = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF");
  b.setUint32(4, 36 + n * 2, true);
  s(8, "WAVE");
  s(12, "fmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, sr, true);
  b.setUint32(28, sr * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  s(36, "data");
  b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round(8000 * Math.sin((2 * Math.PI * hz * i) / sr)), true);
  return b.buffer;
}
const bytesOf = (v: ArrayBuffer | string) => (typeof v === "string" ? new TextEncoder().encode(v).length : Math.ceil(v.byteLength / 3) * 4);

vi.mock("@/lib/env", () => ({ getEnv: () => ({}), isMock: () => false }));
vi.mock("@/lib/server/exists", () => ({ cachedExists: async (k: string) => rows.has(k) }));
vi.mock("@/lib/server/store", () => ({
  storeGetText: async (k: string) => {
    const r = rows.get(k);
    return r && typeof r.value === "string" ? r.value : null;
  },
  storeGetBytes: async (k: string) => {
    const r = rows.get(k);
    return r && typeof r.value !== "string" ? { bytes: r.value, mime: "audio/wav" } : null;
  },
  storePut: async (key: string, value: ArrayBuffer | string, o: { ttlSec?: number } = {}) => {
    if (failWrites) return false;
    rows.set(key, { value, ttlSec: o.ttlSec });
    return true;
  },
  storePersist: async (key: string) => {
    const r = rows.get(key);
    if (!r) return "absent";
    r.ttlSec = undefined;
    return "kept";
  },
  storeDelete: async (key: string) => void (deleted.push(key), rows.delete(key)),
}));
vi.mock("@/lib/server/credits", () => ({
  HARD_CAP: 1e9,
  creditsFor: (_m: string, c: number) => c,
  dayOf: () => "d",
  logCredits: async (e: { source: string; text?: string }) => void logged.push(e),
  todayCredits: async () => 0,
  warnCapFor: () => 1e9,
}));
vi.mock("@/lib/server/session", () => ({ clientKey: () => "t", rateLimit: async () => true, userIdFor: async () => null }));
vi.mock("next/server", () => ({ after: (p: Promise<unknown>) => void p }));
vi.mock("@/lib/ai", () => ({
  getAI: () => ({ mock: false, tts: { synthesize: async () => (synth++, { audio: wav24(), mime: "audio/wav" }) } }),
  voiceIdFor: (v: string) => `voice_${v}`,
}));

const { GET } = await import("./route");
const TEXT = "Salom! Bugun o'rganamiz. Keling, boshlaymiz.";
const get = (extra = "") => GET(new Request(`http://x/api/tts?voice=lola&emotion=happy&text=${encodeURIComponent(TEXT)}${extra}`));
const audioRows = () => [...rows.entries()].filter(([k, r]) => !k.endsWith(":env") && typeof r.value !== "string");
const keys = async () => {
  // the line's seg key + clip keys, as check=1 looks them up (cachedExists order)
  const seen: string[] = [];
  const spy = await import("@/lib/server/exists");
  const orig = spy.cachedExists;
  vi.spyOn(spy, "cachedExists").mockImplementation(async (k: string) => (seen.push(k), orig(k)));
  await get("&check=1");
  vi.mocked(spy.cachedExists).mockRestore();
  return { seg: seen[0], clips: seen.slice(1) };
};

describe("/api/tts compact storage", () => {
  beforeEach(() => {
    rows.clear();
    deleted.length = 0;
    logged.length = 0;
    synth = 0;
    failWrites = false;
  });

  it("a new line is stored ONCE, compact (µ-law 16 kHz), and served as 16-bit PCM with x-tts-stored: 1", async () => {
    const r = await get("&keep=1");
    expect(r.status).toBe(200);
    expect(r.headers.get("x-tts-stored")).toBe("1");
    const served = await r.arrayBuffer();
    const p = parseWav(served);
    expect([p.sampleRate, p.bits, p.channels]).toEqual([16000, 16, 1]);
    const audio = audioRows();
    expect(audio).toHaveLength(1); // the joined line only: no clip rows
    expect(isCompact(audio[0][1].value as ArrayBuffer)).toBe(true);
    // the same duration as VoiceLab's 24 kHz 16-bit PCM, stored as base64, would take ×3
    const secs = p.data.byteLength / (16000 * 2);
    const pcm24Stored = Math.ceil((secs * 24000 * 2 + 44) / 3) * 4;
    expect(Number(r.headers.get("x-tts-bytes"))).toBeLessThan(pcm24Stored / 2.5);
  });

  it("a failed write is loud: x-tts-stored: 0 and an 'unstored' row in the credits log", async () => {
    failWrites = true;
    const r = await get("&keep=1");
    expect(r.status).toBe(200); // the learner still hears it this time
    expect(r.headers.get("x-tts-stored")).toBe("0");
    expect(logged.some((l) => l.source === "unstored" && l.text?.includes("UNSTORED"))).toBe(true);
  });

  it("old rows read unchanged: a 24 kHz PCM joined row is served as is; old 24 kHz clips join with new ones", async () => {
    const k = await keys();
    rows.set(k.seg, { value: wav24(900) });
    const hit = await get();
    expect(hit.headers.get("x-tts-cache")).toBe("hit");
    expect(parseWav(await hit.arrayBuffer()).sampleRate).toBe(24000);
    rows.clear();
    // only the first clip is an old (PCM 24 kHz) row; the rest are synthesized: no "mixed formats"
    rows.set(k.clips[0], { value: wav24(500) });
    const r = await get("&keep=1");
    expect(r.headers.get("x-tts-cache")).toBe("partial");
    expect(r.headers.get("x-tts-stored")).toBe("1");
    expect(deleted).toContain(k.clips[0]); // the line is stored once: its old clip row goes
  });

  it("migration (persist=1&compact=1, 0 credits): an old PCM row becomes compact and permanent, smaller", async () => {
    const k = await keys();
    rows.set(k.seg, { value: wav24(4800), ttlSec: 999 });
    rows.set(k.seg + ":env", { value: "AAAA", ttlSec: 999 });
    const body = (await (await get("&keep=1&check=1&persist=1&compact=1")).json()) as { persisted: boolean; state: string; before: number; after: number };
    expect(body).toMatchObject({ persisted: true, state: "migrated" });
    expect(body.after).toBeLessThan(body.before / 2.5);
    expect(isCompact(rows.get(k.seg)!.value as ArrayBuffer)).toBe(true);
    expect(rows.get(k.seg)!.ttlSec).toBeUndefined();
    expect(rows.get(k.seg + ":env")!.ttlSec).toBeUndefined();
    expect(synth).toBe(0);
    // run again: already compact → just kept
    const again = (await (await get("&keep=1&check=1&persist=1&compact=1")).json()) as { state: string };
    expect(again.state).toBe("compact");
  });

  it("migration: a line with only old clip rows gets its joined compact row and loses the clips; nothing cached → not persisted", async () => {
    const k = await keys();
    for (const c of k.clips) rows.set(c, { value: wav24(700) });
    const before = audioRows().reduce((n, [, r]) => n + bytesOf(r.value), 0);
    const body = (await (await get("&keep=1&check=1&persist=1&compact=1")).json()) as { state: string; persisted: boolean };
    expect(body).toMatchObject({ persisted: true, state: "joined" });
    const left = audioRows();
    expect(left.map(([key]) => key)).toEqual([k.seg]);
    // smaller than the old clips even though the joined line also holds the pauses between them
    expect(bytesOf(left[0][1].value)).toBeLessThan(before / 1.5);
    expect(synth).toBe(0);
    rows.clear();
    const none = (await (await get("&keep=1&check=1&persist=1&compact=1")).json()) as { state: string; persisted: boolean };
    expect(none).toMatchObject({ persisted: false, state: "missing" });
  });

  it("the dry run estimates the stored size of an uncached line", async () => {
    const c = (await (await get("&check=1")).json()) as { cached: boolean; estBytes: number };
    expect(c.cached).toBe(false);
    expect(c.estBytes).toBeGreaterThan(20_000);
    expect(c.estBytes).toBeLessThan(150_000);
  });

  it("compactWav output is what is stored (sanity)", () => {
    expect(isCompact(compactWav(wav24()))).toBe(true);
  });
});

// R2 → D1 fallback for cached TTS audio. All audio bought before R2 lives in D1 (kv_store, base64); once `env.AUDIO`
// is bound, a read / exists / delete must still find it there, or every line is bought again from the TTS provider.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "@/lib/env";

/** fake D1 kv_store (through the store.ts API): key → bytes + expiry flag */
const d1 = new Map<string, { bytes: ArrayBuffer; mime: string; expires: boolean }>();
const d1Calls: string[] = [];

vi.mock("@/lib/server/store", () => ({
  storeGetText: async () => null,
  storeGetBytes: async (k: string) => {
    d1Calls.push("get:" + k);
    const r = d1.get(k);
    return r ? { bytes: r.bytes, mime: r.mime } : null;
  },
  storePut: async (k: string, v: ArrayBuffer, o: { mime?: string; ttlSec?: number } = {}) => {
    d1Calls.push("put:" + k);
    d1.set(k, { bytes: v, mime: o.mime ?? "application/octet-stream", expires: !!o.ttlSec });
    return true;
  },
  storePersist: async (k: string) => {
    d1Calls.push("persist:" + k);
    const r = d1.get(k);
    if (!r) return "absent";
    r.expires = false;
    return "kept";
  },
  storeDelete: async (k: string) => {
    d1Calls.push("delete:" + k);
    d1.delete(k);
  },
}));

const { getStoredAudio, getCachedAudio, persistCached, deleteCached, putCachedAudio } = await import("./audioCache");

/** fake R2 bucket: only what audioCache uses (get / head / put / delete) */
function fakeR2(opts: { failPut?: boolean; failGet?: boolean } = {}) {
  const objects = new Map<string, { bytes: ArrayBuffer; type?: string }>();
  const calls: string[] = [];
  const bucket = {
    async get(k: string) {
      calls.push("get:" + k);
      if (opts.failGet) throw new Error("r2 down");
      const o = objects.get(k);
      return o ? { arrayBuffer: async () => o.bytes, httpMetadata: { contentType: o.type } } : null;
    },
    async head(k: string) {
      calls.push("head:" + k);
      if (opts.failGet) throw new Error("r2 down");
      return objects.has(k) ? {} : null;
    },
    async put(k: string, v: ArrayBuffer, o?: { httpMetadata?: { contentType?: string } }) {
      calls.push("put:" + k);
      if (opts.failPut) throw new Error("r2 write failed");
      objects.set(k, { bytes: v, type: o?.httpMetadata?.contentType });
      return {};
    },
    async delete(k: string) {
      calls.push("delete:" + k);
      objects.delete(k);
    },
  };
  return { bucket, objects, calls };
}

const envWith = (r2?: ReturnType<typeof fakeR2>) => ({ AUDIO: r2?.bucket }) as unknown as AppEnv;
const bytes = (...b: number[]) => new Uint8Array(b).buffer;
const arr = (b: ArrayBuffer) => [...new Uint8Array(b)];

/** a tiny valid 16-bit mono WAV (compactWav / expandWav parse it) */
function wav(ms = 50) {
  const sr = 16000;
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
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round(Math.sin(i / 5) * 8000), true);
  return b.buffer;
}

beforeEach(() => {
  d1.clear();
  d1Calls.length = 0;
});

describe("getStoredAudio: R2 first, then D1", () => {
  it("R2 hit: served from R2, D1 is not read", async () => {
    const r2 = fakeR2();
    r2.objects.set("tts/a", { bytes: bytes(1, 2, 3), type: "audio/wav" });
    const r = await getStoredAudio(envWith(r2), "tts/a");
    expect(arr(r!.audio)).toEqual([1, 2, 3]);
    expect(r!.mime).toBe("audio/wav");
    expect(d1Calls).toEqual([]);
  });

  it("R2 miss → D1 hit: served from D1 and copied into R2 (D1 row kept)", async () => {
    const r2 = fakeR2();
    d1.set("tts/b", { bytes: bytes(4, 5), mime: "audio/wav", expires: false });
    const r = await getStoredAudio(envWith(r2), "tts/b");
    expect(arr(r!.audio)).toEqual([4, 5]);
    expect(r2.calls).toEqual(["get:tts/b", "put:tts/b"]);
    expect(arr(r2.objects.get("tts/b")!.bytes)).toEqual([4, 5]);
    expect(r2.objects.get("tts/b")!.type).toBe("audio/wav");
    expect(d1.has("tts/b")).toBe(true);
    // the next read is an R2 hit
    d1Calls.length = 0;
    await getStoredAudio(envWith(r2), "tts/b");
    expect(d1Calls).toEqual([]);
  });

  it("R2 miss → D1 hit still serves when the copy into R2 fails", async () => {
    const r2 = fakeR2({ failPut: true });
    d1.set("tts/c", { bytes: bytes(7), mime: "audio/wav", expires: true });
    const r = await getStoredAudio(envWith(r2), "tts/c");
    expect(arr(r!.audio)).toEqual([7]);
  });

  it("R2 read error → falls back to D1", async () => {
    const r2 = fakeR2({ failGet: true });
    d1.set("tts/e", { bytes: bytes(9), mime: "audio/wav", expires: false });
    expect(arr((await getStoredAudio(envWith(r2), "tts/e"))!.audio)).toEqual([9]);
  });

  it("both miss → null, nothing written", async () => {
    const r2 = fakeR2();
    expect(await getStoredAudio(envWith(r2), "tts/none")).toBeNull();
    expect(r2.calls).toEqual(["get:tts/none"]);
    expect(d1Calls).toEqual(["get:tts/none"]);
  });

  it("no R2 bound → D1 only (unchanged behaviour)", async () => {
    d1.set("tts/d", { bytes: bytes(8), mime: "", expires: false });
    const r = await getStoredAudio(envWith(), "tts/d");
    expect(arr(r!.audio)).toEqual([8]);
    expect(r!.mime).toBe("audio/wav");
    expect(await getStoredAudio(envWith(), "tts/x")).toBeNull();
  });

  it("getCachedAudio serves a D1-only compact row while R2 is bound (no re-buy)", async () => {
    const r2 = fakeR2();
    const put = await putCachedAudio(envWith(), "tts/w", wav(), "audio/wav"); // stored in D1 (R2 unbound then)
    expect(put.stored).toBe(true);
    const r = await getCachedAudio(envWith(r2), "tts/w");
    expect(r).not.toBeNull();
    expect(r!.audio.byteLength).toBe(put.served.byteLength);
  });
});

describe("persistCached (exists + keep): R2 OR D1", () => {
  it("in R2 → true, D1 not touched", async () => {
    const r2 = fakeR2();
    r2.objects.set("tts/a", { bytes: bytes(1) });
    expect(await persistCached(envWith(r2), "tts/a")).toBe(true);
    expect(d1Calls).toEqual([]);
  });

  it("only in D1 (R2 bound) → true, the D1 row is made permanent", async () => {
    const r2 = fakeR2();
    d1.set("tts/b", { bytes: bytes(2), mime: "audio/wav", expires: true });
    expect(await persistCached(envWith(r2), "tts/b")).toBe(true);
    expect(d1.get("tts/b")!.expires).toBe(false);
  });

  it("R2 head error → still finds the D1 row", async () => {
    const r2 = fakeR2({ failGet: true });
    d1.set("tts/c", { bytes: bytes(3), mime: "audio/wav", expires: true });
    expect(await persistCached(envWith(r2), "tts/c")).toBe(true);
  });

  it("in neither → false, nothing written", async () => {
    const r2 = fakeR2();
    expect(await persistCached(envWith(r2), "tts/none")).toBe(false);
    expect(r2.calls).toEqual(["head:tts/none"]);
    expect(d1Calls.filter((c) => c.startsWith("put:"))).toEqual([]);
  });

  it("text values (lip-sync envelope) never look in R2", async () => {
    const r2 = fakeR2();
    await persistCached(envWith(r2), "tts/a:env", true);
    expect(r2.calls).toEqual([]);
  });

  it("no R2 bound → D1 only (unchanged behaviour)", async () => {
    d1.set("tts/d", { bytes: bytes(4), mime: "audio/wav", expires: true });
    expect(await persistCached(envWith(), "tts/d")).toBe(true);
    expect(d1.get("tts/d")!.expires).toBe(false);
    expect(await persistCached(envWith(), "tts/none")).toBe(false);
  });
});

describe("deleteCached: both stores", () => {
  it("R2 bound → deletes from R2 AND D1", async () => {
    const r2 = fakeR2();
    r2.objects.set("tts/a", { bytes: bytes(1) });
    d1.set("tts/a", { bytes: bytes(1), mime: "audio/wav", expires: true });
    d1.set("tts/b", { bytes: bytes(2), mime: "audio/wav", expires: true });
    await deleteCached(envWith(r2), ["tts/a", "tts/b"]);
    expect(r2.objects.size).toBe(0);
    expect(d1.size).toBe(0);
  });

  it("no R2 bound → D1 only (unchanged behaviour)", async () => {
    d1.set("tts/a", { bytes: bytes(1), mime: "audio/wav", expires: true });
    await deleteCached(envWith(), ["tts/a"]);
    expect(d1.size).toBe(0);
  });
});

describe("putCachedAudio: write path unchanged", () => {
  it("R2 bound → written to R2 only", async () => {
    const r2 = fakeR2();
    const r = await putCachedAudio(envWith(r2), "tts/p", wav(), "audio/wav");
    expect(r.stored).toBe(true);
    expect(r2.objects.has("tts/p")).toBe(true);
    expect(d1Calls).toEqual([]);
  });

  it("no R2 bound → written to D1 with the 60-day TTL (keep = no expiry)", async () => {
    await putCachedAudio(envWith(), "tts/q", wav(), "audio/wav");
    await putCachedAudio(envWith(), "tts/k", wav(), "audio/wav", { keep: true });
    expect(d1.get("tts/q")!.expires).toBe(true);
    expect(d1.get("tts/k")!.expires).toBe(false);
  });
});

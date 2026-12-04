// TTS audio cache keyed by sha256(voiceId + text). Stored through src/lib/server/store.ts:
// D1 for writes (KV's 1,000 writes/day ran out), D1 then KV for reads (older entries live in KV).
// R2 would be the natural home (not enabled on the hackathon account — see REPORT.md).
// R2-SAFE: once `env.AUDIO` is bound, new writes go to R2, but every read / exists / delete still looks in D1 too
// (R2 first, then D1): all audio paid for before R2 lives in D1 and must never look missing (= bought again).
// A D1 hit while R2 is bound is copied into R2 (best effort); the D1 row is left untouched (removed later, by hand).
//
// Storage is COMPACT (audioCompact.ts): mono 16 kHz 8-bit µ-law, ≈ ⅓ of VoiceLab's 24 kHz 16-bit PCM (production D1
// hit its 500 MB free-plan limit, Dec 2026). Reads expand it back to 16-bit PCM WAV, so every browser plays it and the
// lip-sync envelope is computed from exactly what is served. Old PCM rows read unchanged (backward compatible).
// Writes report whether they were stored: a failed write must never be silent (credits are spent on that audio).
import type { AppEnv } from "@/lib/env";
import { storeDelete, storeGetBytes, storeGetText, storePersist, storePut } from "@/lib/server/store";
import { MAX_STORE_BYTES } from "@/lib/server/bytes";
import { compactWav, expandWav, storedBytes } from "./audioCompact";

export async function audioKey(voiceId: string, text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(voiceId + text));
  return "tts/" + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The stored bytes as they are (compact or old PCM) — for migration. R2 first (when bound), then D1 (and old KV). */
export async function getStoredAudio(env: AppEnv, key: string): Promise<{ audio: ArrayBuffer; mime: string } | null> {
  if (env.AUDIO) {
    try {
      const o = await env.AUDIO.get(key);
      if (o) return { audio: await o.arrayBuffer(), mime: o.httpMetadata?.contentType ?? "audio/wav" };
    } catch (e) {
      console.warn("[tts] R2 read failed, trying D1", (e as Error).message);
    }
  }
  const r = await storeGetBytes(key);
  if (!r) return null;
  const out = { audio: r.bytes, mime: r.mime || "audio/wav" };
  if (env.AUDIO) await copyToR2(env.AUDIO, key, out.audio, out.mime);
  return out;
}

/** Best-effort copy of a D1 entry into R2 (same key, bytes as stored). Never throws; the D1 row stays. */
async function copyToR2(bucket: R2Bucket, key: string, audio: ArrayBuffer, mime: string): Promise<void> {
  try {
    await bucket.put(key, audio, { httpMetadata: { contentType: mime } });
  } catch (e) {
    console.warn("[tts] R2 copy failed", (e as Error).message);
  }
}

/** Cached audio, ready to serve: compact rows are expanded to 16-bit PCM WAV; old PCM rows come back unchanged. */
export async function getCachedAudio(env: AppEnv, key: string): Promise<{ audio: ArrayBuffer; mime: string } | null> {
  const r = await getStoredAudio(env, key);
  if (!r) return null;
  try {
    return { audio: expandWav(r.audio), mime: "audio/wav" };
  } catch {
    return r; // not a WAV we know: serve as stored
  }
}

/** cached TTS expires after this, unless it is kept (lesson script lines and fixed lines: `keep`) */
export const AUDIO_TTL_SEC = 60 * 60 * 24 * 60;
/** clips are only an insurance for a retry while their line is generated: short-lived, deleted once the line is stored */
export const CLIP_TTL_SEC = 60 * 60 * 24;

export interface PutResult {
  /** false = NOT stored (D1 full / write error / too big): the caller must report it, credits were spent */
  stored: boolean;
  /** bytes the row takes in D1 (base64), or the R2 object size */
  bytes: number;
  /** the audio as it will be served from the cache from now on (compact → expanded PCM) */
  served: ArrayBuffer;
}

/**
 * Store audio COMPACT. `keep`: never expires (lesson script lines are voiced once for everyone); else `ttlSec`
 * (default 60 days). The KEY is the same either way. Returns whether it was stored and its size.
 */
export async function putCachedAudio(env: AppEnv, key: string, audio: ArrayBuffer, mime: string, opts: { keep?: boolean; ttlSec?: number } = {}): Promise<PutResult> {
  let data = audio;
  let served = audio;
  let type = mime;
  try {
    data = compactWav(audio);
    served = expandWav(data);
    type = "audio/wav";
  } catch (e) {
    console.warn("[tts] compact failed, storing as is", (e as Error).message);
  }
  if (env.AUDIO) {
    try {
      await env.AUDIO.put(key, data, { httpMetadata: { contentType: type } });
      return { stored: true, bytes: data.byteLength, served };
    } catch (e) {
      console.warn("[tts] R2 write failed", (e as Error).message);
      return { stored: false, bytes: data.byteLength, served };
    }
  }
  // D1 rows hold up to 2 MB and audio is stored as base64 (×4/3)
  const bytes = storedBytes(data.byteLength);
  if (data.byteLength > MAX_STORE_BYTES) return { stored: false, bytes, served };
  const ok = await storePut(key, data, opts.keep ? { mime: type } : { mime: type, ttlSec: opts.ttlSec ?? AUDIO_TTL_SEC });
  return { stored: ok, bytes, served };
}

/** Drop cached entries (clips of a line once the joined line is stored: each line is stored ONCE) — from R2 (when
 * bound) AND D1, since an entry may live in either (or both, after a copy into R2). */
export async function deleteCached(env: AppEnv, keys: string[]): Promise<void> {
  for (const k of keys) {
    if (env.AUDIO) {
      try {
        await env.AUDIO.delete(k);
      } catch {
        /* best effort */
      }
    }
    try {
      await storeDelete(k);
    } catch {
      /* best effort */
    }
  }
}

/**
 * Make an already cached entry permanent, spending nothing: R2 objects don't expire; D1 rows get their expiry cleared
 * (no bytes rewritten); an old KV-only entry is copied without expiry (into R2 when bound, else D1). `text` = a text
 * value (the lip-sync envelope, always D1), else audio. Returns whether it is now kept (false = nothing cached).
 */
export async function persistCached(env: AppEnv, key: string, text = false): Promise<boolean> {
  if (env.AUDIO && !text) {
    try {
      if ((await env.AUDIO.head(key)) != null) return true;
    } catch (e) {
      console.warn("[tts] R2 head failed, trying D1", (e as Error).message);
    }
  }
  const r = await storePersist(key);
  if (r === "kept") return true;
  if (r === "error") return false;
  if (text) {
    const t = await storeGetText(key);
    return t != null && (await storePut(key, t));
  }
  const b = await storeGetBytes(key);
  if (!b) return false;
  let data = b.bytes;
  try {
    data = compactWav(b.bytes);
  } catch {
    /* keep as is */
  }
  if (env.AUDIO) {
    try {
      await env.AUDIO.put(key, data, { httpMetadata: { contentType: b.mime } });
      return true;
    } catch (e) {
      console.warn("[tts] R2 write failed", (e as Error).message);
      return false;
    }
  }
  return data.byteLength <= MAX_STORE_BYTES && (await storePut(key, data, { mime: b.mime }));
}

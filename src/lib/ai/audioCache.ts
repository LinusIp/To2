// TTS audio cache keyed by sha256(voiceId + text). Stored through src/lib/server/store.ts:
// D1 for writes (KV's 1,000 writes/day ran out), D1 then KV for reads (older entries live in KV).
// R2 would be the natural home (not enabled on the hackathon account — see REPORT.md).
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

/** The stored bytes as they are (compact or old PCM) — for migration. */
export async function getStoredAudio(env: AppEnv, key: string): Promise<{ audio: ArrayBuffer; mime: string } | null> {
  if (env.AUDIO) {
    const o = await env.AUDIO.get(key);
    if (!o) return null;
    return { audio: await o.arrayBuffer(), mime: o.httpMetadata?.contentType ?? "audio/wav" };
  }
  const r = await storeGetBytes(key);
  return r ? { audio: r.bytes, mime: r.mime || "audio/wav" } : null;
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

/** Drop cached entries (clips of a line once the joined line is stored: each line is stored ONCE). */
export async function deleteCached(env: AppEnv, keys: string[]): Promise<void> {
  for (const k of keys) {
    try {
      if (env.AUDIO) await env.AUDIO.delete(k);
      else await storeDelete(k);
    } catch {
      /* best effort */
    }
  }
}

/**
 * Make an already cached entry permanent, spending nothing: D1 rows get their expiry cleared (no bytes rewritten); an
 * old KV-only entry is copied into D1 without expiry. `text` = a text value (the lip-sync envelope), else audio.
 * Returns whether it is now kept (false = nothing cached under that key).
 */
export async function persistCached(env: AppEnv, key: string, text = false): Promise<boolean> {
  if (env.AUDIO && !text) return (await env.AUDIO.head(key)) != null; // R2 objects don't expire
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
  return data.byteLength <= MAX_STORE_BYTES && (await storePut(key, data, { mime: b.mime }));
}

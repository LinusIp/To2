// TTS audio cache keyed by sha256(voiceId + text). Stored through src/lib/server/store.ts:
// D1 for writes (KV's 1,000 writes/day ran out), D1 then KV for reads (older entries live in KV).
// R2 would be the natural home (not enabled on the hackathon account — see REPORT.md).
import type { AppEnv } from "@/lib/env";
import { storeGetBytes, storeGetText, storePersist, storePut } from "@/lib/server/store";
import { MAX_STORE_BYTES } from "@/lib/server/bytes";

export async function audioKey(voiceId: string, text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(voiceId + text));
  return "tts/" + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getCachedAudio(env: AppEnv, key: string): Promise<{ audio: ArrayBuffer; mime: string } | null> {
  if (env.AUDIO) {
    const o = await env.AUDIO.get(key);
    if (!o) return null;
    return { audio: await o.arrayBuffer(), mime: o.httpMetadata?.contentType ?? "audio/wav" };
  }
  const r = await storeGetBytes(key);
  return r ? { audio: r.bytes, mime: r.mime || "audio/wav" } : null;
}

/** cached TTS expires after this, unless it is kept (lesson script lines and fixed lines: `keep`) */
export const AUDIO_TTL_SEC = 60 * 60 * 24 * 60;

/** `keep`: never expires (lesson script lines are voiced once for everyone). The KEY is the same either way. */
export async function putCachedAudio(env: AppEnv, key: string, audio: ArrayBuffer, mime: string, opts: { keep?: boolean } = {}) {
  if (env.AUDIO) {
    await env.AUDIO.put(key, audio, { httpMetadata: { contentType: mime } });
    return;
  }
  // D1 rows hold up to 2 MB and audio is stored as base64 (×4/3); a joined segment WAV is ~0.2–0.8 MB.
  if (audio.byteLength > MAX_STORE_BYTES) return;
  await storePut(key, audio, opts.keep ? { mime } : { mime, ttlSec: AUDIO_TTL_SEC });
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
  return b != null && b.bytes.byteLength <= MAX_STORE_BYTES && (await storePut(key, b.bytes, { mime: b.mime }));
}

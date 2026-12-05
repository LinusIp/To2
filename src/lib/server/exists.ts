// Is a cached value there? Without reading it: decoding a WAV just to test for a hit costs CPU
// (Workers free plan ≈ 10 ms/request — see the base64 note in store.ts).
// Same order as the audio reads in src/lib/ai/audioCache.ts: R2 first (only when `env.AUDIO` is bound: once it is, new
// audio is written there), then D1 `kv_store`, then the old KV entries. Audio bought before R2 lives in D1 and must
// never look missing (= bought again). R2 isn't bound in production yet: then this goes straight to D1, as before.
import { getDb } from "@/db/client";
import { getEnv, type AppEnv } from "@/lib/env";

export async function cachedExists(key: string, env: AppEnv = getEnv()): Promise<boolean> {
  if (env.AUDIO) {
    try {
      // a HEAD: the object's metadata only, no body download
      if ((await env.AUDIO.head(key)) != null) return true;
    } catch {
      /* R2 down: fall through to D1 */
    }
  }
  try {
    await getDb();
    const r = await env.DB.prepare("SELECT 1 AS ok FROM kv_store WHERE key = ? AND typeof(value) <> 'blob' AND (expires_at IS NULL OR expires_at > ?)")
      .bind(key, Math.floor(Date.now() / 1000))
      .first<{ ok: number }>();
    if (r) return true;
  } catch {
    /* fall through to KV */
  }
  try {
    // older entries live in KV; a stream read doesn't buffer the value
    const v = await env.KV.get(key, "stream");
    if (v) {
      await v.cancel();
      return true;
    }
  } catch {
    /* treat as missing */
  }
  return false;
}

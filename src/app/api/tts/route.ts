// GET /api/tts?voice=<characterId|voice_…>&text=…&emotion=<emotion>&lead=1&wait=long → one WAV.
// Expressive speech without an emotion param: the text is split into clips (sentences, plus short
// interjections like "Voy,"), each clip is synthesized with its own speed (character base ×
// emotion) and, on lison-v2, an emotion tag; clips are joined with punctuation-sized silences.
// Every clip is cached in KV by sha256(voice + model + speed + text), so repeated phrases are
// instant and free; the joined WAV is cached too. 204 = no audio (mock / TTS down) → captions only.
//
// Latency: lison-v2 ("Expressive") takes ~7 s per clip (p90 11 s) vs ~0.7 s for lison v1. A live
// request waits at most V2_BUDGET_MS (11 s) for v2 (one retry on failure); if it isn't ready, that line
// is captions only (204) while v2 keeps generating in the background (after() → waitUntil) and is
// cached for the next time. A tutor never switches to v1 (one voice model per tutor, team rule).
//
// Budget: every synthesized clip is logged (credits_log, see /dev/credits). Over the warning cap
// (15,000 a day; 40,000 on the demo days 18–19 Nov) generation continues with a logged warning; over
// HARD_CAP (100,000 a day since 12 Dec) new uncached lines are captions only. Cached audio always plays. &check=1 = dry run:
// says whether the line is cached and what it would cost, without generating anything.
// &src=warm|… labels the spend (default: prefetch for wait=long, answer for lead=1, else live).
import { after } from "next/server";
import { getEnv } from "@/lib/env";
import { EXTRA_TUTOR_TTS, getAI, voiceIdFor } from "@/lib/ai";
import { AUDIO_TTL_SEC, audioKey, deleteCached, getCachedAudio, getStoredAudio, persistCached, putCachedAudio } from "@/lib/ai/audioCache";
import { compactWav, estimateStoredBytes, expandWav, isCompact } from "@/lib/ai/audioCompact";
import { ttsText } from "@/lib/ai/ttsText";
import { clipText, prosodyPlan, type ProsodyPlan, type TtsModel } from "@/lib/ai/prosody";
import { EMOTIONS, type Emotion } from "@/lib/ai/schema";
import { CHARACTER_BY_ID, DEFAULT_TTS, type CharacterId } from "@/config/characters";
import { joinWav } from "@/lib/audio/wav";
import { clientKey, rateLimit, userIdFor } from "@/lib/server/session";
import { HARD_CAP, creditsFor, dayOf, logCredits, todayCredits, warnCapFor } from "@/lib/server/credits";
import { cachedExists } from "@/lib/server/exists";
import { storeGetText, storePut } from "@/lib/server/store";
import { ENV_STEP_MS, computeEnvelope, encodeEnvelope } from "@/lib/audio/envelope";
import type { AppEnv } from "@/lib/env";
import type { TTS } from "@/lib/ai/types";

// v2 never finished under 4.8 s in our A/B (0/18 clips), so a live request only waits long enough
// for the all-clips-in-KV path; a miss goes straight to v1 (+ v2 in the background)
// a live line waits this long for v2 before showing captions only (v2 ~5–11 s per clip; cached: ~0.3 s)
const V2_BUDGET_MS = 11_000;
const V2_BUDGET_PREFETCH_MS = 45_000;

/**
 * Lip-sync envelope of exactly the audio we serve (one byte per 20 ms, see src/lib/audio/envelope.ts),
 * sent as the x-tts-env header. For cached segments it's stored next to the audio (envKey); the
 * v1 stand-ins get it computed on the fly.
 */
async function envelopeFor(audio: ArrayBuffer, envKey?: string, keep = false, fresh = false): Promise<{ env: string; stored: boolean }> {
  if (envKey && !fresh) {
    const s = await storeGetText(envKey);
    if (s) return { env: s, stored: true };
  }
  try {
    const e = encodeEnvelope(computeEnvelope(audio));
    const stored = envKey ? await storePut(envKey, e, keep ? {} : { ttlSec: AUDIO_TTL_SEC }) : true;
    return { env: e, stored };
  } catch {
    return { env: "", stored: false };
  }
}

/**
 * The audio response. `stored` (a freshly generated line): whether the line AND its envelope were stored — reported as
 * x-tts-stored: 1 / 0 so a warm-up stops at once instead of paying for audio the database can't keep. Cache hits: 1.
 */
const audioResponse = async (
  audio: ArrayBuffer,
  cache: string,
  info: { clips?: number; model?: string; final?: boolean; envKey?: string; keep?: boolean; stored?: boolean; bytes?: number } = {},
) => {
  const fresh = info.stored !== undefined;
  const e = await envelopeFor(audio, info.envKey, info.keep, fresh);
  const stored = fresh ? info.stored && e.stored : true;
  return new Response(audio, {
    headers: {
      "content-type": "audio/wav",
      "x-tts-env": e.env,
      "x-tts-env-step": String(ENV_STEP_MS),
      // a v1 stand-in must not stick in the browser cache: the expressive version is on its way
      "cache-control": info.final === false ? "no-store" : "public, max-age=31536000, immutable",
      "x-tts-cache": cache,
      "x-tts-stored": stored ? "1" : "0",
      ...(info.bytes ? { "x-tts-bytes": String(info.bytes) } : {}),
      ...(info.clips ? { "x-tts-clips": String(info.clips) } : {}),
      ...(info.model ? { "x-tts-model": info.model } : {}),
    },
  });
};

/** every clip in the one served form (16 kHz 16-bit PCM from the compact store), so old 24 kHz clip rows and fresh
 * VoiceLab clips join without "mixed formats"; re-compacting already-compact audio is exact (µ-law is idempotent) */
const servedForm = (a: ArrayBuffer) => {
  try {
    return expandWav(compactWav(a));
  } catch {
    return a;
  }
};

const clipKey = (voiceId: string, model: TtsModel, text: string, speed: number) => audioKey(voiceId, `clip|${model}|${speed}|${text}`);

/**
 * One clip, in the served form: an old clip row if there is one, else synthesized (logged in credits_log). Clips are
 * NOT written any more — each line is stored once, as its joined audio (D1 free-plan size); `memo` keeps the clips of
 * this request so the one retry doesn't pay for them again.
 */
async function clipAudio(env: AppEnv, tts: TTS, voiceId: string, model: TtsModel, text: string, speed: number, who: { tutor: string; source: string }, memo: Map<string, ArrayBuffer>) {
  const key = await clipKey(voiceId, model, text, speed);
  const had = memo.get(key);
  if (had) return { audio: had, cached: true, key };
  try {
    const hit = await getCachedAudio(env, key);
    if (hit) {
      const audio = servedForm(hit.audio);
      memo.set(key, audio);
      return { audio, cached: true, key };
    }
  } catch {
    /* treat as a miss */
  }
  const { audio } = await tts.synthesize(text, voiceId, { model, speed });
  await logCredits({ tutor: who.tutor, source: who.source, model, chars: text.length, text });
  const served = servedForm(audio);
  memo.set(key, served);
  return { audio: served, cached: false, key };
}

function join(plan: ProsodyPlan, clips: ArrayBuffer[]) {
  const parts: (ArrayBuffer | number)[] = [];
  if (plan.lead) parts.push(plan.lead);
  clips.forEach((a, i) => {
    parts.push(a);
    if (plan.clips[i].pauseAfter) parts.push(plan.clips[i].pauseAfter);
  });
  return joinWav(parts);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  // ‘ ’ ʻ ʼ → ' before the prosody plan and every cache key: a ‘ line and its ASCII twin are one cache entry
  const text = ttsText(url.searchParams.get("text") ?? "").slice(0, 600);
  const voice = url.searchParams.get("voice") ?? "blokbek";
  const em = url.searchParams.get("emotion") ?? "neutral";
  const emotion: Emotion = (EMOTIONS as readonly string[]).includes(em) ? (em as Emotion) : "neutral";
  const answerLead = url.searchParams.get("lead") === "1";
  const budget = url.searchParams.get("wait") === "long" ? V2_BUDGET_PREFETCH_MS : V2_BUDGET_MS;
  const source = (url.searchParams.get("src") ?? (url.searchParams.get("wait") === "long" ? "prefetch" : answerLead ? "answer" : "live")).slice(0, 20);
  // keep=1: a lesson SCRIPT line (or a fixed runner line) — voiced once for everyone, so its audio and lip-sync
  // envelope never expire. Free-form answers keep the 60-day TTL. It never changes the cache key.
  const keep = url.searchParams.get("keep") === "1";
  // persist=1: only make what is already cached for this line permanent; never generates, 0 credits
  const persistOnly = url.searchParams.get("persist") === "1";
  if (!text) return new Response(null, { status: 204 });

  const env = getEnv();
  const voiceId = voiceIdFor(voice, env);
  const cfg = CHARACTER_BY_ID[voice as CharacterId]?.tts ?? EXTRA_TUTOR_TTS[voice] ?? DEFAULT_TTS;
  const model = cfg.model as TtsModel;
  const plan = prosodyPlan(text, emotion, model, cfg.speed, { answerLead });

  // whole-segment cache (fast path)
  const segKey = await audioKey(voiceId, `seg2|${model}|${cfg.speed}|${emotion}|${answerLead ? 1 : 0}|${text}`);
  const dryRun = url.searchParams.get("check") === "1";
  // compact=1 (with persist=1): move this line to the compact store with no re-synthesis (0 credits): an old PCM joined
  // row is re-stored compact; a line with only clip rows gets its joined row; then its clip rows are deleted
  const migrate = url.searchParams.get("compact") === "1";
  if (persistOnly && migrate) {
    const clipKeys = await Promise.all(plan.clips.map((c) => clipKey(voiceId, model, clipText(c), c.speed)));
    const raw = await getStoredAudio(env, segKey).catch(() => null);
    let before = 0;
    let after = 0;
    let state: "compact" | "migrated" | "joined" | "missing" | "failed" = "missing";
    let audio: ArrayBuffer | null = null;
    if (raw && isCompact(raw.audio)) {
      state = (await persistCached(env, segKey)) ? "compact" : "failed";
      await persistCached(env, segKey + ":env", true);
    }
    else if (raw) {
      before = Math.ceil(raw.audio.byteLength / 3) * 4;
      audio = raw.audio;
    } else {
      const clips = await Promise.all(clipKeys.map((k) => getCachedAudio(env, k).catch(() => null)));
      if (clips.length && clips.every(Boolean)) {
        before = clips.reduce((n, c) => n + Math.ceil(c!.audio.byteLength / 3) * 4, 0);
        audio = join(plan, clips.map((c) => servedForm(c!.audio)));
      }
    }
    if (audio) {
      const put = await putCachedAudio(env, segKey, audio, "audio/wav", { keep: true });
      const e = put.stored ? await envelopeFor(put.served, segKey + ":env", true, true) : { stored: false };
      after = put.bytes;
      state = put.stored && e.stored ? (raw ? "migrated" : "joined") : "failed";
    }
    if (state === "compact" || state === "migrated" || state === "joined") await deleteCached(env, clipKeys);
    return Response.json({ persisted: state !== "missing" && state !== "failed", state, before, after, model }, { headers: { "cache-control": "no-store" } });
  }
  if (persistOnly) {
    // A line counts as cached exactly as check=1 counts it: its joined audio OR every one of its clips. Long lines
    // often have NO joined entry (a joined WAV over MAX_STORE_BYTES is never stored; lines finished in the background
    // may only have their clips), so the clips and the envelope are made permanent on their own, whatever `seg` is.
    const seg = await persistCached(env, segKey);
    const envKept = await persistCached(env, segKey + ":env", true);
    let clips = 0;
    for (const c of plan.clips) if (await persistCached(env, await clipKey(voiceId, model, clipText(c), c.speed))) clips++;
    const allClips = plan.clips.length > 0 && clips === plan.clips.length;
    return Response.json({ persisted: seg || allClips, seg, env: envKept, clips, of: plan.clips.length, model }, { headers: { "cache-control": "no-store" } });
  }
  if (dryRun && (await cachedExists(segKey))) {
    return Response.json({ cached: true, clips: plan.clips.length, missingClips: 0, chars: 0, credits: 0, model }, { headers: { "cache-control": "no-store" } });
  }
  try {
    const cached = dryRun ? null : await getCachedAudio(env, segKey);
    if (cached) {
      // a kept line cached before keep existed: make it (and its envelope) permanent now, no bytes rewritten
      if (keep) after(Promise.all([persistCached(env, segKey), persistCached(env, segKey + ":env", true)]).catch(() => {}));
      return audioResponse(cached.audio, "hit", { model, envKey: segKey + ":env", keep });
    }
  } catch (e) {
    console.warn("[tts] cache read failed", (e as Error).message);
  }

  // the joined segment wasn't cached: which clips are?
  const v2Keys = await Promise.all(plan.clips.map((c) => clipKey(voiceId, model, clipText(c), c.speed)));
  const missing: number[] = [];
  for (let i = 0; i < v2Keys.length; i++) {
    if (!(await cachedExists(v2Keys[i]))) missing.push(i);
  }

  // dry run: is it cached, and what would generating it cost?
  if (dryRun) {
    const chars = missing.reduce((n, i) => n + clipText(plan.clips[i]).length, 0);
    const all = plan.clips.reduce((n, c) => n + clipText(c).length, 0);
    return Response.json(
      { cached: missing.length === 0, clips: plan.clips.length, missingClips: missing.length, chars, credits: creditsFor(model, chars), model, estBytes: missing.length ? estimateStoredBytes(all) : 0 },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const ai = getAI(env);
  if (ai.mock) return new Response(null, { status: 204 });
  if (!(await rateLimit(`tts:${clientKey(req, await userIdFor(req))}`, 60))) return new Response(null, { status: 204 });

  // One voice model per tutor, always (team rule, 18 Nov): never a v1 stand-in for a v2 tutor.
  const who = { tutor: voice.startsWith("voice_") ? "other" : voice, source };
  const captionsOnly = (why: string) => new Response(null, { status: 204, headers: { "x-tts-error": why, "x-tts-cache": why } });
  // budget: over the warning cap keep generating (log a warning); over the hard cap: captions only
  if (missing.length > 0) {
    const spent = await todayCredits();
    if (spent >= HARD_CAP) {
      console.warn(`[tts] daily spend ${spent} ≥ hard cap ${HARD_CAP}: captions only`);
      return captionsOnly("budget");
    }
    if (spent >= warnCapFor(dayOf())) console.warn(`[tts] daily spend ${spent} over the warning cap ${warnCapFor(dayOf())} — still generating (v2)`);
  }

  // the expressive version, stored ONCE (the joined line, compact) as it completes; one retry if VoiceLab fails
  const memo = new Map<string, ArrayBuffer>();
  const makeFull = () =>
    Promise.all(plan.clips.map((c) => clipAudio(env, ai.tts, voiceId, model, clipText(c), c.speed, who, memo))).then(async (r) => {
      const joined = join(plan, r.map((x) => x.audio));
      const put = await putCachedAudio(env, segKey, joined, "audio/wav", { keep }).catch((e) => {
        console.warn("[tts] cache write failed", (e as Error).message);
        return { stored: false, bytes: 0, served: joined };
      });
      if (put.stored) {
        // old clip rows of this line are no longer needed: the line is stored once
        if (r.some((x) => x.cached)) await deleteCached(env, r.map((x) => x.key));
      } else {
        // never silent: the audio was paid for but can't be kept (D1 full, write error, too big)
        console.error(`[tts] NOT STORED (${put.bytes} B): ${text.slice(0, 60)}`);
        await logCredits({ tutor: who.tutor, source: "unstored", model, chars: 0, text: `UNSTORED ${put.bytes}B ${text}` });
      }
      return { audio: put.served, fromCache: r.filter((x) => x.cached).length, stored: put.stored, bytes: put.bytes };
    });
  const full = makeFull().catch((e) => {
    console.warn("[tts] v2 failed, retrying once:", (e as Error).message);
    return makeFull();
  });

  try {
    const timeout = new Promise<null>((res) => setTimeout(() => res(null), budget));
    const r = await Promise.race([full, timeout]);
    if (r)
      return audioResponse(r.audio, r.fromCache === plan.clips.length ? "clips" : r.fromCache ? "partial" : "miss", {
        clips: plan.clips.length,
        model,
        envKey: segKey + ":env",
        keep,
        stored: r.stored,
        bytes: r.bytes,
      });
    // not ready in time: this line shows captions only (the mouth still moves); v2 finishes in the
    // background (with its retry) and is cached, so the next time the line plays it has the voice
    after(full.catch((e) => console.warn("[tts] background v2 failed after retry", (e as Error).message)));
    return captionsOnly("v2-pending");
  } catch (e) {
    console.error("[tts] v2 failed after retry:", (e as Error).message);
    return captionsOnly("v2-failed");
  }
}

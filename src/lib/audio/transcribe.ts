// The browser side of /api/stt: one recording → { ok, text } or a reason the screens can say in Uzbek.
// A client time limit (STT_CLIENT_TIMEOUT_MS) aborts a request that hangs, so the lesson never sits on
// "Tushunyapman…" for the ~40 s the server could otherwise spend waiting on VoiceLab.
import type { Recording } from "./recorder";

export const STT_CLIENT_TIMEOUT_MS = 15_000;

/** empty: nothing usable heard · timeout: no answer in time · busy: rate limited (429) · offline · failed: any other */
export type SttFailure = "empty" | "timeout" | "busy" | "offline" | "failed";
export type SttResult = { ok: true; text: string } | { ok: false; reason: SttFailure };

export interface TranscribeOpts {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** an outside abort (the screen was left): resolves { ok: false, reason: "failed" } */
  signal?: AbortSignal;
  /** file name before the extension ("talk" → talk.webm / talk.m4a) */
  name?: string;
  online?: () => boolean;
}

export async function transcribe(rec: Pick<Recording, "blob"> & Partial<Pick<Recording, "ext">>, o: TranscribeOpts = {}): Promise<SttResult> {
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, o.timeoutMs ?? STT_CLIENT_TIMEOUT_MS);
  const outer = () => ctl.abort();
  o.signal?.addEventListener("abort", outer, { once: true });
  const online = o.online ?? (() => typeof navigator === "undefined" || navigator.onLine !== false);
  try {
    const fd = new FormData();
    fd.append("audio", rec.blob, `${o.name ?? "talk"}.${rec.ext ?? "webm"}`);
    const r = await (o.fetchImpl ?? fetch)("/api/stt", { method: "POST", body: fd, signal: ctl.signal });
    if (r.status === 429) return { ok: false, reason: "busy" };
    if (!r.ok) return { ok: false, reason: "failed" };
    const j = (await r.json()) as { text?: unknown };
    const text = typeof j.text === "string" ? j.text.trim() : "";
    return text ? { ok: true, text } : { ok: false, reason: "empty" };
  } catch {
    if (timedOut) return { ok: false, reason: "timeout" };
    if (o.signal?.aborted) return { ok: false, reason: "failed" };
    return { ok: false, reason: online() ? "failed" : "offline" };
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener("abort", outer);
  }
}

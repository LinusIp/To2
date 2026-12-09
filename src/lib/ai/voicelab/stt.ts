// VoiceLab STT: POST /v1/stt multipart (audio, language) → 202 job → poll /v1/stt/transcriptions/{id}.
// The whole call has one budget (STT_BUDGET_MS, under the browser's 15 s limit in src/lib/audio/transcribe.ts), so a
// slow job ends here with an error the screen can show — never a request the learner waits ~40 s on.
import type { STT } from "../types";
import { sleep, vlFetch, type VoiceLabConfig } from "./client";
import { audioExt } from "@/lib/audio/mime";

/** submit + polling together (a short clip normally takes ~2.5 s) */
export const STT_BUDGET_MS = 12_000;
const SUBMIT_TIMEOUT_MS = 8_000;

export function voicelabSTT(cfg: VoiceLabConfig): STT {
  return {
    async transcribe(audio, mime) {
      const deadline = Date.now() + STT_BUDGET_MS;
      const fd = new FormData();
      fd.append("audio", new Blob([audio], { type: mime || "audio/webm" }), `q.${audioExt(mime || "audio/webm")}`);
      fd.append("language", cfg.lang);
      const res = await vlFetch(cfg, "/v1/stt", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: fd,
        timeoutMs: SUBMIT_TIMEOUT_MS,
      });
      const job = (await res.json()) as { id: string; status: string; transcript?: string };
      if (job.status === "completed") return { text: job.transcript ?? "" };
      // Short clips usually finish in 1–3 s. Poll ~every 400ms (docs: respect Retry-After, else ~1s).
      let wait = 350;
      while (Date.now() + wait < deadline) {
        await sleep(wait);
        wait = Math.min(1000, wait + 150);
        const r = await vlFetch(cfg, `/v1/stt/transcriptions/${job.id}`, { timeoutMs: Math.max(1000, deadline - Date.now()) });
        const st = (await r.json()) as { status: string; transcript?: string; error?: { message?: string } };
        if (st.status === "completed") return { text: (st.transcript ?? "").trim() };
        if (st.status === "failed") throw new Error("STT failed: " + (st.error?.message ?? ""));
        const ra = Number(r.headers.get("retry-after"));
        if (ra > 0) wait = Math.min(1500, ra * 1000);
      }
      throw new Error("STT timeout");
    },
  };
}

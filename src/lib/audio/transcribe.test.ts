import { describe, expect, it, vi } from "vitest";
import { STT_CLIENT_TIMEOUT_MS, transcribe } from "./transcribe";

const rec = { blob: new Blob([new Uint8Array(2000)], { type: "audio/mp4" }), ext: "m4a" };
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("transcribe (/api/stt from the browser)", () => {
  it("returns the trimmed text and names the file by its real container", async () => {
    let name = "";
    const fetchImpl = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      name = ((init!.body as FormData).get("audio") as File).name;
      return ok({ text: "  nega oltiga  " });
    });
    expect(await transcribe(rec, { fetchImpl: fetchImpl as unknown as typeof fetch })).toEqual({ ok: true, text: "nega oltiga" });
    expect(name).toBe("talk.m4a");
  });

  it("maps every failure to a reason the screen can say", async () => {
    const f = (r: Response | Error) => (async () => (r instanceof Error ? Promise.reject(r) : r)) as unknown as typeof fetch;
    expect(await transcribe(rec, { fetchImpl: f(ok({ text: "" })) })).toEqual({ ok: false, reason: "empty" });
    expect(await transcribe(rec, { fetchImpl: f(ok({ text: "", error: "stt_failed" }, 502)) })).toEqual({ ok: false, reason: "failed" });
    expect(await transcribe(rec, { fetchImpl: f(ok({ error: "x" }, 429)) })).toEqual({ ok: false, reason: "busy" });
    expect(await transcribe(rec, { fetchImpl: f(new Response("not json")) })).toEqual({ ok: false, reason: "failed" });
    expect(await transcribe(rec, { fetchImpl: f(new TypeError("Failed to fetch")), online: () => false })).toEqual({ ok: false, reason: "offline" });
  });

  it("aborts a request that hangs after the client limit (15 s) → timeout", async () => {
    vi.useFakeTimers();
    try {
      let aborted = false;
      const fetchImpl = ((_u: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_res, rej) => {
          init!.signal!.addEventListener("abort", () => {
            aborted = true;
            rej(Object.assign(new Error("aborted"), { name: "AbortError" }));
          });
        })) as typeof fetch;
      const p = transcribe(rec, { fetchImpl });
      await vi.advanceTimersByTimeAsync(STT_CLIENT_TIMEOUT_MS - 100);
      expect(aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(200);
      expect(aborted).toBe(true);
      expect(await p).toEqual({ ok: false, reason: "timeout" });
    } finally {
      vi.useRealTimers();
    }
  });
});

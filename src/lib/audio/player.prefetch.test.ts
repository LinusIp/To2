import { afterEach, describe, expect, it, vi } from "vitest";
import { PREFETCH_MAX, PREFETCH_TTL_MS, clearPrefetch, prefetchLine, prefetchSize, speak, ttsUrl } from "./player";

afterEach(() => vi.unstubAllGlobals());

describe("player: keep + prefetchLine", () => {
  it("keep adds keep=1 and nothing else (same text / emotion params → same server cache key)", () => {
    const plain = ttsUrl("Salom! O‘rganamiz.", "ziyo", { emotion: "happy" });
    const kept = ttsUrl("Salom! O‘rganamiz.", "ziyo", { emotion: "happy", keep: true });
    expect(kept).toBe(plain + "&keep=1");
    expect(plain).toContain(encodeURIComponent("O'rganamiz"));
  });

  it("prefetchLine fetches exactly the URL speak() uses, once per line", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => (calls.push(u), new Response(new Uint8Array([1]), { status: 200 })));
    prefetchLine("Bir.", "lola", { emotion: "encouraging", keep: true });
    prefetchLine("Bir.", "lola", { emotion: "encouraging", keep: true }); // shared request
    await new Promise((r) => setTimeout(r, 0));
    expect(calls).toEqual([ttsUrl("Bir.", "lola", { emotion: "encouraging", keep: true })]);
    expect(calls[0]).not.toContain("wait=long");
  });

  it("m3: unused prefetches are capped, expire, and clearPrefetch() drops them", async () => {
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array([1]), { status: 200 }));
    clearPrefetch();
    for (let i = 0; i < PREFETCH_MAX + 3; i++) prefetchLine(`Gap ${i}.`, "ziyo", { keep: true });
    expect(prefetchSize()).toBe(PREFETCH_MAX); // the oldest ones went first
    const now = Date.now();
    const spy = vi.spyOn(Date, "now").mockReturnValue(now + PREFETCH_TTL_MS + 1);
    prefetchLine("Yangi.", "ziyo"); // any new prefetch sweeps the expired ones
    expect(prefetchSize()).toBe(1);
    spy.mockRestore();
    clearPrefetch();
    expect(prefetchSize()).toBe(0);
  });

  it("m3: a speak() with no prefetched clip has its own fetch, and stop() aborts it", async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal("fetch", (_u: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>(() => {}); // hangs like a slow TTS request
    });
    vi.stubGlobal(
      "Audio",
      class {
        preload = "";
        crossOrigin = "";
        src = "";
        playbackRate = 1;
        currentTime = 0;
        duration = NaN;
        onplaying: unknown = null;
        onended: unknown = null;
        onerror: unknown = null;
        onloadedmetadata: unknown = null;
        pause() {}
        play() {
          return Promise.resolve();
        }
      },
    );
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => setTimeout(cb, 16) as unknown as number);
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
    clearPrefetch();
    const sp = speak("Sekin javob.", "lola", { keep: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(signal).toBeDefined();
    expect(signal!.aborted).toBe(false);
    sp.stop();
    expect(signal!.aborted).toBe(true);
    await sp.ended;
  });
});

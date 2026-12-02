import { afterEach, describe, expect, it, vi } from "vitest";
import { prefetchLine, ttsUrl } from "./player";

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
});

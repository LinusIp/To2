import { describe, expect, it } from "vitest";
import { MAX_STORE_BYTES, decodeBytes, encodeBytes } from "./bytes";

describe("store bytes (base64 text instead of D1 BLOB)", () => {
  it("round-trips arbitrary bytes exactly", () => {
    const src = new Uint8Array(70_001);
    for (let i = 0; i < src.length; i++) src[i] = (i * 131 + 7) & 255;
    const back = new Uint8Array(decodeBytes(encodeBytes(src.buffer)));
    expect(back.byteLength).toBe(src.byteLength);
    expect(back).toEqual(src);
  });

  it("returns an exact-size ArrayBuffer (not a slice of a pooled Buffer)", () => {
    const out = decodeBytes(encodeBytes(new Uint8Array([1, 2, 3])));
    expect(out.byteLength).toBe(3);
    expect([...new Uint8Array(out)]).toEqual([1, 2, 3]);
  });

  it("the size cap stays under a 2 MB D1 row once encoded", () => {
    expect(Math.ceil(MAX_STORE_BYTES / 3) * 4).toBeLessThan(2_000_000);
  });

  // Perf guard that a busy machine can't fail by chance: one warm-up, then the BEST of 15 single runs.
  // Load (a dev server, a parallel build) only slows some runs; the best run still shows what the code
  // costs. Measured 29 Nov: native round trip 0.7 ms best / 1.5 ms worst; a naive pure-JS encoder takes
  // ~38 ms for the encode alone. The 15 ms bound is ~20x headroom over native and still fails on that.
  it("is fast enough for the Worker CPU budget (600 KB WAV)", () => {
    const wav = new Uint8Array(600_000).map((_, i) => i & 255);
    decodeBytes(encodeBytes(wav)); // warm-up (JIT, first Buffer allocation)
    let best = Infinity;
    for (let i = 0; i < 15; i++) {
      const t0 = performance.now();
      decodeBytes(encodeBytes(wav));
      best = Math.min(best, performance.now() - t0);
    }
    expect(best).toBeLessThan(15); // ms for one encode+decode
  });
});

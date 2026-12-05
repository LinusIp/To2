// cachedExists: R2 (when bound) → D1 kv_store → old KV, the same order as the audio reads in src/lib/ai/audioCache.ts.
// R2 isn't bound in production yet, so the no-binding path (straight to D1) must keep working.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "@/lib/env";

const calls: string[] = [];
let defaultEnv: AppEnv;
vi.mock("@/db/client", () => ({ getDb: async () => undefined }));
vi.mock("@/lib/env", () => ({ getEnv: () => defaultEnv }));

const { cachedExists } = await import("./exists");

/** fake D1: answers the kv_store probe from a set of live keys */
function fakeDb(live: Set<string>, fail = false) {
  return {
    prepare(sql: string) {
      return {
        bind(key: string) {
          return {
            async first() {
              calls.push("d1:" + key);
              if (fail) throw new Error("d1 down");
              expect(sql).toContain("kv_store");
              return live.has(key) ? { ok: 1 } : null;
            },
          };
        },
      };
    },
  } as unknown as D1Database;
}
function fakeKv(keys: Set<string>) {
  return {
    async get(key: string) {
      calls.push("kv:" + key);
      return keys.has(key) ? new ReadableStream() : null;
    },
  } as unknown as KVNamespace;
}
function fakeR2(keys: Set<string>, fail = false) {
  return {
    async head(key: string) {
      calls.push("r2:" + key);
      if (fail) throw new Error("r2 down");
      return keys.has(key) ? { key } : null;
    },
    async get() {
      throw new Error("exists must not download the object");
    },
  } as unknown as R2Bucket;
}
const envWith = (o: { d1?: string[]; kv?: string[]; r2?: string[]; r2Fail?: boolean; d1Fail?: boolean }): AppEnv => ({
  DB: fakeDb(new Set(o.d1 ?? []), o.d1Fail),
  KV: fakeKv(new Set(o.kv ?? [])),
  ...(o.r2 || o.r2Fail ? { AUDIO: fakeR2(new Set(o.r2 ?? []), o.r2Fail) } : {}),
});

beforeEach(() => {
  calls.length = 0;
});

describe("cachedExists", () => {
  it("no R2 binding (production today): D1 only, then KV — R2 is never touched", async () => {
    const env = envWith({ d1: ["tts/a"], kv: ["tts/old"] });
    expect(env.AUDIO).toBeUndefined();
    expect(await cachedExists("tts/a", env)).toBe(true);
    expect(calls).toEqual(["d1:tts/a"]);
    calls.length = 0;
    expect(await cachedExists("tts/old", env)).toBe(true);
    expect(calls).toEqual(["d1:tts/old", "kv:tts/old"]);
    calls.length = 0;
    expect(await cachedExists("tts/none", env)).toBe(false);
    expect(calls).toEqual(["d1:tts/none", "kv:tts/none"]);
  });

  it("R2 bound: a HEAD first; an R2 hit answers without a D1 query", async () => {
    const env = envWith({ r2: ["tts/new"], d1: ["tts/paid-before-r2"] });
    expect(await cachedExists("tts/new", env)).toBe(true);
    expect(calls).toEqual(["r2:tts/new"]);
  });

  it("R2 bound but the entry is only in D1 (bought before R2): still found, R2 → D1 order", async () => {
    const env = envWith({ r2: [], d1: ["tts/paid-before-r2"] });
    expect(await cachedExists("tts/paid-before-r2", env)).toBe(true);
    expect(calls).toEqual(["r2:tts/paid-before-r2", "d1:tts/paid-before-r2"]);
    calls.length = 0;
    expect(await cachedExists("tts/none", env)).toBe(false);
    expect(calls).toEqual(["r2:tts/none", "d1:tts/none", "kv:tts/none"]);
  });

  it("R2 failing falls through to D1 (never reports a paid line as missing because R2 is down)", async () => {
    const env = envWith({ r2Fail: true, d1: ["tts/a"] });
    expect(await cachedExists("tts/a", env)).toBe(true);
    expect(calls).toEqual(["r2:tts/a", "d1:tts/a"]);
  });

  it("D1 failing falls through to KV", async () => {
    const env = envWith({ d1Fail: true, kv: ["tts/old"] });
    expect(await cachedExists("tts/old", env)).toBe(true);
    expect(calls).toEqual(["d1:tts/old", "kv:tts/old"]);
  });

  it("uses the worker env when none is passed (the /api/tts callers)", async () => {
    defaultEnv = envWith({ r2: ["tts/x"] });
    expect(await cachedExists("tts/x")).toBe(true);
    expect(calls).toEqual(["r2:tts/x"]);
  });
});

// /api/tts normalises ‘ → ' BEFORE the prosody plan and every cache key (0 credits: check=1 dry runs, mock AI).
import { beforeEach, describe, expect, it, vi } from "vitest";

const looked: string[] = [];
vi.mock("@/lib/env", () => ({ getEnv: () => ({ MOCK_AI: "1" }), isMock: () => true }));
vi.mock("@/lib/server/exists", () => ({ cachedExists: async (k: string) => (looked.push(k), false) }));
vi.mock("@/lib/server/store", () => ({ storeGetText: async () => null, storePut: async () => true, storeGetBytes: async () => null }));
vi.mock("@/lib/server/credits", () => ({ HARD_CAP: 1e9, creditsFor: (_m: string, c: number) => c, dayOf: () => "d", logCredits: async () => {}, todayCredits: async () => 0, warnCapFor: () => 1e9 }));
vi.mock("@/lib/server/session", () => ({ clientKey: () => "t", rateLimit: async () => true, userIdFor: async () => null }));
vi.mock("next/server", () => ({ after: () => {} }));

const { GET } = await import("./route");
const check = async (text: string) => {
  looked.length = 0;
  const res = await GET(new Request(`http://x/api/tts?voice=lola&emotion=happy&check=1&text=${encodeURIComponent(text)}`));
  return { body: (await res.json()) as { chars: number; clips: number }, keys: [...looked] };
};

describe("/api/tts ‘ normalisation", () => {
  beforeEach(() => void (looked.length = 0));
  it("a ‘ line and its ASCII twin look up the same cache keys and cost the same", async () => {
    const curly = await check("Bo‘lakni o‘nga bo‘lamiz. Voy, zo‘r!");
    const ascii = await check("Bo'lakni o'nga bo'lamiz. Voy, zo'r!");
    expect(curly.keys.length).toBeGreaterThan(0);
    expect(curly.keys).toEqual(ascii.keys);
    expect(curly.body).toEqual(ascii.body);
  });
});

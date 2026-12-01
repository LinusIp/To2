import { describe, expect, it, vi } from "vitest";

// audioCache → server store → cloudflare:workers: not needed for the key itself
vi.mock("@/lib/env", () => ({ getEnv: () => ({}), isMock: () => true }));
vi.mock("@/lib/server/store", () => ({ storeGetBytes: async () => null, storePut: async () => true }));
import { ttsText } from "./ttsText";
import { audioKey } from "./audioCache";
import { speechText } from "@/lib/lesson/script";
import { ttsUrl } from "@/lib/audio/player";

const CURLY = "Bo‘lak, o‘nlik va g‘oya — ʻyaxshiʼ! O’ylab ko`r.";
const ASCII = "Bo'lak, o'nlik va g'oya — 'yaxshi'! O'ylab ko'r.";

describe("ttsText: one TTS text and one cache key per line", () => {
  it("maps ‘ ’ ʻ ʼ ` to ASCII ' (same as script.ts speechText)", () => {
    expect(ttsText(CURLY)).toBe(ASCII);
    expect(ttsText(CURLY)).toBe(speechText(CURLY).trim());
    expect(ttsText(`  ${ASCII} `)).toBe(ASCII);
  });

  it("a ‘ line and its ASCII twin give the same TTS text and the same cache key", async () => {
    const v = "voice_x";
    expect(ttsText(CURLY)).toBe(ttsText(ASCII));
    expect(await audioKey(v, ttsText(CURLY))).toBe(await audioKey(v, ttsText(ASCII)));
    expect(await audioKey(v, CURLY)).not.toBe(await audioKey(v, ASCII)); // why the normaliser is needed
  });

  it("the client's /api/tts URL is the same for both (speak, prefetch and check=1 share it)", () => {
    expect(ttsUrl(CURLY, "lola", { emotion: "happy" })).toBe(ttsUrl(ASCII, "lola", { emotion: "happy" }));
    expect(decodeURIComponent(ttsUrl(CURLY, "lola"))).toContain("o'nlik");
  });
});

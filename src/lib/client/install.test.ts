import { describe, expect, it } from "vitest";
import { installMode, isIosUA } from "./install";

const base = { native: false, standalone: false, hasPrompt: false, ios: false, snoozed: false };

describe("install card", () => {
  it("offers the browser's install dialog when Chrome said it can", () => {
    expect(installMode({ ...base, hasPrompt: true })).toBe("prompt");
  });
  it("explains Add to Home Screen on iPhone", () => {
    expect(installMode({ ...base, ios: true })).toBe("ios");
  });
  it("shows nothing in the Android app, when installed, when snoozed, or with no way to install", () => {
    expect(installMode({ ...base, hasPrompt: true, native: true })).toBe("none");
    expect(installMode({ ...base, hasPrompt: true, standalone: true })).toBe("none");
    expect(installMode({ ...base, ios: true, snoozed: true })).toBe("none");
    expect(installMode(base)).toBe("none");
  });
  it("knows iPhones and iPads (which say Macintosh)", () => {
    expect(isIosUA("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe(true);
    expect(isIosUA("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isIosUA("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isIosUA("Mozilla/5.0 (Linux; Android 14)", 5)).toBe(false);
  });
});

// The Fullscreen API wrapper (feat/lesson-fullscreen): standard + webkit prefix, and never throws where it is missing
// (iPhone Safari, the Capacitor Android WebView).
import { afterEach, describe, expect, it, vi } from "vitest";
import { enterFullscreen, exitFullscreen, fullscreenElement, fullscreenSupported, lockLandscape, onFullscreenChange, unlockOrientation } from "./fullscreen";

afterEach(() => vi.unstubAllGlobals());

function fakeDoc(kind: "std" | "webkit" | "none", opts: { reject?: boolean } = {}) {
  const listeners = new Map<string, Set<() => void>>();
  const doc: Record<string, unknown> = {
    addEventListener: (t: string, f: () => void) => void (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(f),
    removeEventListener: (t: string, f: () => void) => void listeners.get(t)?.delete(f),
  };
  const fire = (t: string) => listeners.get(t)?.forEach((f) => f());
  const el: Record<string, unknown> = {};
  if (kind === "std") {
    doc.fullscreenEnabled = true;
    doc.fullscreenElement = null;
    el.requestFullscreen = async () => {
      if (opts.reject) throw new TypeError("Permissions check failed");
      doc.fullscreenElement = el;
      fire("fullscreenchange");
    };
    doc.exitFullscreen = async () => {
      doc.fullscreenElement = null;
      fire("fullscreenchange");
    };
  } else if (kind === "webkit") {
    doc.webkitFullscreenEnabled = true;
    doc.webkitFullscreenElement = null;
    el.webkitRequestFullscreen = () => {
      doc.webkitFullscreenElement = el;
      fire("webkitfullscreenchange");
    };
    doc.webkitExitFullscreen = () => {
      doc.webkitFullscreenElement = null;
      fire("webkitfullscreenchange");
    };
  }
  doc.documentElement = el;
  vi.stubGlobal("document", doc);
  return { doc, el: el as unknown as HTMLElement };
}

describe("fullscreen", () => {
  it("standard API: enter, report, listen, exit", async () => {
    const { el } = fakeDoc("std");
    const seen: boolean[] = [];
    const off = onFullscreenChange((on) => seen.push(on));
    expect(fullscreenSupported(el)).toBe(true);
    expect(await enterFullscreen(el)).toBe(true);
    expect(fullscreenElement()).toBe(el);
    await exitFullscreen();
    expect(fullscreenElement()).toBeNull();
    off();
    expect(seen).toEqual([true, false]);
  });

  it("webkit prefix (older Safari / WebViews)", async () => {
    const { el } = fakeDoc("webkit");
    const seen: boolean[] = [];
    onFullscreenChange((on) => seen.push(on));
    expect(await enterFullscreen(el)).toBe(true);
    await exitFullscreen();
    expect(seen).toEqual([true, false]);
  });

  it("no API (iPhone Safari, the app's WebView): not supported, nothing throws", async () => {
    const { el } = fakeDoc("none");
    expect(fullscreenSupported(el)).toBe(false);
    expect(await enterFullscreen(el)).toBe(false);
    await expect(exitFullscreen()).resolves.toBeUndefined();
    expect(fullscreenElement()).toBeNull();
  });

  it("a refused request (no user gesture, permissions policy) is false, not an error", async () => {
    const { el } = fakeDoc("std", { reject: true });
    expect(await enterFullscreen(el)).toBe(false);
  });

  it("orientation lock: failures and a missing API are ignored", async () => {
    vi.stubGlobal("screen", { orientation: { lock: async () => Promise.reject(new Error("NotSupportedError")), unlock: () => {} } });
    expect(await lockLandscape()).toBe(false);
    expect(() => unlockOrientation()).not.toThrow();
    const calls: string[] = [];
    vi.stubGlobal("screen", { orientation: { lock: async (o: string) => void calls.push(o), unlock: () => void calls.push("unlock") } });
    expect(await lockLandscape()).toBe(true);
    unlockOrientation();
    expect(calls).toEqual(["landscape", "unlock"]);
    vi.stubGlobal("screen", {});
    expect(await lockLandscape()).toBe(false);
    expect(() => unlockOrientation()).not.toThrow();
  });
});

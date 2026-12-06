// The lesson's view switches ("To'liq ekran", "Faqat doska"), remembered per device (feat/lesson-fullscreen).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VIEW_DEFAULTS, VIEW_KEY, loadView, parseView, saveView, useLessonView } from "./viewPrefs";

const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("lesson view prefs", () => {
  it("defaults: both off", () => {
    expect(VIEW_DEFAULTS).toEqual({ fullscreen: false, boardOnly: false });
    expect(parseView(null)).toEqual(VIEW_DEFAULTS);
    expect(loadView(memory())).toEqual(VIEW_DEFAULTS);
  });

  it("saves and loads both switches, together or one at a time", () => {
    const s = memory();
    for (const v of [
      { fullscreen: true, boardOnly: false },
      { fullscreen: false, boardOnly: true },
      { fullscreen: true, boardOnly: true },
    ]) {
      saveView(v, s);
      expect(loadView(s)).toEqual(v);
    }
    expect(JSON.parse(s.m.get(VIEW_KEY)!)).toEqual({ fullscreen: true, boardOnly: true });
  });

  it("garbage, wrong types and extra keys never turn a switch on", () => {
    for (const raw of ["{not json", "null", "42", '"yes"', "[]", '{"fullscreen":"true","boardOnly":1}', '{"other":true}'])
      expect(parseView(raw)).toEqual(VIEW_DEFAULTS);
    expect(parseView('{"fullscreen":true,"boardOnly":false,"x":1}')).toEqual({ fullscreen: true, boardOnly: false });
  });

  it("blocked storage (throws on read or write): defaults, and saving never throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(loadView(broken)).toEqual(VIEW_DEFAULTS);
    expect(() => saveView({ fullscreen: true, boardOnly: true }, broken)).not.toThrow();
    expect(loadView(null)).toEqual(VIEW_DEFAULTS);
    expect(() => saveView({ fullscreen: true, boardOnly: false }, null)).not.toThrow();
  });
});

describe("useLessonView (the store the lesson reads)", () => {
  beforeEach(() => {
    const s = memory();
    vi.stubGlobal("localStorage", s);
    useLessonView.setState({ ...VIEW_DEFAULTS, loaded: false });
    return () => vi.unstubAllGlobals();
  });

  it("hydrate reads the device's choice once; set() saves it", () => {
    localStorage.setItem(VIEW_KEY, JSON.stringify({ fullscreen: false, boardOnly: true }));
    useLessonView.getState().hydrate();
    expect(useLessonView.getState()).toMatchObject({ loaded: true, fullscreen: false, boardOnly: true });
    localStorage.setItem(VIEW_KEY, JSON.stringify({ fullscreen: true, boardOnly: false }));
    useLessonView.getState().hydrate(); // already loaded: no re-read
    expect(useLessonView.getState().boardOnly).toBe(true);
    useLessonView.getState().set({ fullscreen: true });
    expect(JSON.parse(localStorage.getItem(VIEW_KEY)!)).toEqual({ fullscreen: true, boardOnly: true });
    useLessonView.getState().set({ boardOnly: false });
    expect(loadView()).toEqual({ fullscreen: true, boardOnly: false });
  });
});

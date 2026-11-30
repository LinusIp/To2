import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdvanceTimer } from "./advanceTimer";

describe("advance timer (practice 'Barakalla!' → next question)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const make = () => createAdvanceTimer(() => Date.now());

  it("fires once after the delay", () => {
    const t = make();
    const f = vi.fn();
    t.start(1200, f);
    vi.advanceTimersByTime(1199);
    expect(f).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(f).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(f).toHaveBeenCalledTimes(1);
    expect(t.pending).toBe(false);
  });

  it("regression: never fires while paused (the ✕ leave sheet is open), continues with the time left", () => {
    const t = make();
    const f = vi.fn();
    t.start(1200, f);
    vi.advanceTimersByTime(500);
    t.pause();
    vi.advanceTimersByTime(60_000); // the learner reads the sheet for a minute
    expect(f).not.toHaveBeenCalled();
    expect(t.paused).toBe(true);
    t.resume(); // "Testni davom ettirish"
    vi.advanceTimersByTime(699);
    expect(f).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("cancel (leaving the page / unmount) drops it for good", () => {
    const t = make();
    const f = vi.fn();
    t.start(1200, f);
    t.pause();
    t.cancel();
    t.resume();
    vi.advanceTimersByTime(10_000);
    expect(f).not.toHaveBeenCalled();
  });

  it("fire runs it now ('Davom etish'), once, even while paused", () => {
    const t = make();
    const f = vi.fn();
    t.start(1200, f);
    t.pause();
    t.fire();
    t.fire();
    vi.advanceTimersByTime(10_000);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("pause/resume with nothing pending are no-ops; a new start replaces the old callback", () => {
    const t = make();
    t.pause();
    t.resume();
    const a = vi.fn();
    const b = vi.fn();
    t.start(1000, a);
    t.start(1000, b);
    vi.advanceTimersByTime(1000);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });
});

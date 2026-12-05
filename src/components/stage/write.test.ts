import { describe, expect, it } from "vitest";
import { PenBudget, penSlackMs } from "./write";

describe("the hand's time budget per chalk command", () => {
  it("is a safety net well above a normal lesson's waits (≈ 2.3× the writing time at most), with a floor", () => {
    expect(penSlackMs(0)).toBe(4000);
    expect(penSlackMs(1000)).toBe(4000);
    expect(penSlackMs(10_000)).toBe(30_000);
  });

  it("is spent by the waits it times, and caps each wait by what is left", async () => {
    let t = 0;
    const b = new PenBudget(1000, () => t);
    expect(b.cap(1400)).toBe(1000);
    await b.time(Promise.resolve().then(() => void (t += 600)));
    expect(b.ms).toBe(400);
    expect(b.spent).toBe(false);
    expect(b.cap(600)).toBe(400);
    b.spend(500);
    expect(b.spent).toBe(true);
    expect(b.ms).toBe(0);
    expect(b.cap(600)).toBe(0);
  });

  it("charges a wait that throws, too", async () => {
    let t = 0;
    const b = new PenBudget(500, () => t);
    await expect(b.time(Promise.resolve().then(() => { t += 700; throw new Error("x"); }))).rejects.toThrow("x");
    expect(b.spent).toBe(true);
  });
});

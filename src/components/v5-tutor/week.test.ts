import { describe, expect, it } from "vitest";
import { BAR_MAX, BAR_MIN, BAR_NEXT, weekBars, weekdayIndex } from "./week";

describe("Profil week bars", () => {
  it("Monday-first weekday index (Tashkent day keys)", () => {
    expect(weekdayIndex("2026-12-07")).toBe(0); // Mon
    expect(weekdayIndex("2026-12-11")).toBe(4); // Fri
    expect(weekdayIndex("2026-12-13")).toBe(6); // Sun
  });

  it("the mockup's sample: 4 px per XP, today solid with its XP, days ahead outlined at 62 px", () => {
    // Fri 11 Dec: Du 17.5 · Se 23 · Ch 20 · Pa 26 · Ju 24 (today)
    const b = weekBars("2026-12-11", [17.5, 23, 20, 26, 24, 0, 0]);
    expect(b.map((x) => x.kind)).toEqual(["past", "past", "past", "past", "today", "next", "next"]);
    expect(b.map((x) => x.h)).toEqual([70, 92, 80, 104, 96, BAR_NEXT, BAR_NEXT]);
    expect(b[4].xp).toBe(24);
  });

  it("a big day scales the week down so the tallest bar fits; empty days keep a stub", () => {
    const b = weekBars("2026-12-09", [0, 100, 50, 0, 0, 0, 0]);
    expect(b[1].h).toBe(BAR_MAX);
    expect(b[2].h).toBe(BAR_MAX / 2);
    expect(b[0].h).toBe(BAR_MIN);
    expect(b[2].kind).toBe("today");
  });

  it("days ahead never show XP; offline = Monday is today with 0 XP", () => {
    expect(weekBars("2026-12-07", [5, 9, 9, 9, 9, 9, 9]).slice(1).every((x) => x.kind === "next" && x.xp === 0)).toBe(true);
    const off = weekBars(null, null);
    expect(off[0]).toMatchObject({ kind: "today", xp: 0, h: BAR_MIN });
  });
});

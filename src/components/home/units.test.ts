import { describe, expect, it } from "vitest";
import { subjectSkills } from "@/config/subjects";
import { topoOrder } from "@/data/skills";
import { buildRoadmap } from "@/lib/learning/roadmap";
import { currentUnit, filterCounts, filterUnits, starsOf, subjectUnits, topicLock, topicTone, TOPIC_TONES, withTowerLocks } from "./units";
import { num, uzText } from "@/i18n/uz-v5-home";

const maths = topoOrder(subjectSkills("matematika"));

describe("v5 Darslar units", () => {
  it("one unit per curriculum section, in order, with lesson counts", () => {
    const units = subjectUnits(maths, {}, null);
    expect(units.map((u) => u.sec)).toEqual([...new Set(maths.map((s) => s.section))]);
    expect(units.reduce((a, u) => a + u.total, 0)).toBe(maths.length);
    for (const u of units) expect(u.done).toBe(0);
  });

  it("done / started / finished filters", () => {
    const m = { "nat-place-value": 0.9, "nat-add-sub": 0.9, "nat-mul": 0.9, "nat-div": 0.9, "nat-order-ops": 0.9, "nat-powers": 0.9, "frac-intro": 0.5 };
    const units = subjectUnits(maths, m, null);
    const nat = units.find((u) => u.sec === "Natural sonlar")!;
    expect(nat).toMatchObject({ done: 6, total: 6, pct: 100, stars: 3 });
    expect(filterUnits(units, "finished").map((u) => u.sec)).toEqual(["Natural sonlar"]);
    expect(filterUnits(units, "started").map((u) => u.sec)).toEqual(["Kasrlar"]);
    expect(filterCounts(units)).toEqual({ all: units.length, started: 1, finished: 1 });
  });

  it("locks = the topic page's states (buildTower): a locked topic names the topic to finish first", () => {
    const units = withTowerLocks(subjectUnits(maths, {}, null), "matematika", {}, 6, []);
    expect(units.some((u) => u.locked)).toBe(true);
    expect(units.some((u) => !u.locked)).toBe(true);
    for (const u of units.filter((x) => x.locked)) expect(u.needs === null || units.some((x) => x.sec === u.needs)).toBe(true);
    expect(topicLock([], maths, "Kasrlar")).toEqual({ locked: false, needs: null });
    const rm = buildRoadmap({}, 6);
    expect(currentUnit(units, rm, maths)!.locked).toBe(false);
  });

  it("stars by percent", () => {
    expect([0, 24, 25, 59, 60, 99, 100].map(starsOf)).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  it("topic colours: the mockup's order; no equal neighbours in 2 or 3 columns", () => {
    expect([0, 1, 2, 3, 4, 5].map(topicTone)).toEqual(["mint", "cyan", "sand", "teal-soft", "sand-soft", "mint-soft"]);
    for (const cols of [2, 3])
      for (let i = 0; i < 60; i++) {
        if (i % cols) expect(topicTone(i)).not.toBe(topicTone(i - 1));
        if (i >= cols) expect(topicTone(i)).not.toBe(topicTone(i - cols));
      }
    expect(new Set(TOPIC_TONES).size).toBe(6);
  });
});

describe("v5 home copy helpers", () => {
  it("numbers in uz-UZ, curly o‘ / g‘", () => {
    expect(num(1031)).toBe("1 031");
    expect(uzText("Bo'linish va EKUK/EKUB")).toBe("Bo‘linish va EKUK/EKUB");
    expect(uzText("O'nli kasrlar")).toBe("O‘nli kasrlar");
    expect(uzText("ma'lumot")).toBe("ma’lumot");
  });
});

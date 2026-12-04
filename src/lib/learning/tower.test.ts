import { describe, expect, it } from "vitest";
import { CURRICULA } from "@/data/curricula";
import { TOWER_KASRLAR, towerArtFor } from "@/config/towers";
import { buildTower, findSection, placeStops, roadXAt, sectionOrder, sectionSlug, FIRST_Y, LAST_Y } from "./tower";

const math = CURRICULA.matematika;
const art = TOWER_KASRLAR;
const fracSkills = math.skills.filter((s) => s.section === "Kasrlar");

describe("section slugs", () => {
  it("are URL-safe and unique per course, and resolve back", () => {
    for (const c of Object.values(CURRICULA)) {
      const sections = [...new Set(c.skills.map((s) => s.section))];
      const slugs = sections.map(sectionSlug);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const [i, sl] of slugs.entries()) {
        expect(sl).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(findSection(CURRICULA, sl, c.id)?.section).toBe(sections[i]);
      }
    }
    expect(sectionSlug("Bo'linish va EKUK/EKUB")).toBe("bo-linish-va-ekuk-ekub");
    expect(findSection(CURRICULA, "kasrlar")?.curriculum.id).toBe("matematika");
    expect(findSection(CURRICULA, "nope")).toBeNull();
  });
});

describe("road", () => {
  it("starts at the dock, ends at the castle gate, every point inside the image", () => {
    const r = art.road;
    expect(r[0][1]).toBeGreaterThan(0.88); // bottom
    expect(r[r.length - 1][1]).toBeLessThan(0.2); // castle
    for (const [x, y] of r) {
      expect(x).toBeGreaterThan(0.3);
      expect(x).toBeLessThan(0.72);
      expect(y).toBeGreaterThan(0.1);
      expect(y).toBeLessThan(0.95);
    }
    expect(towerArtFor("anything").image).toBe("/art/tower-kasrlar.webp");
  });
  it("placeStops: lessons evenly by height from the dock up, ON the road; the castle at the road's end", () => {
    for (const n of [1, 2, 5, 9, 10]) {
      const p = placeStops(art.road, n);
      expect(p).toHaveLength(n + 1);
      expect(p[0].y).toBeCloseTo(FIRST_Y);
      if (n > 1) expect(p[n - 1].y).toBeCloseTo(LAST_Y);
      for (let i = 0; i < n; i++) expect(p[i].x).toBeCloseTo(roadXAt(art.road, p[i].y));
      for (let i = 1; i <= n; i++) expect(p[i].y).toBeLessThan(p[i - 1].y); // always climbing
      expect(p[n]).toMatchObject({ x: art.road.at(-1)![0], y: art.road.at(-1)![1] });
    }
  });
  it("labels alternate sides and always keep at least 25 % of the visible width for the card", () => {
    for (const n of [2, 5, 9, 10]) {
      const p = placeStops(art.road, n, art.zoom);
      for (let i = 1; i < p.length; i++) expect(p[i].side).not.toBe(p[i - 1].side);
      for (const q of p) expect(q.room).toBeGreaterThan(0.25);
    }
  });
  it("neighbouring stops never overlap: > 48 px apart at 360 px wide (art shown at its zoom)", () => {
    for (const n of [5, 9, 10]) {
      const p = placeStops(art.road, n, art.zoom);
      for (let i = 1; i < p.length; i++) {
        const d = Math.hypot(p[i].x - p[i - 1].x, (p[i].y - p[i - 1].y) * (art.height / art.width)) * art.zoom * 360;
        expect(d).toBeGreaterThan(48);
      }
    }
  });
});

describe("buildTower (Kasrlar)", () => {
  const demo = { "frac-intro": 0.9, "frac-equivalent": 0.88, "frac-add-unlike": 0.4, lcm: 0.9, gcd: 0.9, primes: 0.9, "nat-div": 0.9 };

  it("one stop per section skill + the castle, prerequisites below their dependents", () => {
    const tw = buildTower(math, "Kasrlar", demo, 6, art);
    expect(tw.stops).toHaveLength(fracSkills.length + 1);
    expect(tw.stops.at(-1)!.kind).toBe("castle");
    const at = new Map(tw.stops.map((s, i) => [s.id, i]));
    for (const s of tw.stops.filter((x) => x.kind === "lesson")) {
      for (const p of fracSkills.find((k) => k.id === s.id)!.prereqs) if (at.has(p)) expect(at.get(p)!).toBeLessThan(at.get(s.id)!);
    }
    // stops climb: the castle is the highest point
    expect(Math.min(...tw.stops.map((s) => s.y))).toBe(tw.stops.at(-1)!.y);
  });

  it("states: mastered first (bottom), exactly one Hozir = the weak path skill, castle locked", () => {
    const tw = buildTower(math, "Kasrlar", demo, 6, art);
    const states = tw.stops.map((s) => s.state);
    expect(states.filter((s) => s === "current")).toHaveLength(1);
    expect(tw.current?.id).toBe("frac-add-unlike");
    expect(states.slice(0, tw.done).every((s) => s === "mastered")).toBe(true);
    expect(tw.stops.at(-1)!.state).toBe("locked");
    expect(tw.stops.at(-1)!.href).toBeNull();
    expect(tw.current?.href).toBe("/lesson/frac-add-unlike");
    expect(tw.total).toBe(tw.stops.length);
    expect(tw.percent).toBeGreaterThan(0);
  });

  it("locked stops carry no link and name a blocker; open stops open their lesson", () => {
    const tw = buildTower(math, "Kasrlar", demo, 6, art);
    for (const s of tw.stops) {
      if (s.state === "locked") {
        expect(s.href).toBeNull();
        expect(s.lockedBy).toBeTruthy();
      }
      if (s.state !== "locked" && s.kind === "lesson") expect(s.href).toBe(`/lesson/${s.id}`);
    }
  });

  it("lock tiers: the first locked lesson is 'next' (orange on the island), the others 'later'; open stops have none", () => {
    const tw = buildTower(math, "Kasrlar", demo, 6, art);
    const locked = tw.stops.filter((s) => s.kind === "lesson" && s.state === "locked");
    expect(locked.length).toBeGreaterThan(1);
    expect(locked[0].lockTier).toBe("next");
    for (const s of locked.slice(1)) expect(s.lockTier).toBe("later");
    for (const s of tw.stops.filter((x) => x.state !== "locked" || x.kind === "castle")) expect(s.lockTier).toBeNull();
    // Natural sonlar for a grade-5 learner with 3 lessons done: lesson 4 is current, lesson 5 waits for it
    const nat = buildTower(math, "Natural sonlar", { "nat-place-value": 0.9, "nat-add-sub": 0.9, "nat-mul": 0.9 }, 5, art);
    const next = nat.stops.find((s) => s.lockTier === "next")!;
    expect(nat.current?.id).toBe("nat-div");
    expect(next.lockedBy).toBe("nat-div");
  });

  it("everything mastered → castle is Hozir and opens the final test", () => {
    const all = Object.fromEntries(math.skills.map((s) => [s.id, 0.95]));
    const tw = buildTower(math, "Kasrlar", all, 6, art);
    expect(tw.done).toBe(fracSkills.length);
    expect(tw.stops.at(-1)!.state).toBe("current");
    expect(tw.stops.at(-1)!.href).toContain("final=1");
    expect(tw.percent).toBe(95);
  });

  it("a section without the path's current skill still has one Hozir (its first open stop)", () => {
    const tw = buildTower(math, "Geometriya", demo, 6, art);
    expect(tw.stops.filter((s) => s.state === "current").length).toBeLessThanOrEqual(1);
    const first = tw.stops.find((s) => s.state !== "mastered");
    if (first && first.state !== "locked") expect(first.state).toBe("current");
  });

  it("works for Fizika and Ingliz tili sections too", () => {
    for (const id of ["fizika", "ingliz"]) {
      const c = CURRICULA[id];
      const sec = c.skills[0].section;
      const tw = buildTower(c, sec, {}, 7, art);
      expect(tw.stops.length).toBe(c.skills.filter((s) => s.section === sec).length + 1);
      expect(tw.curriculumTitle).toBe(c.title);
    }
  });

  it("sectionOrder keeps prerequisites first even if the path says otherwise", () => {
    const order = sectionOrder(fracSkills, {}, [...fracSkills.map((s) => s.id)].reverse()).map((s) => s.id);
    const at = new Map(order.map((id, i) => [id, i]));
    for (const s of fracSkills) for (const p of s.prereqs) if (at.has(p)) expect(at.get(p)!).toBeLessThan(at.get(s.id)!);
  });
});

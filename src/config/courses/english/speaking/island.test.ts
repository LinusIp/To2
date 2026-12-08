// The speaking units on the English island: skill list, stops, unlocks, links. Maths and the other islands unchanged.
import { describe, expect, it } from "vitest";
import { CURRICULA, SPEAKING_CURRICULUM, findCourseSection } from "@/data/curricula";
import { SKILL_GRAPHS, SKILLS, ENGLISH_SKILLS, getSkill } from "@/data/skills";
import { TOWER_KASRLAR } from "@/config/towers";
import { buildTower, finalHref, lessonHref, sectionSlug } from "@/lib/learning/tower";
import { speakingPath } from ".";
import { SPEAKING_SECTIONS, SPEAKING_SKILLS, speakingSectionOf } from "./skills";
import { SPEAKING_TUTOR } from "./tutor";

const ingliz = SPEAKING_CURRICULUM;
const [S1, S2, S3] = SPEAKING_SECTIONS;
const ids = (sec: string) => SPEAKING_SKILLS.filter((s) => s.section === sec).map((s) => s.id);
const mastered = (list: string[]) => Object.fromEntries(list.map((id) => [id, 0.95]));

describe("speaking skills", () => {
  it("are the 24 units in course order with their titles, 8 per 'Gapirish' section", () => {
    expect(SPEAKING_SKILLS.map((s) => [s.id, s.title_uz])).toEqual(speakingPath().map((u) => [u.id, u.title_uz]));
    for (const sec of SPEAKING_SECTIONS) expect(ids(sec)).toHaveLength(8);
    expect(SPEAKING_SECTIONS.every((s) => s.startsWith("Gapirish"))).toBe(true);
  });

  it("form one chain: each unit unlocks the next", () => {
    SPEAKING_SKILLS.forEach((s, i) => expect(s.prereqs).toEqual(i ? [SPEAKING_SKILLS[i - 1].id] : []));
  });

  it("sit in the English graph (unit tiles) after the grammar units, but stay out of the English path / map / town", () => {
    expect(SKILL_GRAPHS.ingliz.slice(0, ENGLISH_SKILLS.length)).toEqual(ENGLISH_SKILLS);
    expect(SKILL_GRAPHS.ingliz.slice(ENGLISH_SKILLS.length).map((s) => s.id)).toEqual(SPEAKING_SKILLS.map((s) => s.id));
    expect(ingliz.skills.map((s) => s.id)).toEqual(SPEAKING_SKILLS.map((s) => s.id));
    expect(CURRICULA.ingliz.skills.some((s) => s.id.startsWith("sp-"))).toBe(false);
    expect(SKILL_GRAPHS.matematika).toBe(SKILLS);
    expect(CURRICULA.matematika.skills).toBe(SKILLS);
    expect(SKILL_GRAPHS.fizika.some((s) => s.id.startsWith("sp-"))).toBe(false);
    // /api/answer records them (getSkill must know the id)
    expect(getSkill("sp-greet-hello")?.subject).toBe("ingliz");
  });

  it("the default tutor plays them (the one switch is off)", () => {
    expect(SPEAKING_TUTOR).toBeNull();
  });
});

describe("speaking stops on the island", () => {
  it("a section slug finds its speaking section on the English island", () => {
    const found = findCourseSection(sectionSlug(S1), "ingliz");
    expect(found?.section).toBe(S1);
    expect(found?.curriculum).toBe(SPEAKING_CURRICULUM);
    // grammar units still come from the English curriculum; maths slugs never fall through to speaking
    expect(findCourseSection(sectionSlug(ENGLISH_SKILLS[0].section), "ingliz")?.curriculum).toBe(CURRICULA.ingliz);
    expect(findCourseSection(sectionSlug(S1), "matematika")).toBeNull();
  });

  it("a new learner: stop 1 is Hozir (opens /speaking/…), stop 2 waits next, the rest later, castle locked", () => {
    const tw = buildTower(ingliz, S1, {}, 6, TOWER_KASRLAR);
    const lessons = tw.stops.filter((s) => s.kind === "lesson");
    expect(lessons.map((s) => s.id)).toEqual(ids(S1));
    expect(lessons[0].state).toBe("current");
    expect(lessons[0].href).toBe("/speaking/sp-greet-hello");
    expect(lessons[1]).toMatchObject({ state: "locked", lockTier: "next", href: null, lockedBy: "sp-greet-hello" });
    expect(lessons.slice(2).every((s) => s.state === "locked" && s.lockTier === "later")).toBe(true);
    expect(tw.stops.at(-1)).toMatchObject({ kind: "castle", state: "locked", href: null });
  });

  it("finishing a unit opens the next one", () => {
    const tw = buildTower(ingliz, S1, mastered(ids(S1).slice(0, 3)), 6, TOWER_KASRLAR);
    const lessons = tw.stops.filter((s) => s.kind === "lesson");
    expect(lessons.slice(0, 3).every((s) => s.state === "mastered")).toBe(true);
    expect(lessons[3]).toMatchObject({ state: "current", href: "/speaking/sp-intro-about-me" });
    expect(lessons[4]).toMatchObject({ state: "locked", lockTier: "next" });
  });

  it("all 8 done: the castle opens the section's final conversation", () => {
    const tw = buildTower(ingliz, S1, mastered(ids(S1)), 6, TOWER_KASRLAR);
    expect(tw.stops.at(-1)).toMatchObject({ kind: "castle", state: "current", href: "/speaking/sp-school-subjects?final=1" });
  });

  it("section 2 starts locked until section 1 is done, then opens", () => {
    const before = buildTower(ingliz, S2, {}, 6, TOWER_KASRLAR).stops.filter((s) => s.kind === "lesson");
    expect(before[0].state).toBe("locked");
    const after = buildTower(ingliz, S2, mastered(ids(S1)), 6, TOWER_KASRLAR).stops.filter((s) => s.kind === "lesson");
    expect(after[0]).toMatchObject({ state: "current", href: "/speaking/sp-family" });
    expect(speakingSectionOf("sp-chat-online").map((s) => s.section)).toEqual(Array(8).fill(S3));
  });

  it("other stops keep their links (lessons on /lesson, castles on /practice)", () => {
    expect(lessonHref("frac-add-unlike")).toBe("/lesson/frac-add-unlike");
    expect(lessonHref("en-to-be")).toBe("/lesson/en-to-be");
    expect(finalHref("frac-add-unlike")).toBe("/practice/frac-add-unlike?final=1");
    const math = buildTower(CURRICULA.matematika, "Kasrlar", {}, 6, TOWER_KASRLAR);
    for (const s of math.stops) if (s.href) expect(s.href.startsWith("/lesson/") || s.href.startsWith("/practice/")).toBe(true);
  });
});

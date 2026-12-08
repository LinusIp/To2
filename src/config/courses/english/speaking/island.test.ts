// The speaking units on the English island: skill list, stops, unlocks, links (maths and the other islands unchanged),
// and their one fixed tutor, speaking-buddy.
import { describe, expect, it, vi } from "vitest";

// @/lib/ai → @/lib/env → cloudflare:workers: only the voice lookup is used here
vi.mock("@/lib/env", () => ({ getEnv: () => ({}), isMock: () => true }));
import { CURRICULA, SPEAKING_CURRICULUM, findCourseSection } from "@/data/curricula";
import { SKILL_GRAPHS, SKILLS, ENGLISH_SKILLS, getSkill } from "@/data/skills";
import { TOWER_KASRLAR } from "@/config/towers";
import { buildTower, finalHref, lessonHref, sectionSlug } from "@/lib/learning/tower";
import { SPEAKING_SECTIONS, SPEAKING_SKILLS, speakingSectionOf } from "./skills";
import { SPEAKING_CAST, SPEAKING_TUTOR_ID } from "./tutor";
import { SPEAKING_TUTOR_3D } from "./tutor3d";
import { SPEAKING_BUDDY, SPEAKING_CHARACTER_ID } from "./character";
import { SPEAKING_VOICES } from "./voice";
import { casesOf, speakingPath, speakingUnit } from ".";
import { retryLine, speakingScript, uzLine } from "./lesson";
import { EXTRA_TUTOR_TTS, voiceIdFor } from "@/lib/ai";
import type { AppEnv } from "@/lib/env";
import { CHARACTERS } from "@/config/characters";
import { TRIPO_IDS, countSentences } from "@/lib/lesson/script";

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

});

describe("speaking tutor: always speaking-buddy", () => {
  it("the cast is speaking-buddy: his id, working name and his own portraits", () => {
    expect(SPEAKING_TUTOR_ID).toBe(SPEAKING_CHARACTER_ID);
    expect(SPEAKING_CAST.id).toBe("speaking-buddy");
    expect(SPEAKING_CAST.name).toBe(SPEAKING_BUDDY.workingName);
    for (const src of Object.values(SPEAKING_CAST.art)) expect(src).toMatch(/^\/characters\/speaking-buddy_[a-z0-9]+_(face|half)\.webp$/);
  });

  it("the 3D hook loads his skinned tutor on demand (the hook file stays import-light)", async () => {
    expect(SPEAKING_TUTOR_3D?.id).toBe("speaking-buddy");
    expect(typeof SPEAKING_TUTOR_3D?.load).toBe("function");
    // the lesson screen imports the hook: three.js and the tutor come only through the dynamic import
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("./tutor3d.ts", import.meta.url), "utf8");
    const staticImports = src.split(/\r?\n/).filter((l) => /^import\s/.test(l) && !/^import type\s/.test(l));
    expect(staticImports).toEqual([]);
    expect(src).toContain('import("@/lib/speaking/stageAdapter")');
  });

  it("he speaks with Mirzaev on lison-v2, never another tutor's voice", () => {
    expect(voiceIdFor("speaking-buddy", {} as AppEnv)).toBe(SPEAKING_VOICES.uz.voiceId);
    expect(EXTRA_TUTOR_TTS["speaking-buddy"]).toEqual({ model: "lison-v2", speed: 1 });
    // the board tutors keep their own voices
    expect(voiceIdFor("lola", {} as AppEnv)).not.toBe(SPEAKING_VOICES.uz.voiceId);
  });

  it("he is not in the tutor picker nor a board (Tripo) tutor", () => {
    expect(CHARACTERS.some((c) => (c.id as string) === "speaking-buddy")).toBe(false);
    expect((TRIPO_IDS as readonly string[]).includes("speaking-buddy")).toBe(false);
  });

  it("lessons praise and recast with his own lines (≤ 2 sentences, the model said the Uzbek-voice way)", () => {
    const praise = SPEAKING_BUDDY.reactions.praise.map((r) => uzLine(r.uz));
    const unit = speakingUnit("sp-greet-hello")!;
    const asks = speakingScript(unit, casesOf).steps.filter((s) => s.kind === "ask");
    expect(asks.length).toBeGreaterThan(2);
    for (const a of asks) {
      expect(praise).toContain(a.right);
      expect(countSentences(a.wrong)).toBeLessThanOrEqual(2);
    }
    expect(asks[0].wrong).toMatch(/hay\.$/i);
    expect(retryLine("hay", 0)).toBe(uzLine(SPEAKING_BUDDY.reactions.correct[0].uz).replace("{model}", "hay."));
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

import { describe, expect, it, vi } from "vitest";
import { GESTURES } from "@/lib/lesson/script";
import type { LLM } from "@/lib/ai/types";
import {
  CUE_SPECS,
  NAME_IDEAS,
  SITUATIONS,
  SPEAKING,
  SPEAKING_BUDDY,
  SPEAKING_CUES,
  SPEAKING_UNITS,
  SpeakingCourse,
  matchSpoken,
  speakingPath,
  unitsOf,
  words,
  type LearnerTurn,
  type SpeakingUnit,
} from ".";
import { SpeakingCharacterScript, REACTION_KINDS } from "./character";
import { ANIMATOR_CUES } from "./cues";
import { mockRolePlayReply, parseRolePlayReply, rolePlayOpening, rolePlayTurn, speakingRolePlayMessages, speakingRolePlayPrompt } from "../speakingPrompt";

const learnerTurns = (u: SpeakingUnit) => u.dialogue.lines.filter((l): l is LearnerTurn => l.kind === "learner");
const withName = (s: string) => s.replace("{name}", "Aziz");
const cues = new Set<string>(SPEAKING_CUES);

describe("speaking course data", () => {
  it("is valid against the zod schema", () => {
    const r = SpeakingCourse.safeParse(SPEAKING);
    if (!r.success) throw new Error(r.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("\n"));
  });

  it("has 10–12 situations in order, each with 2–3 units numbered 1..n", () => {
    expect(SITUATIONS.length).toBeGreaterThanOrEqual(10);
    expect(SITUATIONS.length).toBeLessThanOrEqual(12);
    expect(SITUATIONS.map((s) => s.order)).toEqual(SITUATIONS.map((_, i) => i + 1));
    for (const s of SITUATIONS) {
      const us = unitsOf(s.id);
      expect(us.length, s.id).toBeGreaterThanOrEqual(2);
      expect(us.length, s.id).toBeLessThanOrEqual(3);
      expect(us.map((u) => u.order), s.id).toEqual(us.map((_, i) => i + 1));
    }
    const known = new Set(SITUATIONS.map((s) => s.id));
    for (const u of SPEAKING_UNITS) expect(known.has(u.situationId), u.id).toBe(true);
    expect(speakingPath()).toHaveLength(SPEAKING_UNITS.length);
  });

  it("has no duplicate ids anywhere", () => {
    const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
    expect(dupes(SITUATIONS.map((s) => s.id))).toEqual([]);
    expect(dupes(SPEAKING_UNITS.map((u) => u.id))).toEqual([]);
    expect(dupes(SPEAKING_UNITS.flatMap((u) => u.phrases.map((p) => p.id)))).toEqual([]);
    expect(dupes(SPEAKING_UNITS.flatMap((u) => u.dialogue.lines.map((l) => l.id)))).toEqual([]);
    expect(dupes(SPEAKING.mistakes.map((m) => m.id))).toEqual([]);
  });

  it("every unit is complete: phrases, a dialogue that starts and ends with Buddy, 2+ learner turns, known mistakes", () => {
    const mistakeIds = new Set(SPEAKING.mistakes.map((m) => m.id));
    for (const u of SPEAKING_UNITS) {
      expect(u.phrases.length, u.id).toBeGreaterThanOrEqual(4);
      expect(u.phrases.length, u.id).toBeLessThanOrEqual(8);
      for (const p of u.phrases) {
        expect(p.variants.length, p.id).toBeGreaterThanOrEqual(1);
        expect(p.when_uz.length, p.id).toBeGreaterThan(5);
        expect(p.explain_uz.length, p.id).toBeGreaterThan(5);
      }
      const lines = u.dialogue.lines;
      expect(lines[0].kind, u.id).toBe("buddy");
      expect(lines.at(-1)!.kind, u.id).toBe("buddy");
      expect(learnerTurns(u).length, u.id).toBeGreaterThanOrEqual(2);
      // learner turns never follow each other: Buddy reacts in between
      lines.forEach((l, i) => i > 0 && l.kind === "learner" && expect(lines[i - 1].kind, l.id).toBe("buddy"));
      for (const m of u.mistakes) expect(mistakeIds.has(m), `${u.id}: ${m}`).toBe(true);
    }
  });

  it("learner turns: model and every accept pass the matcher, the model hits no trap, traps are the unit's mistakes", () => {
    for (const u of SPEAKING_UNITS) {
      for (const t of learnerTurns(u)) {
        const m = matchSpoken(t, withName(t.model));
        expect(m.ok, `${t.id} model "${t.model}"`).toBe(true);
        expect(m.mistake, `${t.id} model hits trap ${m.mistake}`).toBeUndefined();
        for (const a of t.accept) expect(matchSpoken(t, a).ok, `${t.id} accept "${a}"`).toBe(true);
        for (const tr of t.traps ?? []) {
          expect(u.mistakes, `${t.id} trap ${tr.mistake}`).toContain(tr.mistake);
          const hit = matchSpoken(t, tr.said);
          expect(hit.ok && hit.mistake, `${t.id} trap "${tr.said}"`).toBe(tr.mistake);
          // a trap is never also listed as a plain accept
          expect(t.accept.map((a) => words(a).join(" ")), t.id).not.toContain(words(tr.said).join(" "));
        }
      }
    }
  });

  it("text hygiene: Latin script only (no Cyrillic), say-it-like-this hints mark stress", () => {
    // only the mistakes' "why" notes may quote the Russian phrase a mistake comes from
    const shown = JSON.stringify({ ...SPEAKING, mistakes: SPEAKING.mistakes.map((m) => ({ ...m, why_uz: "" })) }) + JSON.stringify(SPEAKING_BUDDY);
    expect(shown).not.toMatch(/[Ѐ-ӿ]/);
    for (const u of SPEAKING_UNITS) {
      for (const p of u.phrases) expect(p.how.sounds, p.id).toMatch(/[A-Z]{2,}/);
      for (const t of learnerTurns(u)) expect(t.model_sounds, t.id).toMatch(/[A-Z]{2,}/);
    }
  });
});

describe("animation cues", () => {
  it("one exported list; every spec, fallback and emotion is known", () => {
    expect(Object.keys(CUE_SPECS).sort()).toEqual([...SPEAKING_CUES].sort());
    for (const c of SPEAKING_CUES) {
      const f = CUE_SPECS[c].fallback;
      if (f) expect(GESTURES as readonly string[], c).toContain(f);
    }
    for (const c of SPEAKING_CUES) {
      const n = CUE_SPECS[c].nearest;
      expect(ANIMATOR_CUES as readonly string[], c).toContain(n);
      if ((ANIMATOR_CUES as readonly string[]).includes(c)) expect(n, c).toBe(c);
    }
    for (const must of ["wave", "nod", "shrug", "thumbs_up", "laugh", "think", "listen", "point_to_you", "celebrate", "talk_casual", "oops"]) expect(cues.has(must), must).toBe(true);
  });

  it("every line in the data uses a known cue", () => {
    for (const u of SPEAKING_UNITS) for (const l of u.dialogue.lines) if (l.kind === "buddy") expect(cues.has(l.cue), l.id).toBe(true);
    for (const m of SPEAKING.mistakes) expect(cues.has(m.cue), m.id).toBe(true);
    for (const k of REACTION_KINDS) for (const l of SPEAKING_BUDDY.reactions[k]) expect(cues.has(l.cue), `${k}: ${l.en}`).toBe(true);
    for (const l of SPEAKING_BUDDY.catchphrases) expect(cues.has(l.cue), l.en).toBe(true);
  });
});

describe("speaking-buddy character script", () => {
  it("is valid, has 15–25 unique catchphrases and every reaction kind", () => {
    expect(SpeakingCharacterScript.safeParse(SPEAKING_BUDDY).success).toBe(true);
    const cp = SPEAKING_BUDDY.catchphrases.map((c) => c.en);
    expect(cp.length).toBeGreaterThanOrEqual(15);
    expect(cp.length).toBeLessThanOrEqual(25);
    expect(new Set(cp).size).toBe(cp.length);
    for (const k of REACTION_KINDS) expect(SPEAKING_BUDDY.reactions[k].length, k).toBeGreaterThanOrEqual(3);
    expect(SPEAKING.characterId).toBe("speaking-buddy");
  });
  it("is never mean: no harsh words in his lines", () => {
    const text = JSON.stringify(SPEAKING_BUDDY.reactions) + JSON.stringify(SPEAKING_BUDDY.catchphrases);
    expect(text).not.toMatch(/\b(wrong|stupid|bad answer|no!|fail|dumb)\b/i);
  });
  it("proposes exactly 3 name ideas", () => {
    expect(NAME_IDEAS).toHaveLength(3);
    expect(new Set(NAME_IDEAS.map((n) => n.name)).size).toBe(3);
  });
});

describe("matchSpoken (loose STT check)", () => {
  const turn = { accept: ["i am fine", "fine and you"], traps: [{ said: "normal", mistake: "fine-and-you" }] };
  it("expands contractions, drops punctuation, fillers and case", () => {
    expect(words("Um, I'm FINE, thanks!")).toEqual(["i", "am", "fine", "thanks"]);
    expect(words("I dont know")).toEqual(["i", "do", "not", "know"]);
    expect(words("Whats up")).toEqual(["what", "is", "up"]);
    expect(matchSpoken(turn, "uh I'm fine, thank you")).toMatchObject({ ok: true, matched: "i am fine" });
  });
  it("allows extra words in between and one-letter typos in longer words", () => {
    expect(matchSpoken(turn, "fine thanks and you").ok).toBe(true);
    expect(matchSpoken({ accept: ["delicious"] }, "it is delicius").ok).toBe(true);
    expect(matchSpoken({ accept: ["hi"] }, "ho").ok).toBe(false); // short words must be exact
  });
  it("traps count as said but name the mistake; they need an exact run of words", () => {
    expect(matchSpoken(turn, "normal")).toMatchObject({ ok: true, mistake: "fine-and-you" });
    const art = { accept: ["a student"], traps: [{ said: "i am student", mistake: "article-missing" }] };
    expect(matchSpoken(art, "I'm student")).toMatchObject({ ok: true, mistake: "article-missing" });
    expect(matchSpoken(art, "I'm a student").mistake).toBeUndefined();
  });
  it("silence and unrelated speech", () => {
    expect(matchSpoken(turn, "")).toEqual({ ok: false, silent: true });
    expect(matchSpoken(turn, "um uh")).toEqual({ ok: false, silent: true });
    expect(matchSpoken(turn, "I like pizza")).toEqual({ ok: false, silent: false });
  });
});

describe("role-play prompt + mock", () => {
  const unit = SPEAKING_UNITS[0];

  it("the system prompt carries the role, the phrases, the rules, the cue list and the JSON format", () => {
    const p = speakingRolePlayPrompt({ unit, grade: 6, name: "Tyler" });
    expect(p).toContain("You are Tyler");
    expect(p).toContain(unit.dialogue.partner);
    for (const ph of unit.phrases) expect(p).toContain(ph.en);
    for (const c of SPEAKING_CUES) expect(p).toContain(c);
    expect(p).toContain('"better"');
    expect(p).toContain("tip_uz");
    const msgs = speakingRolePlayMessages({ unit }, [{ role: "buddy", text: "Hey!" }], "hi");
    expect(msgs.map((m) => m.role)).toEqual(["system", "assistant", "user"]);
  });

  it("mock: walking every unit with its model answers reaches the end", () => {
    for (const u of SPEAKING_UNITS) {
      expect(rolePlayOpening(u).reply.length, u.id).toBeGreaterThan(0);
      const turns = learnerTurns(u);
      turns.forEach((t, k) => {
        const r = mockRolePlayReply(u, k, withName(t.model));
        expect(r.advanced, t.id).toBe(true);
        expect(r.better, t.id).toBeNull();
        expect(r.done, t.id).toBe(k === turns.length - 1);
        expect(cues.has(r.cue), t.id).toBe(true);
      });
      expect(mockRolePlayReply(u, turns.length, "anything").done).toBe(true);
    }
  });

  it("mock: a miss gives the model answer + hint and does not advance; silence asks to speak up", () => {
    const miss = mockRolePlayReply(unit, 1, "banana elephant");
    expect(miss.advanced).toBe(false);
    expect(miss.reply).toContain(learnerTurns(unit)[1].model);
    expect(miss.tip_uz).toBe(learnerTurns(unit)[1].hint_uz);
    const quiet = mockRolePlayReply(unit, 0, "");
    expect(quiet.advanced).toBe(false);
    expect(quiet.cue).toBe("cup_ear");
  });

  it("mock: a trapped mistake is recast in `better` and the scene goes on", () => {
    const r = mockRolePlayReply(unit, 1, "normal");
    expect(r.advanced).toBe(true);
    expect(r.better?.try).toBe("I'm fine, thanks. And you?");
  });

  it("parseRolePlayReply accepts fenced JSON and rejects junk", () => {
    const ok = parseRolePlayReply('```json\n{"reply":"Cool! Ready for class?","cue":"thumbs_up","better":null}\n```');
    expect(ok.ok && ok.value.reply).toBe("Cool! Ready for class?");
    expect(parseRolePlayReply("sorry, no").ok).toBe(false);
    const badCue = parseRolePlayReply('{"reply":"Hi!","cue":"backflip"}');
    expect(badCue.ok && badCue.value.cue).toBe("talk_casual");
  });

  it("rolePlayTurn: mock never calls the LLM; live validates, retries once, then falls back", async () => {
    const base = { unit, history: [], learnerText: "hi", step: 0 };
    const llm = (answers: string[]): LLM & { complete: ReturnType<typeof vi.fn> } => {
      const complete = vi.fn(async () => answers.shift() ?? "");
      return { complete, stream: async function* () {} } as never;
    };
    const never = llm([]);
    expect((await rolePlayTurn({ ...base, mock: true, llm: never })).source).toBe("mock");
    expect(never.complete).not.toHaveBeenCalled();

    const good = llm(['{"reply":"Hey! How are you?","cue":"wave"}']);
    expect(await rolePlayTurn({ ...base, mock: false, llm: good })).toMatchObject({ source: "llm", reply: "Hey! How are you?" });

    const retry = llm(["nope", '{"reply":"Nice!","cue":"nod"}']);
    expect((await rolePlayTurn({ ...base, mock: false, llm: retry })).source).toBe("llm");
    expect(retry.complete).toHaveBeenCalledTimes(2);

    const broken = llm(["nope", "still nope"]);
    const fb = await rolePlayTurn({ ...base, mock: false, llm: broken });
    expect(fb.source).toBe("fallback");
    expect(fb.reply.length).toBeGreaterThan(0);
  });
});

describe("voiced units (owner budget, 8 Dec)", () => {
  it("voices only the 6 First steps units", async () => {
    const { VOICED_SPEAKING_UNITS, speakingVoiced } = await import("./voice");
    const { FIRST_STEPS_UNITS } = await import("./units/firstSteps");
    const { SPEAKING_UNITS } = await import("./index");
    expect(VOICED_SPEAKING_UNITS.size).toBe(6);
    for (const u of FIRST_STEPS_UNITS) expect(speakingVoiced(u.id)).toBe(true);
    expect(SPEAKING_UNITS.filter((u) => !speakingVoiced(u.id))).toHaveLength(SPEAKING_UNITS.length - 6);
  });
});

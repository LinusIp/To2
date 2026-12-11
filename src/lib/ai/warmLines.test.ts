// The warm list must contain EVERY line the real runner says (same text, same emotion), or a warm-up would fill cache
// keys a lesson never reads. Plays each bundled lesson for each Tripo tutor through runLesson with a fake voice.
import { describe, expect, it } from "vitest";
import { LESSON_SCRIPTS } from "@/data/lessons";
import { runLesson, type RunnerIO, type RunnerSpeech, type RunnerStage, type RunnerState } from "@/lib/lesson/runner";
import type { AskStep, LessonScript, Step } from "@/lib/lesson/script";
import { checkAnswer } from "@/lib/learning/checker";
import { speakMath } from "./speakMath";
import { fixedWarmLines, lessonWarmLines, pinnedWarmLines } from "./warmLines";
import { ttsText } from "./ttsText";

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const TUTORS = ["ziyo", "lola", "blokbek"] as const;

function fakeStage(): RunnerStage<number> {
  return {
    tutor: { say: async () => {}, lookAt: () => {}, gesture: async () => {}, walkTo: async () => {}, write: async () => {}, penUp: () => {}, event: () => {}, setCalm: () => {} },
    board: { run: async () => {}, clear: async () => {}, strokePath: () => [] },
    flatToWorld: () => 0,
    spots: { board: 0, front: 0 },
  };
}

function speech(): RunnerSpeech {
  let r!: () => void;
  const ended = new Promise<void>((x) => (r = x));
  setTimeout(r, 0);
  return { started: Promise.resolve(1000), ended, pause() {}, resume() {}, stop: () => r(), position: () => 0 };
}

/** Play a lesson the way StageLesson does (confirmRight, speakMath reveal); `wrongFirst` tries every wrong answer first. */
async function play(script: LessonScript, tutorId: string, wrongFirst: boolean, interrupt?: Step[]) {
  const said: { text: string; emotion: string }[] = [];
  const io: RunnerIO = {
    speak: (text, o) => (said.push({ text: ttsText(text), emotion: o.emotion ?? "neutral" }), speech()),
    // a talk's English lines go to the English voice (StageLesson: /api/english/say), never /api/tts
    speakEnglish: () => speech(),
    check: async (step, given) => ({ correct: checkAnswer(step.expect, given).correct, xp: 1 }),
    interrupt: async () => interrupt ?? [],
    spokenAnswer: speakMath,
    sleep: () => tick(),
  };
  const run = runLesson(script, fakeStage(), io, { confirmRight: true, tutorId });
  const tried = new Map<string, number>();
  let barged = false;
  const wrongs = (a: AskStep) => [...(a.distractors ?? []).map((d) => d.answer), "zzz-not-an-answer"];
  for (let guard = 0; guard < 20000; guard++) {
    const s: RunnerState = run.state();
    if (s.status === "done") break;
    if (interrupt && !barged && s.status === "speaking" && s.index === 1) {
      barged = run.bargeIn();
      if (barged) {
        await run.question("Nega?");
        for (let i = 0; i < 200 && run.state().status !== "checking"; i++) await tick();
        for (let i = 0; i < 20; i++) await tick();
        run.continue();
      }
    }
    if (s.awaitingNext) run.next();
    else if (s.status === "awaiting" && s.ask && s.activity === "waiting") {
      const a = s.ask.step;
      const n = tried.get(a.id) ?? 0;
      const w = wrongs(a);
      if (wrongFirst && n < w.length) {
        tried.set(a.id, n + 1);
        run.answer(w[n]);
      } else if (wrongFirst && s.ask.canShowAnswer && n === w.length) {
        tried.set(a.id, n + 1);
        run.showAnswer();
      } else run.answer(a.expect.answer);
    }
    await tick();
  }
  expect(run.state().status).toBe("done");
  return said;
}

describe("warm lines = what the runner says", () => {
  const scripts = Object.values(LESSON_SCRIPTS);

  it("covers every bundled lesson for every Tripo tutor (right path + every wrong answer, hint and reveal)", async () => {
    expect(scripts.length).toBeGreaterThanOrEqual(9);
    for (const tutorId of TUTORS)
      for (const script of scripts) {
        const warm = new Set(lessonWarmLines(script, tutorId).map((l) => `${l.emotion}|${l.text}`));
        const said = [...(await play(script, tutorId, false)), ...(await play(script, tutorId, true))];
        const missing = said.filter((l) => !warm.has(`${l.emotion}|${l.text}`));
        expect(missing, `${script.skillId} × ${tutorId}`).toEqual([]);
        expect(JSON.stringify([...warm])).not.toContain("{tutor}");
      }
    // 29 lessons × 3 tutors ≈ 90 s on its own (English lessons ~2.5 s each); more under a parallel run
  }, 300_000);

  it("QA B1: for each tutor the runner says exactly the warm text of every {tutor} line; never another tutor's name", async () => {
    const withToken = scripts.filter((sc) => JSON.stringify(sc).includes("{tutor}"));
    expect(withToken.length).toBeGreaterThan(0);
    const names = { ziyo: "Ziyo", lola: "Lola", blokbek: "Blokbek" } as const;
    for (const tutorId of TUTORS)
      for (const script of withToken.slice(0, 4)) {
        const said = await play(script, tutorId, false);
        const warm = new Set(lessonWarmLines(script, tutorId).map((l) => l.text));
        for (const l of said) expect(warm.has(l.text), `${script.skillId} × ${tutorId}: ${l.text}`).toBe(true);
        // every say line written with {tutor} comes out with THIS tutor's name (not the script's tutorId, not "ustoz")
        for (const st of script.steps) {
          if (st.kind !== "say" || !st.text.includes("{tutor}")) continue;
          const want = ttsText(st.text.replace(/\{tutor\}/g, names[tutorId]));
          expect(said.map((l) => l.text), `${script.skillId} × ${tutorId}`).toContain(want);
        }
      }
  }, 120_000);

  it("the check line and the fallback answer after a failed barge-in are in the fixed list", async () => {
    const fixed = new Set(fixedWarmLines().map((l) => `${l.emotion}|${l.text}`));
    const script = LESSON_SCRIPTS["frac-add-unlike"];
    const said = await play(script, "ziyo", false, []); // interrupt answers nothing → NO_ANSWER_LINE + check
    const lesson = new Set(lessonWarmLines(script, "ziyo").map((l) => `${l.emotion}|${l.text}`));
    const extra = said.filter((l) => !lesson.has(`${l.emotion}|${l.text}`));
    expect(extra.length).toBeGreaterThan(0);
    for (const l of extra) expect(fixed.has(`${l.emotion}|${l.text}`), l.text).toBe(true);
  });

  it("pinned demo answers: per tutor, filled, sanitised, never the check line", () => {
    for (const t of TUTORS) {
      const p = pinnedWarmLines(t);
      expect(p.length).toBeGreaterThan(0);
      expect(p.some((l) => /Tushunarli bo'ldimi/.test(l.text))).toBe(false);
      expect(JSON.stringify(p)).not.toMatch(/\{tutor\}|‘/);
    }
  });

  it("TTS text is ASCII ' and the tutor's name", () => {
    const s: LessonScript = { id: "x", skillId: "x", title: "x", steps: [{ kind: "say", id: "a", text: "Salom! Men {tutor}man, o‘rganamiz.", emotion: "happy" }] };
    expect(lessonWarmLines(s, "ziyo")).toEqual([{ text: "Salom! Men Ziyoman, o'rganamiz.", emotion: "happy", kind: "say", from: "a" }]);
  });
});

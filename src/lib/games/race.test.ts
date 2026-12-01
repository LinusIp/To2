import { describe, expect, it } from "vitest";
import { seeded, type Rng } from "@/data/problems";
import type { GameQuestion } from "./questions";
import {
  assignLevels,
  BOT_SLOWER,
  boostScale,
  CALM_BOT_STEP,
  CHECKPOINTS,
  checkpointAt,
  COUNTDOWN_MS,
  fmtRaceTime,
  isRecord,
  lapOf,
  LAPS,
  MAX_BOT_LEAD,
  pickAt,
  predictRaceMs,
  PREDICT_SIGMA,
  profileFrom,
  raceReducer,
  raceXp,
  rightCount,
  SPIN_MS,
  startRace,
  stepLevel,
  threeChoices,
  type RaceProfile,
  type RaceQ,
  type RaceState,
} from "./race";

const mkQ = (i: number, level = i % 3): RaceQ => ({
  id: `q${i}`,
  skillId: "nat-mul",
  q: `${i} × 2`,
  hint: "",
  choices: [String(i * 2), String(i * 2 + 1), String(i * 2 + 2)],
  correct: 0,
  expect: { kind: "number", answer: String(i * 2) },
  level,
});
const POOL = Array.from({ length: 30 }, (_, i) => mkQ(i));
const P: RaceProfile = { usualMs: 4000, accuracy: 0.8 };

const tick = (s: RaceState, dt = 16) => raceReducer(s, { type: "tick", dt });
const run = (s: RaceState, ms: number, dt = 16) => {
  for (let t = 0; t < ms; t += dt) s = tick(s, Math.min(dt, ms - t));
  return s;
};
const go = (mode: "race" | "calm" = "race", profile = P) => {
  const s = startRace({ mode, pool: POOL, profile });
  return mode === "race" ? run(s, COUNTDOWN_MS) : s;
};
const answerRight = (s: RaceState) => raceReducer(s, { type: "answer", choice: s.current!.q.correct });
const answerWrong = (s: RaceState) => raceReducer(s, { type: "answer", choice: (s.current!.q.correct + 1) % s.current!.q.choices.length });

/** drive a whole race with a simulated child (answer time = usual × lognormal(σ), right with p = acc) */
function simulate(seed: number, o: { profile: RaceProfile; sigma: number; acc: number; mode?: "race" | "calm" }) {
  const r: Rng = seeded(seed);
  const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  let s = startRace({ mode: o.mode ?? "race", pool: POOL, profile: o.profile });
  let plan: { at: number; right: boolean; shown: number } | null = null;
  let maxLead = 0;
  let guard = 0;
  while (s.phase !== "finished" && guard++ < 100_000) {
    if (s.current && (!plan || plan.shown !== s.current.shownAt + s.current.slot * 1e9)) {
      plan = { at: o.profile.usualMs * Math.exp(o.sigma * normal()), right: r() < o.acc, shown: s.current.shownAt + s.current.slot * 1e9 };
    }
    if (s.current && plan && (s.mode === "calm" || s.t - s.current.shownAt >= plan.at)) {
      s = raceReducer(s, { type: "answer", choice: plan.right ? s.current.q.correct : (s.current.q.correct + 1) % 3, ms: Math.round(plan.at) });
      plan = null;
    }
    s = tick(s, 50);
    maxLead = Math.max(maxLead, s.bot - s.me);
  }
  return { s, maxLead };
}

describe("race: countdown, laps and checkpoints", () => {
  it("counts down 3 s, then shows the first question at the start line", () => {
    let s = startRace({ mode: "race", pool: POOL, profile: P });
    expect(s.phase).toBe("countdown");
    s = run(s, COUNTDOWN_MS - 20);
    expect(s.phase).toBe("countdown");
    expect(s.me).toBe(0);
    s = run(s, 40);
    expect(s.phase).toBe("racing");
    expect(s.event?.kind).toBe("go");
    expect(s.current?.slot).toBe(0);
  });

  it("the cars move all the time, even while a question is open", () => {
    let s = go();
    const me0 = s.me;
    s = run(s, 1000);
    expect(s.me).toBeGreaterThan(me0);
    expect(s.bot).toBeGreaterThan(0);
    expect(s.current).not.toBeNull();
  });

  it("2 laps, 8 checkpoints: question k only shows once the car reaches checkpoint k", () => {
    expect(LAPS).toBe(2);
    expect(CHECKPOINTS).toBe(8);
    expect(lapOf(0.1)).toBe(1);
    expect(lapOf(0.6)).toBe(2);
    expect(lapOf(1)).toBe(2);
    let s = go();
    s = answerRight(s);
    s = run(s, 400);
    expect(s.current).toBeNull(); // driving to checkpoint 1
    while (!s.current && s.phase === "racing") s = tick(s);
    expect(s.current?.slot).toBe(1);
    expect(s.me).toBeGreaterThanOrEqual(checkpointAt(1) - 1e-6);
  });

  it("answering all 8 right finishes the race with 8 attempts and a time", () => {
    let s = go();
    while (s.phase !== "finished") {
      if (s.current) s = answerRight(s);
      s = tick(s);
    }
    expect(s.attempts).toHaveLength(8);
    expect(rightCount(s)).toBe(8);
    expect(s.finishMs).toBeGreaterThan(0);
    expect(s.won).toBe(true);
  });
});

describe("race: nitro", () => {
  it("scales the boost with the child's own usual answer time (0.5…2)", () => {
    expect(boostScale(4000, 4000)).toBe(1);
    expect(boostScale(4000, 2000)).toBe(2);
    expect(boostScale(4000, 1000)).toBe(2);
    expect(boostScale(4000, 8000)).toBe(0.5);
  });

  it("a fast answer gives a longer boost than a slow one", () => {
    const at = (ms: number) => {
      let s = run(go(), ms);
      s = answerRight(s);
      return s.nitroUntil - s.t;
    };
    expect(at(1000)).toBeGreaterThan(at(4000));
    expect(at(4000)).toBeGreaterThan(at(8000));
  });

  it("the same answer time is worth the same for a slow and a fast child (scaled to them)", () => {
    const gain = (usualMs: number) => {
      let s = go("race", { usualMs, accuracy: 0.8 });
      s = run(s, usualMs);
      const before = s.me;
      s = answerRight(s);
      s = run(s, usualMs);
      return s.me - before;
    };
    expect(gain(3000)).toBeCloseTo(gain(6000), 2);
  });

  it("3 right in a row = a super boost, and the meter starts again", () => {
    let s = go();
    const kinds: string[] = [];
    for (let i = 0; i < 4; i++) {
      while (!s.current) s = tick(s);
      s = answerRight(s);
      kinds.push(s.event!.kind);
      if (i === 2) expect(s.nitroMult).toBeGreaterThan(2.5);
    }
    expect(kinds).toEqual(["boost", "boost", "super", "boost"]);
    expect(s.supers).toBe(1);
    expect(s.chain).toBe(1);
  });
});

describe("race: wrong answers", () => {
  it("spins out for 0.8 s (no movement), drops nitro and the meter", () => {
    let s = go();
    s = answerRight(s);
    while (!s.current) s = tick(s);
    s = answerWrong(s);
    expect(s.event?.kind).toBe("spin");
    expect(s.nitroUntil).toBe(0);
    expect(s.chain).toBe(0);
    const me = s.me;
    s = run(s, SPIN_MS - 20);
    expect(s.me).toBeCloseTo(me, 9);
    s = run(s, 100);
    expect(s.me).toBeGreaterThan(me);
  });

  it("keeps the right answer for the amber feedback", () => {
    let s = go();
    const q = s.current!.q;
    s = answerWrong(s);
    expect(s.last).toMatchObject({ right: false });
    expect(s.last!.q.choices[s.last!.q.correct]).toBe(q.choices[q.correct]);
  });

  it("the missed question comes back 2 checkpoints later", () => {
    let s = go();
    while (!s.current) s = tick(s);
    const missed = s.current!.q.id; // slot 0
    s = answerWrong(s);
    const shown: string[] = [];
    while (s.phase !== "finished") {
      if (s.current) {
        shown.push(s.current.q.id);
        s = answerRight(s);
      }
      s = tick(s);
    }
    expect(shown[1]).toBe(missed); // slot 2 = the 2nd question after the miss... (slot 1 new, slot 2 back)
    expect(s.attempts.filter((a) => a.id === missed)).toHaveLength(2);
  });

  it("a miss at the last checkpoint is asked again straight away", () => {
    let s = go();
    let asked = 0;
    while (s.phase === "racing" && asked < 7) {
      if (s.current) {
        s = answerRight(s);
        asked++;
      }
      s = tick(s);
    }
    while (!s.current) s = tick(s);
    expect(s.current.slot).toBe(7);
    const id = s.current.q.id;
    s = answerWrong(s);
    s = run(s, 1300);
    expect(s.current?.q.id).toBe(id);
  });
});

describe("race: Blokbek", () => {
  it("aims ~5 % slower than the child's predicted time", () => {
    const s = startRace({ mode: "race", pool: POOL, profile: P });
    expect(1 / s.botSpeed).toBeCloseTo(BOT_SLOWER * predictRaceMs(P), 0);
    expect(predictRaceMs({ usualMs: 8000, accuracy: 0.8 })).toBeGreaterThan(predictRaceMs(P));
    expect(predictRaceMs({ usualMs: 4000, accuracy: 0.6 })).toBeGreaterThan(predictRaceMs(P));
  });

  it("is never more than 15 % of the track ahead (rubber band)", () => {
    let s = go();
    s = run(s, 0.8 / s.botSpeed, 50); // the child never answers: Blokbek's schedule would be far ahead by now
    expect(s.botFinishMs).toBeNull();
    expect(s.bot - s.me).toBeLessThanOrEqual(MAX_BOT_LEAD + 1e-9);
    expect(s.bot - s.me).toBeGreaterThan(MAX_BOT_LEAD - 0.01);
    // …and he goes back to his own pace without jumping once the child is ahead
    const before = s.bot;
    s = run(s, 50, 50);
    expect(s.bot - before).toBeLessThanOrEqual(s.cruise * 50 + 1e-9);
    for (let seed = 1; seed <= 200; seed++) {
      expect(simulate(seed, { profile: P, sigma: 0.6, acc: 0.5 }).maxLead).toBeLessThanOrEqual(MAX_BOT_LEAD + 1e-9);
    }
  });

  it("a child playing like their profile wins 60–70 % of 1000 seeded races", () => {
    let wins = 0;
    for (let seed = 1; seed <= 1000; seed++) if (simulate(seed, { profile: P, sigma: PREDICT_SIGMA, acc: P.accuracy }).s.won) wins++;
    expect(wins / 1000).toBeGreaterThanOrEqual(0.6);
    expect(wins / 1000).toBeLessThanOrEqual(0.7);
  });

  it("…and so do 1000 races of fast, slow, sure and unsure children together (each 55–75 %)", () => {
    const kids: RaceProfile[] = [P, { usualMs: 2500, accuracy: 0.9 }, { usualMs: 9000, accuracy: 0.7 }, { usualMs: 6000, accuracy: 0.6 }];
    const wins = kids.map(() => 0);
    for (let seed = 1; seed <= 1000; seed++) if (simulate(seed, { profile: kids[seed % 4], sigma: PREDICT_SIGMA, acc: kids[seed % 4].accuracy }).s.won) wins[seed % 4]++;
    const total = wins.reduce((a, b) => a + b, 0) / 1000;
    expect(total).toBeGreaterThanOrEqual(0.6);
    expect(total).toBeLessThanOrEqual(0.7);
    for (const w of wins) {
      expect(w / 250).toBeGreaterThanOrEqual(0.55);
      expect(w / 250).toBeLessThanOrEqual(0.75);
    }
  });
});

describe("race: difficulty", () => {
  it("one step harder after 2 right, one step easier after a miss, within 0…2", () => {
    expect(stepLevel(1, 0, true)).toEqual({ level: 1, atLevel: 1 });
    expect(stepLevel(1, 1, true)).toEqual({ level: 2, atLevel: 0 });
    expect(stepLevel(2, 1, true)).toEqual({ level: 2, atLevel: 0 });
    expect(stepLevel(1, 1, false)).toEqual({ level: 0, atLevel: 0 });
    expect(stepLevel(0, 0, false)).toEqual({ level: 0, atLevel: 0 });
  });

  it("the race picks the next question at the current level", () => {
    let s = go();
    expect(s.current!.q.level).toBe(1);
    s = answerRight(s);
    while (!s.current) s = tick(s);
    expect(s.current.q.level).toBe(1);
    s = answerRight(s);
    while (!s.current) s = tick(s);
    expect(s.level).toBe(2);
    expect(s.current.q.level).toBe(2);
    s = answerWrong(s);
    expect(s.level).toBe(1);
  });

  it("pickAt falls back to the nearest level and never repeats until the pool runs out", () => {
    const pool = [mkQ(1, 0), mkQ(2, 0), mkQ(3, 2)];
    expect(pickAt(pool, [], 1)?.id).toBe("q1");
    expect(pickAt(pool, ["q1", "q2"], 0)?.id).toBe("q3");
    expect(pickAt(pool, ["q1", "q2", "q3"], 0)?.id).toBe("q1");
    expect(pickAt([], [], 1)).toBeNull();
  });

  it("assignLevels ranks harder-looking questions higher and keeps 3 choices", () => {
    const qs: GameQuestion[] = [
      { id: "a", skillId: "s", q: "2 + 3", hint: "", choices: ["5", "6", "4", "7"], correct: 0, expect: { kind: "number", answer: "5" } },
      { id: "b", skillId: "s", q: "3/4 + 5/6", hint: "", choices: ["19/12", "8/10", "2", "1"], correct: 0, expect: { kind: "fraction", answer: "19/12" } },
      { id: "c", skillId: "s", q: "12 × 4", hint: "", choices: ["48", "44", "52", "46"], correct: 0, expect: { kind: "number", answer: "48" } },
    ];
    const lv = assignLevels(qs);
    expect(lv.map((q) => q.level)).toEqual([0, 2, 1]);
    expect(lv.every((q) => q.choices.length === 3 && q.choices[q.correct] === qs.find((x) => x.id === q.id)!.choices[0])).toBe(true);
    expect(threeChoices(lv[0])).toBe(lv[0]);
  });
});

describe("race: calm mode", () => {
  it("is turn-based: no countdown, no clock movement, Blokbek moves only after an answer", () => {
    let s = go("calm");
    expect(s.phase).toBe("racing");
    expect(s.current).not.toBeNull();
    s = run(s, 30_000);
    expect(s.me).toBe(0);
    expect(s.bot).toBe(0);
    s = answerRight(s);
    expect(s.me).toBeCloseTo(1 / CHECKPOINTS);
    expect(s.bot).toBeCloseTo(CALM_BOT_STEP);
  });

  it("a wrong answer never spins out: no movement for me, the question returns later", () => {
    let s = go("calm");
    const id = s.current!.q.id;
    s = answerWrong(s);
    expect(s.event?.kind).toBe("wrong");
    expect(s.spinUntil).toBe(0);
    expect(s.me).toBe(0);
    expect(s.requeue.map((r) => r.q.id)).toEqual([id]);
    s = run(s, 2000);
    expect(s.current).not.toBeNull();
  });

  it("8 right answers win; Blokbek stays within 15 %; no record in calm mode", () => {
    let s = go("calm");
    while (s.phase !== "finished") {
      if (s.current) s = answerRight(s);
      s = tick(s, 100);
      expect(s.bot - s.me).toBeLessThanOrEqual(MAX_BOT_LEAD + 1e-9);
    }
    expect(s.won).toBe(true);
    expect(s.finishMs).toBeNull();
    expect(isRecord(null, s.finishMs, "calm")).toBe(false);
  });

  it("many misses let Blokbek win, but the child still finishes", () => {
    let s = go("calm");
    let k = 0;
    for (let guard = 0; s.phase !== "finished" && guard < 5000; guard++) {
      if (s.current) s = k++ % 2 ? answerRight(s) : answerWrong(s);
      s = tick(s, 100);
    }
    expect(s.won).toBe(false);
    expect(s.me).toBe(1);
    expect(s.attempts.length).toBeGreaterThan(CHECKPOINTS); // calm keeps asking past 8 until the flag
  });
});

describe("race: profile, XP and record", () => {
  it("profile = median time + accuracy of the last 20 answers, defaults when too few", () => {
    expect(profileFrom([])).toEqual({ usualMs: 5000, accuracy: 0.8 });
    const h = [3000, 5000, 4000, 100_000].map((ms, i) => ({ ms, right: i !== 3 }));
    expect(profileFrom(h)).toEqual({ usualMs: 4500, accuracy: 0.75 });
    expect(profileFrom(Array.from({ length: 5 }, () => ({ ms: 10, right: true }))).usualMs).toBe(1500);
  });

  it("XP = 10 + 2 per right + 5 win + 5 record", () => {
    expect(raceXp({ right: 0, won: false, record: false })).toBe(10);
    expect(raceXp({ right: 7, won: true, record: false })).toBe(29);
    expect(raceXp({ right: 8, won: true, record: true })).toBe(36);
  });

  it("the record is the lowest race time", () => {
    expect(isRecord(null, 48_000, "race")).toBe(true);
    expect(isRecord(52_000, 48_000, "race")).toBe(true);
    expect(isRecord(48_000, 48_000, "race")).toBe(false);
    expect(isRecord(40_000, 48_000, "race")).toBe(false);
    expect(isRecord(52_000, null, "race")).toBe(false);
    expect(fmtRaceTime(48_400)).toBe("0:48");
    expect(fmtRaceTime(61_000)).toBe("1:01");
  });
});

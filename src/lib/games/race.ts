// Tezkor hisob v4 — a real race against Blokbek (pure reducer, no DOM, no timers; unit-tested in race.test.ts).
//
// Design (one paragraph): a 3-2-1 countdown, then both cars drive all the time. The track is 2 laps with 4 checkpoints
// each (8 in all); reaching checkpoint k shows question k (one big question, 3 big answer blocks). A right answer
// fires nitro, and the boost is bigger the faster you answered compared with YOUR usual answer time; 3 right in a row
// fires a super boost. A wrong answer spins the car out for 0.8 s, shows the right answer in amber, and that question
// comes back 2 checkpoints later (or straight after the 8th). Blokbek drives at a steady speed aimed ~5 % slower
// than your predicted race time (so a typical child wins ~60–70 % of races) and is rubber-banded so he is never more
// than 15 % of the track ahead. Difficulty steps up after 2 right and down after a miss. Calm mode ("Sokin") is
// turn-based: no clock, no spin-out — a right answer moves you one checkpoint, then Blokbek moves a little.
// XP = 10 + 2 per right answer + 5 for a win + 5 for a record; the record is the best finish time (race mode only).
import type { GameQuestion } from "./questions";

export const LAPS = 2;
export const CHECKPOINTS = 8;
export const PER_LAP = CHECKPOINTS / LAPS;
export const COUNTDOWN_MS = 3000;
export const SPIN_MS = 800;
/** Blokbek aims this much slower than the child's predicted race time */
export const BOT_SLOWER = 1.05;
/** Blokbek is never further ahead than this share of the track */
export const MAX_BOT_LEAD = 0.15;
/** the cruise time of one checkpoint segment = SEG_FACTOR × the child's usual answer time */
export const SEG_FACTOR = 2;
/** speed while boosting = cruise × (1 + gain) */
export const NITRO_GAIN = 1.5;
export const SUPER_GAIN = 2.5;
/** a boost lasts usualMs × factor × (usual / actual answer time, clamped to 0.5…2) */
export const NITRO_MS_FACTOR = 1;
export const SUPER_MS_FACTOR = 1.5;
export const SUPER_CHAIN = 3;
export const DEFAULT_USUAL_MS = 5000;
export const MIN_USUAL_MS = 1500;
export const MAX_USUAL_MS = 15000;
export const DEFAULT_ACCURACY = 0.8;
/** calm mode: Blokbek's step after each of your answers (a right answer moves you a whole checkpoint) */
export const CALM_BOT_STEP = 0.8 / CHECKPOINTS;
export const LEVELS = 3;
export const START_LEVEL = 1;
/** right answers in a row (at one level) before the questions get one step harder */
export const UP_AFTER = 2;
/** how long the right/wrong feedback stays before the next question can show */
export const HOLD_MS = { race: { right: 300, wrong: 1200 }, calm: { right: 700, wrong: 1800 } } as const;

export type RaceMode = "race" | "calm";
export type RaceQ = GameQuestion & { level: number };
export interface RaceProfile {
  /** the child's usual (median) answer time, ms */
  usualMs: number;
  /** share of right answers, 0…1 */
  accuracy: number;
}
export interface Attempt {
  id: string;
  q: string;
  given: string;
  answer: string;
  right: boolean;
  ms: number;
  level: number;
}
export type RaceEvent = { n: number; kind: "go" | "boost" | "super" | "spin" | "right" | "wrong" | "botFinish" | "finish" };

export interface RaceState {
  mode: RaceMode;
  phase: "countdown" | "racing" | "finished";
  countdown: number;
  /** race clock, ms since GO (calm mode also ticks it, only for the feedback holds) */
  t: number;
  me: number;
  bot: number;
  cruise: number;
  botSpeed: number;
  profile: RaceProfile;
  predictedMs: number;
  spinUntil: number;
  nitroUntil: number;
  nitroMult: number;
  /** the nitro meter: right answers in a row towards the super boost (0…2) */
  chain: number;
  streak: number;
  bestStreak: number;
  supers: number;
  level: number;
  atLevel: number;
  /** questions shown so far = the slot of the next one (slot k < 8 waits for checkpoint k) */
  slot: number;
  current: { q: RaceQ; shownAt: number; slot: number } | null;
  holdUntil: number;
  requeue: { q: RaceQ; due: number }[];
  pool: RaceQ[];
  used: string[];
  attempts: Attempt[];
  last: { q: RaceQ; choice: number; right: boolean } | null;
  finishMs: number | null;
  botFinishMs: number | null;
  won: boolean | null;
  event: RaceEvent | null;
}

export type RaceAction = { type: "tick"; dt: number } | { type: "answer"; choice: number; ms?: number };

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const checkpointAt = (k: number) => k / CHECKPOINTS;
/** which lap a position is on, 1-based (the finish line counts as the last lap) */
export const lapOf = (pos: number) => Math.min(LAPS, Math.floor(pos * LAPS) + 1);

// ---------- difficulty ----------

/** A rough "how hard is this" score for a 3-choice question: more digits, fractions, decimals and negatives = harder. */
export function questionScore(q: Pick<GameQuestion, "q" | "choices" | "correct">): number {
  const text = q.q;
  const ans = q.choices[q.correct] ?? "";
  const digits = [...text.matchAll(/\d+/g)].reduce((n, m) => n + m[0].length, 0);
  let s = digits + ans.replace(/\s/g, "").length;
  if (/\d\s*\/\s*\d/.test(text + " " + ans)) s += 3;
  if (/\d,\d|\d\.\d/.test(text + " " + ans)) s += 3;
  if (/[-−]\s*\d|\(\s*-/.test(text) || ans.startsWith("-") || ans.startsWith("−")) s += 2;
  if (/[x×·*÷:]/.test(text)) s += 1;
  return s;
}

/** Split a pool into LEVELS equal-ish steps by questionScore (stable), keeping the pool order inside a step. */
export function assignLevels(qs: GameQuestion[]): RaceQ[] {
  const ranked = qs.map((q, i) => ({ i, s: questionScore(q) })).sort((a, b) => a.s - b.s || a.i - b.i);
  const level = new Map<number, number>();
  ranked.forEach((r, k) => level.set(r.i, Math.min(LEVELS - 1, Math.floor((k * LEVELS) / Math.max(1, ranked.length)))));
  return qs.map((q, i) => ({ ...threeChoices(q), level: level.get(i) ?? START_LEVEL }));
}

/** The race shows three answer blocks: the right one plus the first two others, order kept. */
export function threeChoices<Q extends GameQuestion>(q: Q): Q {
  if (q.choices.length <= 3) return q;
  const right = q.choices[q.correct];
  const others = q.choices.filter((_, k) => k !== q.correct).slice(0, 2);
  const choices = q.choices.filter((c) => c === right || others.includes(c));
  return { ...q, choices, correct: choices.indexOf(right) };
}

/** one step harder after UP_AFTER right answers at a level, one step easier after a miss */
export function stepLevel(level: number, atLevel: number, right: boolean): { level: number; atLevel: number } {
  if (!right) return { level: Math.max(0, level - 1), atLevel: 0 };
  const n = atLevel + 1;
  if (n >= UP_AFTER) return { level: Math.min(LEVELS - 1, level + 1), atLevel: 0 };
  return { level, atLevel: n };
}

/** the first unused pool question at `level` (else the nearest level; an exhausted pool repeats the oldest one) */
export function pickAt(pool: RaceQ[], used: string[], level: number): RaceQ | null {
  if (!pool.length) return null;
  const seen = new Set(used);
  for (let d = 0; d < LEVELS; d++) {
    for (const l of d === 0 ? [level] : [level - d, level + d]) {
      const q = pool.find((p) => p.level === l && !seen.has(p.id));
      if (q) return q;
    }
  }
  const unused = pool.find((p) => !seen.has(p.id));
  if (unused) return unused;
  const oldest = used.find((id) => pool.some((p) => p.id === id));
  return pool.find((p) => p.id === oldest) ?? pool[0];
}

// ---------- the child's profile and Blokbek's pace ----------

const median = (xs: number[]) => {
  const a = [...xs].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

/** The child's usual answer time + accuracy from their last 20 race answers (calm-mode answers are not timed). */
export function profileFrom(history: { ms: number; right: boolean }[]): RaceProfile {
  const h = history.slice(-20);
  if (h.length < 3) return { usualMs: DEFAULT_USUAL_MS, accuracy: DEFAULT_ACCURACY };
  return {
    usualMs: clamp(Math.round(median(h.map((x) => x.ms))), MIN_USUAL_MS, MAX_USUAL_MS),
    accuracy: clamp(h.filter((x) => x.right).length / h.length, 0.5, 1),
  };
}

/** a boost scaled to the child's own usual answer time: twice as fast as usual = twice as long a boost (0.5…2) */
export const boostScale = (usualMs: number, ms: number) => clamp(usualMs / Math.max(1, ms), 0.5, 2);

/** how many seeded practice runs the prediction takes the median of, and the answer-time spread of a typical child */
export const PREDICT_RUNS = 41;
export const PREDICT_SIGMA = 0.35;

const DUMMY: RaceQ[] = Array.from({ length: 24 }, (_, i) => ({ id: `p${i}`, skillId: "", q: "", hint: "", choices: ["0", "1", "2"], correct: 0, expect: { kind: "number", answer: "0" }, level: i % LEVELS }));
const predicted = new Map<string, number>();

/** mulberry32 (same as src/data/problems seeded), inlined so the race stays dependency-free */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** one practice race of a child like `p`: answer times spread around their usual time, misses at their accuracy */
function practiceRun(p: RaceProfile, seed: number): number {
  const r = rng(seed);
  const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  let s = present({ ...initState({ mode: "race", pool: DUMMY, profile: p }, 0, 0), phase: "racing", countdown: 0 });
  let slot = -1;
  let plan = { at: 0, right: true };
  for (let guard = 0; s.phase !== "finished" && guard < 50_000; guard++) {
    if (s.current && s.current.slot !== slot) {
      slot = s.current.slot;
      plan = { at: p.usualMs * Math.exp(PREDICT_SIGMA * normal()), right: r() < p.accuracy };
    }
    if (s.current && s.t - s.current.shownAt >= plan.at) s = answer(s, plan.right ? s.current.q.correct : (s.current.q.correct + 1) % 3);
    s = tick(s, 40);
  }
  return s.finishMs ?? CHECKPOINTS * SEG_FACTOR * p.usualMs;
}

/**
 * The child's predicted race time = the median of PREDICT_RUNS seeded practice races of a child who answers like
 * them (usual time ± a typical spread, misses at their accuracy) — nitro, super boosts, spin-outs and repeats included.
 * Deterministic for a profile (cached), so the same child always meets the same Blokbek.
 */
export function predictRaceMs(p: RaceProfile): number {
  const profile = { usualMs: clamp(Math.round(p.usualMs), MIN_USUAL_MS, MAX_USUAL_MS), accuracy: clamp(p.accuracy, 0.5, 1) };
  const key = `${profile.usualMs}:${profile.accuracy.toFixed(3)}`;
  const hit = predicted.get(key);
  if (hit) return hit;
  const times = Array.from({ length: PREDICT_RUNS }, (_, i) => practiceRun(profile, 1000 + i));
  const ms = Math.round(median(times));
  if (predicted.size > 500) predicted.clear();
  predicted.set(key, ms);
  return ms;
}

// ---------- the reducer ----------

export function startRace(opts: { mode: RaceMode; pool: RaceQ[]; profile: RaceProfile }): RaceState {
  const predictedMs = predictRaceMs(opts.profile);
  const s = initState(opts, predictedMs, 1 / (BOT_SLOWER * predictedMs));
  return opts.mode === "calm" ? present(s) : s;
}

function initState(opts: { mode: RaceMode; pool: RaceQ[]; profile: RaceProfile }, predictedMs: number, botSpeed: number): RaceState {
  const usual = clamp(Math.round(opts.profile.usualMs), MIN_USUAL_MS, MAX_USUAL_MS);
  const profile = { usualMs: usual, accuracy: clamp(opts.profile.accuracy, 0.5, 1) };
  return {
    mode: opts.mode,
    phase: opts.mode === "calm" ? "racing" : "countdown",
    countdown: opts.mode === "calm" ? 0 : COUNTDOWN_MS,
    t: 0,
    me: 0,
    bot: 0,
    cruise: 1 / (CHECKPOINTS * SEG_FACTOR * usual),
    botSpeed,
    profile,
    predictedMs,
    spinUntil: 0,
    nitroUntil: 0,
    nitroMult: 1,
    chain: 0,
    streak: 0,
    bestStreak: 0,
    supers: 0,
    level: START_LEVEL,
    atLevel: 0,
    slot: 0,
    current: null,
    holdUntil: 0,
    requeue: [],
    pool: opts.pool,
    used: [],
    attempts: [],
    last: null,
    finishMs: null,
    botFinishMs: null,
    won: null,
    event: null,
  };
}

const ev = (s: RaceState, kind: RaceEvent["kind"]): RaceEvent => ({ n: (s.event?.n ?? 0) + 1, kind });

/** is the next slot's question allowed to show? (race: slot k waits for checkpoint k; extras come at once) */
function slotReady(s: RaceState): boolean {
  if (s.mode === "calm") return true;
  return s.slot >= CHECKPOINTS || s.me >= checkpointAt(s.slot) - 1e-9;
}

/** show the next question if the car reached its checkpoint and the feedback hold is over */
function present(s: RaceState): RaceState {
  if (s.phase !== "racing" || s.current || s.t < s.holdUntil || !slotReady(s)) return s;
  const due = s.requeue.findIndex((r) => r.due <= s.slot || (s.mode === "race" && s.slot >= CHECKPOINTS));
  let q: RaceQ | null;
  let requeue = s.requeue;
  if (due >= 0) {
    q = s.requeue[due].q;
    requeue = s.requeue.filter((_, i) => i !== due);
  } else {
    // race: all 8 checkpoints asked, nothing to repeat → just drive to the flag. Calm: you move only on a right
    // answer, so the questions keep coming until you reach the flag.
    if (s.slot >= CHECKPOINTS && s.mode === "race") return s;
    q = pickAt(s.pool, s.used, s.level);
  }
  if (!q) return s;
  return { ...s, requeue, current: { q, shownAt: s.t, slot: s.slot }, used: s.used.includes(q.id) ? s.used : [...s.used, q.id], slot: s.slot + 1 };
}

/** my distance from t0 to t1 with the spin-out (speed 0) and nitro windows; also when (if) I cross `goal` */
function drive(s: RaceState, t0: number, t1: number, goal: number): { pos: number; crossAt: number | null } {
  let pos = s.me;
  const parts: [number, number, number][] = []; // [from, to, speed]
  const spinEnd = Math.min(t1, Math.max(t0, s.spinUntil));
  if (spinEnd > t0) parts.push([t0, spinEnd, 0]);
  const boostEnd = Math.min(t1, Math.max(spinEnd, s.nitroUntil));
  if (boostEnd > spinEnd) parts.push([spinEnd, boostEnd, s.cruise * s.nitroMult]);
  if (t1 > boostEnd) parts.push([Math.max(spinEnd, boostEnd), t1, s.cruise]);
  for (const [a, b, v] of parts) {
    const next = pos + v * (b - a);
    if (v > 0 && pos < goal && next >= goal) return { pos: goal, crossAt: a + (goal - pos) / v };
    pos = next;
  }
  return { pos, crossAt: null };
}

function tick(s: RaceState, dtIn: number): RaceState {
  const dt = clamp(dtIn, 0, 250); // a hidden tab / long frame never teleports the cars
  if (s.phase === "finished" || dt === 0) return s;
  if (s.phase === "countdown") {
    const c = s.countdown - dt;
    if (c > 0) return { ...s, countdown: c };
    return present({ ...s, countdown: 0, phase: "racing", event: ev(s, "go") });
  }
  const t0 = s.t;
  const t1 = s.t + dt;
  if (s.mode === "calm") return present({ ...s, t: t1 });

  const mine = drive(s, t0, t1, 1);
  // Blokbek drives his own schedule (finish at BOT_SLOWER × my predicted time); the rubber band holds him at most
  // MAX_BOT_LEAD ahead of me, and when I catch up he goes back to his schedule (moving at my speed meanwhile, so
  // he never jumps)
  let bot = s.bot;
  let botFinishMs = s.botFinishMs;
  let event = s.event;
  if (botFinishMs == null) {
    const schedule = t1 * s.botSpeed;
    const next = Math.max(bot, Math.min(schedule, mine.pos + MAX_BOT_LEAD));
    if (next >= 1) {
      const capped = schedule > mine.pos + MAX_BOT_LEAD;
      botFinishMs = capped ? t1 : Math.max(t0, 1 / s.botSpeed);
      event = ev(s, "botFinish");
    }
    bot = Math.min(1, next);
  }
  let n: RaceState = { ...s, t: t1, me: mine.pos, bot, botFinishMs, event };
  if (mine.crossAt != null) {
    const finishMs = Math.round(mine.crossAt);
    const won = botFinishMs == null || finishMs <= botFinishMs;
    const botMs = botFinishMs ?? Math.round(finishMs + (1 - bot) / s.botSpeed);
    n = { ...n, me: 1, phase: "finished", finishMs, botFinishMs: botMs, won, current: null, event: ev(n, "finish") };
    return n;
  }
  return present(n);
}

function answer(s: RaceState, choice: number, msIn?: number): RaceState {
  const cur = s.current;
  if (s.phase !== "racing" || !cur || choice < 0 || choice >= cur.q.choices.length) return s;
  const right = choice === cur.q.correct;
  const ms = Math.max(0, Math.round(s.mode === "race" ? s.t - cur.shownAt : (msIn ?? 0)));
  const attempt: Attempt = { id: cur.q.id, q: cur.q.q, given: cur.q.choices[choice], answer: cur.q.choices[cur.q.correct], right, ms, level: cur.q.level };
  const lv = stepLevel(s.level, s.atLevel, right);
  const streak = right ? s.streak + 1 : 0;
  let n: RaceState = {
    ...s,
    ...lv,
    current: null,
    attempts: [...s.attempts, attempt],
    last: { q: cur.q, choice, right },
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    holdUntil: s.t + HOLD_MS[s.mode][right ? "right" : "wrong"],
  };
  if (right) {
    const chain = s.chain + 1;
    const isSuper = chain >= SUPER_CHAIN;
    n = { ...n, chain: isSuper ? 0 : chain, supers: s.supers + (isSuper ? 1 : 0), event: ev(s, isSuper ? "super" : s.mode === "race" ? "boost" : "right") };
    if (s.mode === "race") {
      const f = boostScale(s.profile.usualMs, ms);
      const dur = s.profile.usualMs * (isSuper ? SUPER_MS_FACTOR : NITRO_MS_FACTOR) * f;
      n = { ...n, nitroUntil: s.t + dur, nitroMult: 1 + (isSuper ? SUPER_GAIN : NITRO_GAIN) };
    }
  } else {
    n = { ...n, chain: 0, requeue: [...s.requeue, { q: cur.q, due: cur.slot + 2 }], event: ev(s, s.mode === "race" ? "spin" : "wrong") };
    if (s.mode === "race") n = { ...n, spinUntil: s.t + SPIN_MS, nitroUntil: 0, nitroMult: 1 };
  }
  if (s.mode === "calm") {
    // turn-based: my move first (a right answer = one checkpoint), then Blokbek's
    const me = right ? Math.min(1, s.me + 1 / CHECKPOINTS) : s.me;
    if (me >= 1 - 1e-9) return { ...n, me: 1, phase: "finished", won: s.botFinishMs == null, finishMs: null, botFinishMs: s.botFinishMs, event: ev(n, "finish") };
    let bot = s.bot;
    let botFinishMs = s.botFinishMs;
    if (botFinishMs == null) {
      bot = Math.min(1, Math.max(s.bot, Math.min(s.bot + CALM_BOT_STEP, me + MAX_BOT_LEAD)));
      if (bot >= 1 - 1e-9) {
        bot = 1;
        botFinishMs = 0;
        n = { ...n, event: ev(n, "botFinish") };
      }
    }
    n = { ...n, me, bot, botFinishMs };
  }
  return present(n);
}

export function raceReducer(s: RaceState, a: RaceAction): RaceState {
  if (a.type === "tick") return tick(s, a.dt);
  return answer(s, a.choice, a.ms);
}

// ---------- results ----------

export const rightCount = (s: Pick<RaceState, "attempts">) => s.attempts.filter((a) => a.right).length;
export const mistakes = (s: Pick<RaceState, "attempts">) => s.attempts.filter((a) => !a.right);

/** XP = 10 + 2 per right answer + 5 for a win + 5 for a record */
export function raceXp(o: { right: number; won: boolean; record: boolean }): number {
  return 10 + 2 * Math.max(0, Math.floor(o.right)) + (o.won ? 5 : 0) + (o.record ? 5 : 0);
}

/** the record is the best (lowest) finish time; calm mode has no clock, so it never sets one */
export function isRecord(prevBestMs: number | null | undefined, finishMs: number | null, mode: RaceMode): boolean {
  if (mode !== "race" || finishMs == null || finishMs <= 0) return false;
  return prevBestMs == null || prevBestMs <= 0 || finishMs < prevBestMs;
}

/** 0:48 */
export function fmtRaceTime(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "–:––";
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

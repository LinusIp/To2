"use client";
// Tezkor hisob v4 — the race against Blokbek (spec + rules: src/lib/games/race.ts). Three screens:
// start (mockup 2) → race (mockup 4: HUD, two lanes, nitro meter, one big question, 3 big answer blocks) → result (mockup 3).
// The pure reducer runs the race; this file only feeds it rAF ticks and taps, and turns its events into sound, haptics
// and screen-reader announcements. Calm mode ("Sokin": also forced by the motor profile, suggested by reduced motion)
// is turn-based, silent and still. Keys 1–3 answer.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMe } from "@/lib/client/me";
import { getSkill } from "@/data/skills";
import { readPref, writePref } from "@/lib/client/prefs";
import { fetchQuestions, finishRace, loadRace, localRace, pushRaceHistory, raceHistory, reportQuestion, useGameSettings, weakSkills, type GameSettings } from "@/lib/games/client";
import { assignLevels, BOT_SLOWER, CHECKPOINTS, fmtRaceTime, LAPS, lapOf, mistakes as missed, predictRaceMs, profileFrom, raceReducer, rightCount, startRace, type RaceMode, type RaceQ, type RaceState } from "@/lib/games/race";
import { emptyRecord, settleRace, type RaceRecord } from "@/lib/games/raceRecord";
import { dailyMultiplier } from "@/lib/games/hub";
import { addTime, noteRaceWin } from "@/lib/progress/client";
import { g4 } from "@/lib/games/strings.uz";
import { play } from "@/lib/games/sfx";
import { buzz } from "@/lib/games/haptics";
import { Lanes, NitroMeter } from "./RaceTrack";
import { CloseButton, RaceStart } from "./RaceStart";
import { RaceResult } from "./RaceResult";
import css from "./race.module.css";

const BOT = { name: "Blokbek", face: "/ui/blokbek_idle_face.webp" };
const BLOCKS = [
  ["#2563eb", "#1a49b8"],
  ["#8a4fd8", "#6533ad"],
  ["#0e9f8f", "#0a7a6e"],
] as const;
const GREEN = ["#1f8a3a", "#156a2b"] as const;
const AMBER = ["#b45f06", "#8c4903"] as const;

/** dev/e2e only: ?ts=8 runs the race clock 8× faster (never in a production build) */
function timeScale(): number {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return 1;
  const v = Number(new URLSearchParams(window.location.search).get("ts"));
  return v > 0 && v <= 50 ? v : 1;
}

type Result = { rec: RaceRecord; record: boolean; xp: number; prevBestMs: number | null };

export default function RaceGame({ settings }: { settings?: GameSettings }) {
  const { calm: a11yCalm, untimed } = useGameSettings(settings); // a11y-hook
  const { user, roadmap, load, loaded } = useMe();
  const [param, setParam] = useState<string | null>(null);
  const [screen, setScreen] = useState<"start" | "race" | "result">("start");
  const [mode, setModeState] = useState<RaceMode>("race");
  const [record, setRecord] = useState<RaceRecord>(emptyRecord);
  const [history, setHistory] = useState<{ ms: number; right: boolean }[]>([]);
  const [pool, setPool] = useState<RaceQ[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [st, setSt] = useState<RaceState | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [announce, setAnnounce] = useState("");
  const stRef = useRef(st);
  stRef.current = st;
  const shownWall = useRef(0);
  const raceId = useRef({ id: "", startedAt: 0 });

  useEffect(() => {
    void load();
    setParam(new URLSearchParams(window.location.search).get("skill"));
    setHistory(raceHistory());
    setRecord(localRace());
    void loadRace().then(setRecord);
  }, [load]);
  // calm is the default when the OS asks for less motion; the motor profile (no time limits) locks it on
  useEffect(() => {
    if (untimed) return setModeState("calm");
    const saved = readPref("race-mode", "");
    setModeState(saved === "race" || saved === "calm" ? saved : a11yCalm ? "calm" : "race");
  }, [untimed, a11yCalm]);
  const setMode = (m: RaceMode) => {
    setModeState(m);
    writePref("race-mode", m);
  };

  const skills = useMemo(() => (loaded ? weakSkills(roadmap, param) : null), [loaded, roadmap, param]);
  const topic = useMemo(() => {
    const titles = (skills ?? []).map((id) => getSkill(id)?.title_uz).filter(Boolean) as string[];
    return titles[0] ?? "Arifmetika";
  }, [skills]);
  const profile = useMemo(() => profileFrom(history), [history]);
  const botMs = useMemo(() => Math.round(BOT_SLOWER * predictRaceMs(profile)), [profile]);
  const initial = (user?.nickname?.trim()?.[0] ?? g4.race.you[0]).toUpperCase();
  const fx = mode === "race"; // sounds + haptics: never in calm mode

  const getPool = useCallback(async () => {
    if (!skills) return null;
    const qs = await fetchQuestions("speed", skills);
    return assignLevels(qs);
  }, [skills]);
  // prefetch on the start screen, so START is instant
  useEffect(() => {
    if (!skills || pool) return;
    getPool()
      .then((p) => p && setPool(p))
      .catch(() => setError(true));
  }, [skills, pool, getPool]);

  const begin = async () => {
    setError(false);
    let p = pool;
    if (!p?.length) {
      setLoading(true);
      try {
        p = await getPool();
      } catch {
        p = null;
      }
      setLoading(false);
    }
    if (!p?.length) return setError(true);
    setResult(null);
    handled.current = 0;
    raceId.current = { id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()), startedAt: Date.now() };
    setSt(startRace({ mode, pool: p, profile }));
    setScreen("race");
    setPool(null); // the next race gets fresh questions (prefetched in the background)
    if (fx) play("count");
  };

  // the loop: one rAF, the reducer advances the cars; paused while the tab is hidden
  useEffect(() => {
    if (screen !== "race") return;
    const scale = timeScale();
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) * scale;
      last = now;
      if (!document.hidden) setSt((s) => (s && s.phase !== "finished" ? raceReducer(s, { type: "tick", dt }) : s));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  // countdown beeps
  const count = st?.phase === "countdown" ? Math.ceil(st.countdown / 1000) : 0;
  useEffect(() => {
    if (count > 0 && count < 3 && fx) play("count");
  }, [count, fx]);

  // a new question: read it out, start its wall clock (calm mode reports it, untimed)
  const qKey = st?.current ? `${st.current.slot}:${st.current.q.id}` : "";
  useEffect(() => {
    const cur = stRef.current?.current;
    if (!cur) return;
    shownWall.current = Date.now();
    setAnnounce((a) => (a.endsWith(cur.q.q) ? a : `${a && a.length < 80 ? `${a} ` : ""}${cur.q.q}`));
  }, [qKey]);

  const finish = useCallback(
    (s: RaceState) => {
      const body = { mode: s.mode, finishMs: s.finishMs, right: rightCount(s), mistakes: missed(s).length, won: !!s.won, raceId: raceId.current.id };
      const local = settleRace(record, body, dailyMultiplier("speed"));
      setResult(local);
      if (s.mode === "race") {
        pushRaceHistory(s.attempts.map((a) => ({ ms: a.ms, right: a.right })));
        setHistory(raceHistory());
      }
      // progress-v4: the "Tezkor" badge and today's active learning time (both server-side, never throw)
      if (s.won) void noteRaceWin();
      void addTime(Date.now() - raceId.current.startedAt, `race:${raceId.current.id}`);
      void finishRace(body, local).then((r) => {
        setResult(r);
        setRecord(r.rec);
      });
      setAnnounce(s.won ? g4.race.announce.won(fmtRaceTime(s.finishMs)) : g4.race.announce.lost(BOT.name));
      setTimeout(() => setScreen("result"), s.mode === "race" ? 900 : 500);
    },
    [record],
  );

  // reducer events → sound, haptics, announcements, the result screen
  const evN = st?.event?.n ?? 0;
  const handled = useRef(0);
  useEffect(() => {
    const s = stRef.current;
    const e = s?.event;
    if (!s || !e || e.n === handled.current) return; // each event once (finish must never settle twice)
    handled.current = e.n;
    const off = s.mode !== "race";
    const say = (x: string) => setAnnounce(x);
    switch (e.kind) {
      case "go":
        if (!off) play("go");
        buzz("tap", off);
        say(g4.race.announce.go);
        break;
      case "boost":
      case "right":
        if (!off) play("boost");
        buzz("boost", off);
        say(g4.race.announce.right);
        break;
      case "super":
        if (!off) play("super");
        buzz("super", off);
        say(g4.race.announce.super);
        break;
      case "spin":
      case "wrong":
        if (!off) play("spin");
        buzz("spin", off);
        if (s.last) say(g4.race.announce.wrong(s.last.q.choices[s.last.q.correct]));
        break;
      case "botFinish":
        say(g4.race.announce.botFinish(BOT.name));
        break;
      case "finish":
        if (!off) play(s.won ? "win" : "combo");
        buzz("win", off || !s.won);
        finish(s);
        break;
    }
  }, [evN, finish]);

  const pick = useCallback((k: number) => {
    const s = stRef.current;
    const cur = s?.current;
    if (!s || !cur || k < 0 || k >= cur.q.choices.length) return;
    const ms = Date.now() - shownWall.current;
    setSt((x) => (x ? raceReducer(x, { type: "answer", choice: k, ms }) : x));
    // the server re-checks and moves mastery (XP is paid once, at the finish line)
    if (k === cur.q.correct) void reportQuestion("speed", cur.q, cur.q.choices[k], ms);
  }, []);

  // keys 1–3
  useEffect(() => {
    if (screen !== "race") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 3) pick(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, pick]);

  const calmView = mode === "calm" || a11yCalm;

  return (
    <main className={`${calmView ? css.calm : ""}`} data-testid="game-speed" aria-label={g4.race.name}>
      <div className={css.backdrop} aria-hidden />
      <h1 className={css.srOnly}>{g4.race.name}</h1>
      <div aria-live="polite" aria-atomic="true" className={css.srOnly} data-testid="game-live">
        {announce}
      </div>
      {screen === "start" && (
        <RaceStart
          recordMs={record.bestMs}
          wins={record.wins}
          initial={initial}
          botName={BOT.name}
          botFace={BOT.face}
          botMs={botMs}
          mode={mode}
          setMode={setMode}
          calmOnly={untimed}
          topic={topic}
          loading={loading || (!pool && !error && !skills)}
          error={error}
          onStart={() => void begin()}
        />
      )}
      {screen === "race" && st && <RaceScreen st={st} pick={pick} calmView={calmView} />}
      {screen === "result" && st && result && (
        <RaceResult
          mode={st.mode}
          won={!!st.won}
          record={result.record}
          finishMs={st.finishMs}
          botFinishMs={st.botFinishMs}
          prevBestMs={result.prevBestMs}
          right={rightCount(st)}
          total={st.attempts.length}
          nitro={st.bestStreak}
          xp={result.xp}
          mistakes={missed(st)}
          initial={initial}
          botName={BOT.name}
          botFace={BOT.face}
          calm={calmView}
          onAgain={() => void begin()}
        />
      )}
    </main>
  );
}

function RaceScreen({ st, pick, calmView }: { st: RaceState; pick: (k: number) => void; calmView: boolean }) {
  const timed = st.mode === "race";
  const boosting = timed && st.t < st.nitroUntil;
  const superOn = boosting && st.nitroMult > 2.5;
  const spinKey = st.event?.kind === "spin" ? st.event.n : 0;
  const shownSlot = Math.min(CHECKPOINTS, st.current ? st.current.slot + 1 : Math.max(1, Math.min(st.slot, CHECKPOINTS)));
  return (
    <div className={css.screen} data-testid="race-run" data-phase={st.phase} data-mode={st.mode}>
      <header className="flex items-center gap-2.5">
        <CloseButton label={g4.race.stop} />
        <span className="flex flex-1 items-center justify-center gap-2 text-[16px] font-black">
          <span className="rounded-xl bg-[#1d2266] px-3 py-1.5" data-testid="race-lap">
            {g4.race.lap(lapOf(st.me), LAPS)}
          </span>
          <span className="rounded-xl bg-[#1d2266] px-3 py-1.5" data-testid="race-progress">
            {g4.race.qOf(shownSlot, CHECKPOINTS)}
          </span>
        </span>
        <span className="flex h-10 items-center gap-1 rounded-[20px] bg-white px-3 text-[16px] font-black text-[#1b1f2a] shadow-[0_4px_0_rgba(0,0,0,.12)]" role="timer" aria-label={timed ? g4.race.clockAria(fmtRaceTime(st.t)) : g4.race.calmClock} data-testid="race-clock">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </svg>
          {timed ? fmtRaceTime(st.t) : g4.race.calmClock}
        </span>
      </header>

      <div className="mt-2.5">
        <Lanes me={st.me} bot={st.bot} boosting={boosting} superBoost={superOn} spinKey={spinKey} botFace={BOT.face} botName={BOT.name} calm={calmView} />
      </div>
      <div className="mt-6">
        <NitroMeter chain={st.chain} superOn={superOn} />
      </div>
      <div className="mt-[22px]">
        <QuestionCard current={st.current} last={st.last} countdown={st.phase === "countdown" ? Math.ceil(st.countdown / 1000) : 0} usualMs={st.profile.usualMs} timed={timed} lastLeg={st.slot >= CHECKPOINTS} eventKind={st.event?.kind ?? null} />
      </div>
      <div className="min-h-6 flex-1" />
      <AnswerBlocks current={st.current} last={st.last} pick={pick} />
    </div>
  );
}

const QuestionCard = memo(function QuestionCard({ current, last, countdown, usualMs, timed, lastLeg, eventKind }: { current: RaceState["current"]; last: RaceState["last"]; countdown: number; usualMs: number; timed: boolean; lastLeg: boolean; eventKind: string | null }) {
  let body: React.ReactNode;
  if (countdown > 0) {
    body = (
      <div key={countdown} className={css.countdown} data-testid="race-countdown">
        {countdown}
      </div>
    );
  } else if (current) {
    const long = current.q.q.length > 12;
    body = (
      <>
        <div key={`${current.slot}`} className={`${css.question} ${long ? css.questionLong : ""} ${css.pop}`} data-testid="game-question">
          {current.q.q}
        </div>
        {timed && (
          <div className={css.speedBar} aria-hidden title={g4.race.answerSpeed} data-testid="race-speed-bar">
            <div key={`${current.slot}`} className={css.speedFill} style={{ animationDuration: `${usualMs * 2}ms` }} />
          </div>
        )}
      </>
    );
  } else if (last) {
    // the hold after an answer: the answered question stays on the card (never a blank card, To2-qa #21) and the
    // feedback sits where the answer-speed bar was — green Nitro for right, the right answer in amber for wrong
    const long = last.q.q.length > 12;
    body = (
      <>
        <div className={`${css.question} ${long ? css.questionLong : ""} opacity-60`} aria-hidden>
          {last.q.q}
        </div>
        {last.right ? (
          <div className={`${css.boostLine} ${eventKind === "super" ? css.boostSuper : ""} ${css.pop}`} data-testid="race-between">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {eventKind === "super" ? g4.race.superBoost : g4.race.boost}
            <span className="font-extrabold text-[#344054]">· {lastLeg ? g4.race.toFinish : g4.race.nextGate}</span>
          </div>
        ) : (
          <div className={`${css.reveal} ${css.pop}`} data-testid="race-reveal">
            {timed ? `${g4.race.spin} ` : ""}
            {g4.race.rightIs(last.q.choices[last.q.correct])}
          </div>
        )}
      </>
    );
  } else {
    body = (
      <div className="text-[30px] font-black text-[#1f8a3a]" data-testid="race-between">
        {g4.race.nextGate}
      </div>
    );
  }
  return <div className={css.card}>{body}</div>;
});

const AnswerBlocks = memo(function AnswerBlocks({ current, last, pick }: { current: RaceState["current"]; last: RaceState["last"]; pick: (k: number) => void }) {
  const q = current?.q ?? last?.q;
  if (!q) return <div className="h-[103px]" aria-hidden />;
  const live = !!current;
  return (
    <div className="flex gap-3 pb-4" role="group" aria-label={g4.race.choices}>
      {q.choices.map((c, k) => {
        let [bg, edge] = BLOCKS[k % 3] as readonly [string, string];
        let dim = !live;
        if (!live && last) {
          if (k === last.q.correct) [bg, edge] = last.right ? GREEN : AMBER;
          if (k === last.q.correct) dim = false;
        }
        return (
          <button
            key={`${current?.slot ?? "x"}-${k}`}
            type="button"
            disabled={!live}
            onClick={() => pick(k)}
            className={`${css.block} ${css.press} ${dim ? css.blockDim : ""}`}
            style={{ background: bg, boxShadow: `0 7px 0 ${edge}` }}
            aria-label={`${k + 1}: ${c}`}
            data-testid="game-choice"
            data-state={!live && last ? (k === last.q.correct ? (last.right ? "right" : "reveal") : k === last.choice ? "wrong" : "dim") : "idle"}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
});

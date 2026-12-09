"use client";
// The v4 lesson (docs/design/buddy-design-v4/mockup/project/Lesson*.dc.html) on the live classroom stage:
//   top  — <ClassroomStage> (painting + matrix3d chalk + lazy Tripo tutor + camera push-in) under the scene HUD
//          (✕ · progress · ⋯); 59.7 % of the screen (mockup 504 / 844), less when the panel needs room (keypad).
//   panel — white sheet: tutor row (face, name, level bars, what it's doing, Xabar, Qayta), the karaoke caption,
//           then by phase: talk bar (Intro/Write) · choice tiles (Ask) · keypad (Type) · listening card (Listen) ·
//           amber hint sheet (Hint) · green right sheet (Right) · Davom et / Yana tushuntir (after a question).
//           ✕ opens the exit sheet (Exit) and pauses everything.
// The lesson itself is played by To2-ai-tutor's runner (`runLesson`, src/lib/lesson/runner.ts, interfaces.md
// § To2-ai-tutor): this file only maps its state to the screens and gives it io (voice, answer check, barge-in, resume).
import "./lesson.css";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { LessonScript } from "@/lib/lesson/script";
import { TRIPO_IDS, type TripoId } from "@/lib/lesson/script";
import { checkpointStore, resumeIndex, runLesson, type LessonRun, type RunnerIO, type RunnerState } from "@/lib/lesson/runner";
import { fetchLessonScript, interruptVia } from "@/lib/lesson/tutorClient";
import type { CustomTutor, StageCast, StageHandle } from "@/components/stage/types";
import { SPEAKING_TUTOR_3D, SPEAKING_TUTOR_ID } from "@/config/courses/english/speaking/tutor3d";
import { lessonUz as L } from "@/i18n/uz-lesson";
import { emptyBoard, type BoardState } from "@/lib/board/model";
import { boardLines } from "@/lib/a11y/narrator";
import { t } from "@/i18n/uz";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { readPref, writePref } from "@/lib/client/prefs";
import { isCalm, useA11y } from "@/lib/a11y/settings";
import { clearPrefetch, prefetchLine, speak, unlockAudio, type Speech } from "@/lib/audio/player";
import { speakMath } from "@/lib/ai/speakMath";
import { getMic, micSupported } from "@/lib/audio/recorder";
import { ALL_FILLER_LINES } from "@/lib/lesson/fillers";
import { xpFor } from "@/lib/learning/mastery";
import { useLessonView } from "@/lib/lesson/viewPrefs";
import { enterFullscreen, exitFullscreen, fullscreenElement, fullscreenSupported, isPortraitPhone, lockLandscape, onFullscreenChange, unlockOrientation } from "@/lib/client/fullscreen";

/** the mathjs answer checker, loaded once per page (only when a lesson reaches its first question) */
let checker: Promise<typeof import("@/lib/learning/checker")> | null = null;
const loadChecker = () => {
  checker ??= import("@/lib/learning/checker").catch((e) => {
    checker = null; // a failed chunk load may succeed next time
    throw e;
  });
  return checker;
};
import { LessonHeader } from "@/components/ui/v4";
import { RoundButton } from "@/components/ui/RoundButton";
import { BottomSheet } from "@/components/ui/Sheet";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Icon } from "@/components/ui/icons";
import SuccessScreen from "@/components/ui/SuccessScreen";
import SaveCard from "@/components/auth/SaveCard";
import type { ReportTarget } from "@/components/report/ReportButton";
import ReportSheet from "@/components/screens/ReportSheet";
import { AIErrorScreen, LessonLoading, OfflineScreen } from "@/components/screens/System";
import { sx } from "@/i18n/uz-screens";
import { feedbackFor } from "@/lib/lesson/script";
import { voiceAnswer } from "./spoken";
import { voiceSync } from "./voiceSync";
import { Caption, ChoiceRow, HintSheet, ListenPanel, QuestionField, RightSheet, TalkBar, TutorRow, TypePanel, type TutorMode } from "./panels";

const ClassroomStage = lazy(() => import("@/components/stage/ClassroomStage"));

/** the 3D hook of each fixed-cast tutor (speaking: speaking/tutor3d.ts); a cast missing here has no 3D tutor */
const CAST_3D: Record<string, CustomTutor | null> = { [SPEAKING_TUTOR_ID]: SPEAKING_TUTOR_3D };

/** resume points of the v4 lesson (separate from the v2 player's keys) */
export const CHECKPOINT_PREFIX = "to2:stage-lesson:";

const NO_STATE: RunnerState = {
  status: "idle",
  activity: "idle",
  index: 0,
  total: 1,
  caption: null,
  ask: null,
  awaitingNext: false,
  depth: 0,
  held: false,
  calm: false,
  xp: 0,
  combo: 0,
  right: 0,
  asked: 0,
};
const noState = () => NO_STATE;
const EMPTY_BOARD: BoardState = emptyBoard();
const noopSub = () => () => {};

type Panel = "talk" | "ask" | "type" | "listen" | "hint" | "right" | "check" | "broken" | "done";

export default function StageLesson({
  script: given,
  skillId,
  backHref = "/roadmap",
  practiceHref,
  speed = 1,
  voiceOff = false,
  cast,
}: {
  /** a ready script (demo lessons); without it the lesson is fetched from /api/tutor (format "steps") */
  script?: LessonScript;
  skillId: string;
  backHref?: string;
  practiceHref?: string;
  /** voice rate multiplier (e2e / demos) */
  speed?: number;
  /** captions-only, no /api/tts request (speaking units not voiced yet: speaking/voice.ts VOICED_SPEAKING_UNITS) */
  voiceOff?: boolean;
  /**
   * a fixed tutor for this lesson (speaking: SPEAKING_CAST = speaking-buddy): his name, voice, portraits and 3D hook;
   * the learner's own tutor is never used. Unset = the learner's tutor.
   */
  cast?: StageCast;
}) {
  const router = useRouter();
  const { user, load, loaded } = useMe();
  const calm = useA11y(isCalm);
  const userCalm = useA11y((a) => a.calm);
  const setA11y = useA11y((a) => a.set);
  // hearing / voice-first / hands-free modes (Qulaylik): a status strip + big captions + a vibration on each new step
  const a11yHear = useA11y((a) => a.bigCaptions || a.voiceFirst || a.handsFree);
  const bigCaptions = useA11y((a) => a.bigCaptions);
  const vibrate = useA11y((a) => a.vibrate);
  // typed board (dyslexia / low vision / text 125–150 %): the board's writing again as large typed text
  const typedOn = useA11y((a) => a.typedBoard || a.textScale > 1);
  useEffect(() => void load(), [load]);

  // ── view: "To‘liq ekran" + "Faqat doska" (remembered per device, src/lib/lesson/viewPrefs.ts) ──────────────
  const viewLoaded = useLessonView((v) => v.loaded);
  const full = useLessonView((v) => v.fullscreen);
  const boardOnly = useLessonView((v) => v.boardOnly);
  const setView = useLessonView((v) => v.set);
  useEffect(() => useLessonView.getState().hydrate(), []);
  /** we put the browser in full screen (so leaving it — Esc, the back gesture — ends our mode too) */
  const browserFull = useRef(false);
  const enterBrowserFull = useCallback(async () => {
    if (!fullscreenSupported() || fullscreenElement()) return;
    // a phone held upright turns to landscape inside full screen (only allowed there; failures are ignored)
    const turn = isPortraitPhone();
    // <html>, not the lesson root: the lesson's sheets (exit, settings, report) are portalled to <body> and must stay visible
    if (await enterFullscreen(document.documentElement)) {
      browserFull.current = true;
      if (turn) void lockLandscape();
    }
  }, []);
  const toggleFull = () => {
    const on = !full;
    setView({ fullscreen: on });
    if (on) void enterBrowserFull();
    else {
      browserFull.current = false;
      unlockOrientation();
      void exitFullscreen();
    }
  };
  // the browser left full screen (Esc, back gesture, F11…): our mode ends with it
  useEffect(
    () =>
      onFullscreenChange((on) => {
        if (on || !browserFull.current) return;
        browserFull.current = false;
        unlockOrientation();
        useLessonView.getState().set({ fullscreen: false });
      }),
    [],
  );
  // remembered full screen: our chrome is hidden at once; the browser's full screen needs a tap, so it comes with the next one
  useEffect(() => {
    if (!full || !fullscreenSupported()) return;
    const once = (e: MouseEvent) => {
      // the full-screen button's own tap decides by itself (no on-then-off flash)
      if ((e.target as Element | null)?.closest?.('[data-testid="view-fullscreen"]')) return;
      window.removeEventListener("click", once, { capture: true });
      if (useLessonView.getState().fullscreen && !fullscreenElement()) void enterBrowserFull();
    };
    window.addEventListener("click", once, { capture: true });
    return () => window.removeEventListener("click", once, { capture: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewLoaded]);
  // full screen hides the app chrome (the sidebar: lesson.css html[data-lesson-fs]); leaving the lesson always exits it
  useEffect(() => {
    const d = document.documentElement.dataset;
    if (full) d.lessonFs = "1";
    else delete d.lessonFs;
    return () => void delete d.lessonFs;
  }, [full]);
  useEffect(
    () => () => {
      if (browserFull.current || fullscreenElement()) void exitFullscreen();
      browserFull.current = false;
      unlockOrientation();
    },
    [],
  );

  const [script, setScript] = useState<LessonScript | null>(given ?? null);
  // the learner's tutor when it has a 3D model, else the script's, else Ziyo
  const tutorId: TripoId = useMemo(() => {
    const mine = user?.characterId as TripoId | undefined;
    if (mine && (TRIPO_IDS as readonly string[]).includes(mine)) return mine;
    return script?.tutorId ?? "ziyo";
  }, [user?.characterId, script?.tutorId]);
  /** who teaches: the cast's character id (speaking-buddy) or the learner's tutor — voice, runner, reports */
  const who: string = cast?.id ?? tutorId;
  const tutor = { name: cast?.name ?? getCharacter(tutorId).name };
  const face = cast?.art.face ?? `/ui/${tutorId}_idle_face.webp`;
  /** a cast's 3D tutor (its hook; null = none yet). Unset for the learner's tutor. */
  const customTutor = cast ? (CAST_3D[cast.id] ?? null) : undefined;
  /** a cast with no 3D tutor on screen (none yet / model missing / no WebGL): his portrait stands in */
  const [no3d, setNo3d] = useState(false);
  const grade = user?.grade ?? 6;

  // a generated lesson: ask /api/tutor for its steps (demo / cache / LLM / canned). A stream that closed before `done`
  // still plays what came; at its end the tutor asks "Davom etamizmi?" and a retry continues after the last step.
  const [streamBroken, setStreamBroken] = useState(false);
  const [fetchKey, setFetchKey] = useState(0);
  const [fetchFailed, setFetchFailed] = useState(false);
  /** the step a re-fetched lesson continues at (after a broken stream) */
  const continueAt = useRef<number | null>(null);
  useEffect(() => {
    if (given || !loaded) return;
    let alive = true;
    fetchLessonScript({ skillId, characterId: who, grade })
      .then((r) => {
        if (!alive) return;
        setStreamBroken(!r.complete);
        setFetchFailed(false);
        setScript(r.script);
      })
      .catch((e) => {
        console.warn("[lesson] no script", e);
        if (alive) setFetchFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [given, loaded, skillId, who, grade, fetchKey]);
  const retryStream = () => {
    continueAt.current = script?.steps.length ?? 0;
    setStreamBroken(false);
    setFetchKey((k) => k + 1);
  };

  /** coming back from the quiz with "Darsni qayta ko‘rish" (practice sets to2:lesson-at:<skill>) or ?at=explain:
   * start at the explanation — the first step after the greeting that writes on the board */
  const startExplain = useRef<boolean | null>(null);
  const [startAt, setStartAt] = useState<"start" | "explain">("start");
  useEffect(() => {
    let explain = new URLSearchParams(window.location.search).get("at") === "explain";
    try {
      const k = `to2:lesson-at:${skillId}`;
      if (sessionStorage.getItem(k) === "explain") explain = true;
      sessionStorage.removeItem(k);
    } catch {
      /* no storage: the normal start */
    }
    startExplain.current = explain;
    if (explain) setStartAt("explain");
  }, [skillId]);

  const [stage, setStage] = useState<StageHandle | null>(null);
  const [run, setRun] = useState<LessonRun | null>(null);
  const st: RunnerState = useSyncExternalStore(run?.subscribe ?? noopSub, run?.state ?? noState, noState);
  const [muted, setMutedState] = useState(() => readPref("sound", "1") === "0");
  const [slow, setSlow] = useState(() => readPref("lesson-slow", "0") === "1");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  /** the listening card: for an answer to the open question, or a question mid-explanation */
  // starting: the mic is opening / the recorder hasn't started yet ("gapiring" only once it records)
  const [listen, setListen] = useState<{ held: boolean; forAnswer: boolean; note?: string; sending?: boolean; starting?: boolean } | null>(null);
  const [heard, setHeard] = useState("");
  /** typing a question in the middle of the explanation (keyboard button on the talk bar) */
  const [asking, setAsking] = useState(false);
  /** the keypad opened from the keyboard button on a choice / voice question */
  const [typeOpen, setTypeOpen] = useState(false);
  /** the hint sheet after a miss (closed by "Qayta urinish") */
  const [hintOpen, setHintOpen] = useState(false);
  const [lastXp, setLastXp] = useState(0);
  /** the last wrong answer: the hint sheet explains THAT pick (the distractor's feedback, LessonHint) */
  const [lastWrong, setLastWrong] = useState<string | null>(null);
  /** the tutor heard nothing (empty / failed STT): the v4 AIError screen — speak again or type */
  const [aiError, setAiError] = useState<null | { forAnswer: boolean }>(null);
  const [picked, setPicked] = useState<string | null>(null);
  /** the prototype's tile states: the right tile turns green, a wrong one amber and disabled */
  const [tiles, setTiles] = useState<{ right: string | null; wrong: string[] }>({ right: null, wrong: [] });
  /** "Darsni boshlash" (the prototype's #tapnote): only when the page has had no tap yet, so audio can't start */
  // null until mounted: the server and the first client render must match (no hydration mismatch), so the
  // browser-only check runs in an effect; the lesson waits for it
  const [needTap, setNeedTap] = useState<boolean | null>(null);
  const mounted = needTap !== null;
  useEffect(() => {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    setNeedTap(!!ua && !ua.hasBeenActive);
  }, []);
  /** "Darsni boshidan" restarts the run from step 1 */
  const [runKey, setRunKey] = useState(0);
  const [doneSeen, setDoneSeen] = useState(false);
  const prefs = useRef({ muted, slow });
  prefs.current = { muted, slow };
  const speechRef = useRef<Speech | null>(null);
  /** the current line's duration as its speech reports it (captions-only: the estimated length) */
  const speechDurRef = useRef(0);
  /** for "Xabar" on an answer to the learner's question: the question, the answer's last line, its source */
  const lastQuestion = useRef("");
  const lastNoteLine = useRef("");
  const noteSource = useRef("");
  const calmRef = useRef(calm);
  calmRef.current = calm;

  // one run per (stage, script, tutor); it starts as soon as the stage is ready
  useEffect(() => {
    // `loaded`: the learner's tutor is known — the run names that tutor ({tutor}), never the script's (QA B1)
    if (!stage || !script || needTap !== false || !loaded) return;
    const cps = checkpointStore(localStorage, CHECKPOINT_PREFIX);
    const target = { skillId: script.skillId, characterId: who, grade };
    // mouth, talk pose, gestures and chalk start when the line's SOUND starts, not when its request goes out (voiceSync.ts)
    const sync = voiceSync(stage.tutor);
    const voiced: StageHandle = { ...stage, tutor: sync.tutor, write: (strokes, o) => stage.write(strokes, { ...o, chalkGate: sync.chalkGate }) };
    const io: RunnerIO = {
      speak: (text, o) => {
        const sp = sync.line(speak(text, who, { muted: prefs.current.muted || voiceOff, rate: (prefs.current.slow ? 0.85 : 1) * speed, fromMs: o.fromMs, emotion: o.emotion, keep: o.keep }));
        speechRef.current = sp;
        speechDurRef.current = 0;
        void sp.started.then((d) => {
          if (speechRef.current === sp) speechDurRef.current = d;
        });
        return sp;
      },
      // the next line loads while this one plays (same URL as its speak(): it then starts at once). Muted: nothing to load
      prefetch: (text, o) => {
        if (!prefs.current.muted && !voiceOff) prefetchLine(text, who, { emotion: o.emotion, keep: o.keep });
      },
      // the lesson ended / stopped: drop the lines loaded ahead that were never said
      clearPrefetch,
      // the tutor reacts on the LOCAL mathjs check at once (the same checkAnswer + xpFor the server runs); the answer is
      // recorded on the server in the background (mastery, XP, streak; attemptId: recorded once). Only if the checker
      // chunk can't load does the reaction wait for the server's answer.
      check: async (step, answer, ctx) => {
        const attemptId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const recorded = fetch("/api/answer", {
          method: "POST",
          headers: { "content-type": "application/json" },
          // (a spoken English line can be long: the server keeps 100 chars, the local check above reads it all)
          body: JSON.stringify({ skillId: script.skillId, expect: step.expect, given: answer.slice(0, 100), hintUsed: ctx.hintUsed, source: "lesson", attemptId }),
          keepalive: true,
        })
          .then((r) => (r.ok ? (r.json() as Promise<{ correct: boolean; xp?: number }>) : null))
          .catch(() => null);
        try {
          const { checkAnswer } = await loadChecker();
          const res = checkAnswer(step.expect, answer);
          // "Istalgan mavzu" (t:…) lessons are checked but give no XP (api/answer)
          const xp = res.correct && !script.skillId.startsWith("t:") ? xpFor(true, ctx.hintUsed, true) : 0;
          return { correct: res.correct, xp };
        } catch {
          const j = await recorded;
          if (!j) throw new Error("check failed");
          return { correct: !!j.correct, xp: j.xp ?? 0 };
        }
      },
      // the interrupt's meta.source (pinned / cache / llm / mock…) is read off a copy of the stream for reports
      interrupt: interruptVia(target, {
        fetchImpl: async (input, init) => {
          const res = await fetch(input, init);
          void res
            .clone()
            .text()
            .then((body) => {
              const m = /event: meta\ndata: (\{.*\})/.exec(body);
              if (m) noteSource.current = String((JSON.parse(m[1]) as { source?: unknown }).source ?? "");
            })
            .catch(() => {});
          return res;
        },
      }),
      save: (cp) => cps.save(script.id, cp),
      spokenAnswer: speakMath,
      emit: (ev) => {
        if (ev.type === "thinking") lastQuestion.current = ev.question;
        else if (ev.type === "caption" && ev.layer === "note" && !/^Tushunarli bo/.test(ev.text) && !ALL_FILLER_LINES.includes(ev.text)) lastNoteLine.current = ev.text;
        if (ev.type === "ask") {
          void loadChecker(); // the answer is checked on the phone: mathjs loads while the question is said
          setTypeOpen(false);
          setHintOpen(false);
          setPicked(null);
          setTiles({ right: null, wrong: [] });
        } else if (ev.type === "hint") setHintOpen(true);
        else if (ev.type === "answer") {
          if (ev.correct) {
            setLastXp(ev.xp);
            setHintOpen(false);
            setTiles((t) => ({ ...t, right: ev.given }));
          } else {
            setTiles((t) => ({ ...t, wrong: [...t.wrong, ev.given] }));
            setLastWrong(ev.given);
          }
        } else if (ev.type === "done") void load(true);
      },
    };
    let from = resumeIndex(script, cps.load(script.id));
    if (continueAt.current != null) {
      from = Math.min(continueAt.current, script.steps.length - 1);
      continueAt.current = null;
    } else if (startExplain.current) {
      const i = script.steps.findIndex((st, k) => k >= 1 && (st.kind === "write" || (st.kind === "say" && !!st.chalk?.length)));
      from = Math.max(0, i);
      startExplain.current = false;
    }
    // {tutor} in every line = the tutor on screen and in the voice (the learner's), not the script's own tutorId (QA B1)
    // fillers: a pre-voiced "Yaxshi savol! Hozir tushuntiraman." the moment a question is sent (src/lib/lesson/fillers.ts)
    const r = runLesson(script, voiced, io, { calm: calmRef.current, from, confirmRight: true, tutorId: who, tutorName: cast?.name, fillers: true });
    setRun(r);
    (window as unknown as { __lesson?: LessonRun }).__lesson = r;
    return () => {
      r.stop();
      sync.dispose();
      setRun(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, script, who, needTap, runKey, loaded]);

  useEffect(() => run?.setCalm(calm), [run, calm]);

  // the board's state for the typed board (the stage's BoardStore is subscribable)
  const boardStore = stage?.board as unknown as { subscribe(fn: () => void): () => void; getState(): BoardState } | undefined;
  const boardSub = useMemo(() => (typedOn && boardStore ? boardStore.subscribe : noopSub), [typedOn, boardStore]);
  const board = useSyncExternalStore(
    boardSub,
    () => (typedOn && boardStore ? boardStore.getState() : EMPTY_BOARD),
    () => EMPTY_BOARD,
  );
  const typedLines = useMemo(() => (typedOn ? boardLines(board.els) : { main: [], note: [] }), [typedOn, board]);

  // a vibration cue on each new step (hearing mode)
  const lastStep = useRef<number | null>(null);
  useEffect(() => {
    if (!run) return;
    if (lastStep.current != null && st.index !== lastStep.current && vibrate) navigator.vibrate?.([40, 40, 40]);
    lastStep.current = st.index;
  }, [run, st.index, vibrate]);

  // the app in the background (tab switch, phone lock) pauses at the same spot
  const exitRef = useRef(exitOpen);
  exitRef.current = exitOpen;
  useEffect(() => {
    if (!run) return;
    const onVis = () => {
      if (document.hidden) {
        run.pause();
        // the app in the background never keeps the mic: it opens again on the next press
        if (!getMic().isRecording()) getMic().release();
      } else if (!exitRef.current) run.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [run]);

  // the first touch anywhere unlocks audio on phones
  useEffect(() => {
    const u = () => unlockAudio();
    window.addEventListener("pointerdown", u, { once: true });
    return () => window.removeEventListener("pointerdown", u);
  }, []);

  const onReady = useCallback((h: StageHandle) => {
    setStage(h);
    (window as unknown as { __stage?: StageHandle }).__stage = h; // e2e / perf scripts (same as /dev/stage)
  }, []);
  // karaoke: how far into the caption the voice is — always the speech's own clock (TTS audio, or the captions-only
  // timer in src/lib/audio/player.ts). That clock stops while the lesson is held (barge-in, exit sheet, app hidden) and
  // a resumed line starts at `fromMs`, so the highlight freezes and carries on mid-line (QA N2). Read through refs: the
  // caption's frame loop keeps the function it got for the line.
  const captionDurRef = useRef(0);
  captionDurRef.current = st.caption?.durationMs ?? 0;
  const captionFromRef = useRef(0);
  captionFromRef.current = st.caption?.fromMs ?? 0;
  const lastProgress = useRef(0);
  const progress = useCallback(() => {
    const sp = speechRef.current;
    if (!sp) return 1;
    const dur = captionDurRef.current > 0 ? captionDurRef.current : speechDurRef.current;
    // no sound yet: a new line waits at its first word, a resumed one (fromMs) at the word where it froze
    if (!(dur > 0)) return captionFromRef.current > 0 ? lastProgress.current : 0;
    return (lastProgress.current = Math.max(0, Math.min(1, sp.position() / dur)));
  }, []);

  // ── voice: push to talk ────────────────────────────────────────────────────────────────
  const level = useRef(0);
  const levelFn = useCallback(() => level.current, []);
  // an open question (even while the tutor is still saying it) takes the voice as its answer
  const answeringNow = !!st.ask && !st.awaitingNext && st.depth === 0;
  // the mic stays open for the whole lesson after the first grant (recorder.ts keepOpen): the next press records at
  // once, the first words are never lost to the mic starting up. Released on exit (and when the app is hidden, above).
  useEffect(() => {
    if (!micSupported()) return;
    const mic = getMic();
    mic.keepOpen(true);
    void mic.warm(); // only when the mic is already allowed: never a permission prompt on its own
    return () => {
      mic.keepOpen(false);
      mic.release();
    };
  }, []);
  /** Record. The card says "gapiring" only once the recorder really runs (`starting` until then). The first press with
   * a permission prompt (or a slow mic start) switches to tap-to-stop, so lifting the finger to answer the prompt
   * doesn't end a recording that never started. */
  const beginRecording = useCallback(async (forAnswer: boolean, held: boolean) => {
    const mic = getMic();
    setHeard("");
    setListen({ held, forAnswer, starting: true });
    try {
      await mic.start();
      if (!mic.isRecording()) return; // released / stopped before it started
      level.current = 0.6;
      setListen((l) => (l ? { ...l, starting: false, held: mic.wasPrompted() ? false : l.held } : l));
    } catch {
      level.current = 0;
      setListen((l) => (l ? { ...l, held: false, starting: false, note: L.micBlocked } : l));
    }
  }, []);
  const talkStart = useCallback(async () => {
    if (!run) return;
    unlockAudio();
    if (!micSupported()) {
      if (answeringNow) setTypeOpen(true);
      return;
    }
    // an open question → the voice is an answer; otherwise a question mid-explanation (barge-in)
    if (!answeringNow && !run.bargeIn()) return;
    await beginRecording(answeringNow, true);
  }, [run, answeringNow, beginRecording]);

  // the release can come from a handler created before the listening card replaced the talk bar: read the
  // current listening state from a ref, never from that stale closure
  const listenRef = useRef(listen);
  listenRef.current = listen;
  const finishTalk = useCallback(async () => {
    const listen = listenRef.current;
    if (!run || !listen || listen.sending) return;
    level.current = 0;
    // "tushunyapman…" at once, while the audio goes to /api/stt
    setListen((l) => (l ? { ...l, held: false, sending: true, starting: false } : l));
    const rec = await getMic().stop();
    let text = "";
    if (rec) {
      try {
        const fd = new FormData();
        fd.append("audio", rec.blob, "talk.webm");
        const r = await fetch("/api/stt", { method: "POST", body: fd });
        text = r.ok ? (((await r.json()) as { text?: string }).text?.trim() ?? "") : "";
      } catch {
        text = "";
      }
    }
    const { forAnswer } = listen;
    if (!text) {
      // nothing heard: the v4 AIError screen (speak again / type); a mid-explanation question stays frozen under it
      setListen(null);
      setAiError({ forAnswer });
      return;
    }
    // LessonListen: show what was heard (“yigirma…”) for a moment, then send it
    setHeard(text);
    await new Promise((r) => setTimeout(r, 250));
    setListen(null);
    if (forAnswer) {
      const ask = run.state().ask;
      if (ask) {
        // a spoken English line (speaking lessons) is the answer itself; numbers / choices go through voiceAnswer
        const a = ask.step.expect.kind === "phrase" ? text : voiceAnswer(text, ask.step.expect.choices);
        setPicked(a);
        run.answer(a);
      }
      return;
    }
    void run.question(text);
  }, [run]);

  const talkEnd = useCallback(
    (held: boolean) => {
      // a release while the mic is still starting (the permission prompt, a slow start) is never the end: tap mode
      if (held && !listenRef.current?.starting && listenRef.current?.held) void finishTalk();
      else setListen((l) => (l ? { ...l, held: false } : l));
    },
    [finishTalk],
  );

  // ── settings / exit / report ─────────────────────────────────────────────────────────────
  const setMuted = (m: boolean) => {
    setMutedState(m);
    writePref("sound", m ? "0" : "1");
  };
  const setSlowPref = (s: boolean) => {
    setSlow(s);
    writePref("lesson-slow", s ? "1" : "0");
  };
  const openSettings = () => {
    run?.pause();
    setSettingsOpen(true);
  };
  const closeSettings = () => {
    setSettingsOpen(false);
    if (!exitOpen) run?.resume();
  };
  const restart = () => {
    setSettingsOpen(false);
    if (script) checkpointStore(localStorage, CHECKPOINT_PREFIX).save(script.id, null);
    run?.stop();
    void stage?.board.clear();
    setRunKey((k) => k + 1);
  };
  const openExit = () => {
    run?.pause();
    setExitOpen(true);
  };
  const stay = () => {
    setExitOpen(false);
    run?.resume();
  };
  const leave = () => {
    if (browserFull.current || fullscreenElement()) void exitFullscreen();
    browserFull.current = false;
    unlockOrientation();
    run?.stop(); // the runner's last checkpoint stays: "shu joyni eslab qoladi"
    router.push(backHref);
  };

  // "Xabar" (report this line, Google Play AI-content rule): the v4 Report sheet over the lesson, paused
  const [report, setReport] = useState<ReportTarget | null>(null);
  const captionText = st.caption?.text ?? "";
  const openReport = () => {
    if (!captionText || !script) return;
    run?.pause();
    // an answer to the learner's question: report THE ANSWER (not the closing "Tushunarli bo'ldimi?"), with the
    // question and where the answer came from; a lesson line: its step id
    const note = st.depth > 0 || st.status === "checking" || st.status === "answering";
    setReport(
      note
        ? { kind: "note", skillId: script.skillId, answer: lastNoteLine.current || captionText, tutor: who, source: noteSource.current || "unknown", question: lastQuestion.current || undefined }
        : { kind: "lesson", skillId: script.skillId, answer: captionText, tutor: who, source: "script", segmentId: (() => { const cur = script.steps[st.index]; return cur && "id" in cur ? cur.id : undefined; })() },
    );
  };
  const closeReport = () => {
    setReport(null);
    if (!exitOpen) run?.resume();
  };

  // ── render ─────────────────────────────────────────────────────────────────────────────
  const ready = !!run;
  const ask = st.ask;
  const panel: Panel =
    st.status === "done"
      ? streamBroken
        ? "broken"
        : "done"
      : listen
        ? "listen"
        : st.status === "checking"
          ? "check"
          : st.awaitingNext
            ? "right"
            : ask && hintOpen
              ? "hint"
              : ask && (ask.mode === "type" || typeOpen)
                ? "type"
                : ask
                  ? "ask"
                  : "talk";
  // a line whose voice is still loading (an uncached answer line takes seconds) is "o'ylayapti", not "gapirmoqda": the
  // tutor isn't talking yet. Only after a moment, so cached lines (~0.3 s) don't flicker the label.
  const voiceSlow = useDelayedFlag(st.voice === "loading" && (st.activity === "speaking" || st.activity === "writing"), 450);
  const mode: TutorMode = listen ? "listening" : st.activity === "idle" ? "waiting" : voiceSlow ? "thinking" : st.activity;
  /** the thinking state has a visible line too (caption + animated dots) while nothing is being said */
  const thinkingLine = mode === "thinking" && !captionText;
  const total = Math.max(1, st.total);
  const value = Math.round((100 * Math.min(total, st.index + (panel === "right" || panel === "done" ? 1 : 0.5))) / total);
  const title = script?.title ?? "";

  return (
    <div
      className="lesson-v4"
      data-panel={panel}
      data-testid="stage-lesson"
      data-step={st.index}
      data-ready={ready ? "1" : "0"}
      data-start={startAt}
      data-status={st.status}
      data-fs={full ? "1" : undefined}
      data-board-only={boardOnly ? "1" : undefined}
    >
      {/* the screen's one h1 (the v4 lesson shows no visible title). Not while a full-screen state (loading, offline,
          AI error) covers the lesson: those bring their own h1 */}
      {stage && script && !aiError && <h1 className="sr-only">{title}</h1>}
      <div className="lesson-stage-box" data-a11y-stage>
        <div className="lesson-stage-wrap">
          {/* after the device's view is read: board only never loads three.js at all */}
          {viewLoaded && (
            <Suspense fallback={<div className="lesson-stage" />}>
              <ClassroomStage className="lesson-stage" tutorId={tutorId} customTutor={customTutor} onTutorFallback={cast ? setNo3d : undefined} calm={calm} onReady={onReady} label={L.stage(tutor.name, title)} boardOnly={boardOnly} />
            </Suspense>
          )}
        </div>
        {/* board only (or a cast tutor with no 3D model): who is talking — the tutor's portrait in a corner, its ring pulses while the voice plays */}
        {(boardOnly || (cast && no3d)) && (
          <div className="lesson-face-badge" data-speaking={st.voice === "playing" ? "1" : undefined} data-testid="board-only-face" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={face} alt="" width={56} height={56} />
          </div>
        )}
        <LessonHeader
          surface="scene"
          value={value}
          label={L.progress}
          onExit={openExit}
          exitLabel={L.exit}
          combo={st.combo}
          right={
            <>
              <RoundButton icon={<Icon name={full ? "shrink" : "expand"} size={22} />} label={full ? L.fullscreenExit : L.fullscreen} onClick={toggleFull} className="flex-none" testId="view-fullscreen" data-on={full ? "1" : undefined} />
              <RoundButton icon={<Icon name="board" size={22} />} label={L.boardOnly} pressed={boardOnly} onClick={() => setView({ boardOnly: !boardOnly })} className="flex-none" testId="view-board-only" />
              <RoundButton icon={<Icon name="more" size={22} />} label={L.settings} onClick={openSettings} className="flex-none" />
            </>
          }
        />
      </div>

      <section className="lesson-panel" aria-label={title}>
        <TutorRow name={tutor.name} face={face} mode={mode} ready={ready}>
          <button type="button" className="inline-flex min-h-tap items-center gap-1 px-1 text-[12px] font-extrabold text-mut ui-ring" aria-label={L.reportAria} title={L.reportAria} onClick={openReport} disabled={!captionText} data-testid="report">
            <Icon name="flag" size={16} />
            {L.report}
          </button>
          <button type="button" className="inline-flex min-h-tap items-center gap-1 rounded-sm bg-ground-2 px-2.5 text-[13px] font-extrabold text-mut ui-ring" aria-label={L.replayAria} onClick={() => run?.replay()} disabled={!ready || panel === "listen"} data-testid="replay">
            <Icon name="back" size={14} strokeWidth={2.8} />
            {L.replay}
          </button>
        </TutorRow>

        {a11yHear && ready && (
          <div role="status" data-testid="a11y-indicator" className="lesson-a11y-state" data-mode={mode}>
            {mode === "thinking" ? t.a11y.thinking : mode === "listening" ? t.a11y.listening : mode === "waiting" ? t.a11y.waiting : t.a11y.speaking}
          </div>
        )}
        {panel !== "listen" && thinkingLine ? (
          <p className="lesson-caption lesson-thinking m-0" data-testid="thinking" role="status" aria-live="polite">
            {L.thinking}
            <span className="lesson-dots" aria-hidden>
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        ) : panel !== "listen" &&
          (bigCaptions ? (
            <div data-testid="a11y-caption" className="lesson-caption-big">
              <Caption text={captionText} progress={progress} small={panel === "type"} />
            </div>
          ) : (
            <Caption text={captionText} progress={progress} small={panel === "type"} />
          ))}

        {typedOn && (typedLines.main.length > 0 || typedLines.note.length > 0) && (
          <div className="lesson-typed" data-testid="typed-board" aria-label={t.a11y.typedBoardTitle}>
            <div className="mb-1 text-[13px] font-black text-mut">{t.a11y.typedBoardTitle}</div>
            <div className="typed-board">
              {typedLines.main.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
              {typedLines.note.map((l, i) => (
                <div key={`n${i}`} className="text-wrong-ink">
                  {l}
                </div>
              ))}
            </div>
          </div>
        )}

        {panel === "listen" ? (
          <ListenPanel heard={heard} level={levelFn} held={!!listen?.held || !!listen?.sending} note={listen?.note ?? (listen?.sending ? L.understanding : listen?.starting ? L.micStarting : L.speakNow)} onStop={() => void finishTalk()} />
        ) : panel === "type" && ask ? (
          <TypePanel
            ask={ask.step}
            onSend={(v) => {
              setPicked(v);
              run?.answer(v);
            }}
            disabled={st.activity === "thinking"}
          />
        ) : panel === "hint" && ask ? (
          <>
            <div className="flex-1" />
            <HintSheet hint={lastWrong ? feedbackFor(ask.step, lastWrong) : (ask.hint ?? ask.step.wrong)} canShow={ask.canShowAnswer} onRetry={() => (setHintOpen(false), setPicked(null))} onShow={() => (setHintOpen(false), run?.showAnswer())} />
          </>
        ) : panel === "right" ? (
          <>
            <div className="flex-1" />
            <RightSheet xp={lastXp} combo={st.combo} onNext={() => run?.next()} />
          </>
        ) : panel === "check" ? (
          <>
            <div className="flex-1" />
            <div className="flex flex-col gap-3" data-testid="check">
              <MainButton onClick={() => run?.continue()}>{L.goOn}</MainButton>
              <GhostButton block onClick={() => void run?.explainAgain()}>
                {L.explainAgain}
              </GhostButton>
            </div>
          </>
        ) : panel === "broken" ? (
          <>
            <div className="flex-1" />
            <p className="lesson-tip mb-3" role="status">
              {L.streamBroken}
            </p>
            <MainButton onClick={retryStream} data-testid="stream-retry">
              {L.goOn}
            </MainButton>
          </>
        ) : panel === "done" ? (
          <div className="flex-1" />
        ) : asking ? (
          <QuestionField
            onSend={(q) => {
              setAsking(false);
              void run?.question(q);
            }}
            onCancel={() => {
              setAsking(false);
              run?.cancel();
            }}
          />
        ) : (
          <>
            <div className="flex-1" />
            {panel === "ask" && ask?.step.expect.choices?.length ? (
              <ChoiceRow
                ask={ask.step}
                picked={picked}
                right={tiles.right}
                wrong={tiles.wrong}
                onPick={(c) => {
                  setPicked(c);
                  run?.answer(c);
                }}
                disabled={st.activity === "thinking"}
              />
            ) : null}
            <TalkBar
              onTalkStart={() => void talkStart()}
              onTalkEnd={talkEnd}
              onKeyboard={() => {
                if (ask) setTypeOpen(true);
                else if (run?.bargeIn()) setAsking(true);
              }}
              keyboardPressed={false}
              disabled={!ready || st.depth > 0}
            />
            <p className="lesson-tip">{L.askAnytime}</p>
          </>
        )}
      </section>

      {fetchFailed && !script ? (
        <div className="lesson-overlay" data-testid="lesson-fetch-failed">
          <OfflineScreen lessons={{ label: L.toMap, href: backHref }} retry={{ label: L.retry, onClick: () => setFetchKey((k) => k + 1) }} />
        </div>
      ) : (
        // after mount only: LessonLoading picks a random fact, which must not be part of the server HTML (hydration)
        mounted && (!stage || !script) && <LessonLoading tutorId={tutorId} cast={cast} />
      )}
      <ReportSheet open={!!report} onClose={closeReport} target={report} />
      {aiError && (
        <div className="lesson-overlay" data-testid="lesson-ai-error">
          <AIErrorScreen
            tutorId={tutorId}
            cast={cast}
            speak={{
              label: sx.system.aiSpeak,
              onClick: () => {
                const forAnswer = aiError.forAnswer;
                setAiError(null);
                if (forAnswer) void talkStart();
                else if (run) void beginRecording(false, false);
              },
            }}
            type={{
              label: sx.system.aiType,
              onClick: () => {
                const forAnswer = aiError.forAnswer;
                setAiError(null);
                if (forAnswer) setTypeOpen(true);
                else setAsking(true);
              },
            }}
          />
        </div>
      )}
      {needTap === true && stage && script && (
        <button
          type="button"
          className="lesson-tapnote ui-ring"
          onClick={() => {
            unlockAudio();
            setNeedTap(false);
          }}
          data-testid="start"
        >
          <Icon name="play" size={18} />
          {L.start}
        </button>
      )}

      <BottomSheet
        open={exitOpen}
        onClose={stay}
        // one way to close (mockup LessonExit): the handle on phones (+ Esc / backdrop) and "Davom etish", no ✕
        closeButton={false}
        title={L.exitTitle}
        description={L.exitBody(tutor.name)}
        // eslint-disable-next-line @next/next/no-img-element
        hero={<img src={face} alt="" width={80} height={80} className="size-20 rounded-pill bg-ground-2 object-cover" />}
        footer={
          <div className="flex flex-col gap-3">
            <MainButton tone="blue" onClick={stay} data-testid="exit-stay">
              {L.stay}
            </MainButton>
            <GhostButton tone="text" block className="lesson-leave" onClick={leave} data-testid="exit-leave">
              {L.leave}
            </GhostButton>
          </div>
        }
      />

      <BottomSheet open={settingsOpen} onClose={closeSettings} title={L.settingsTitle}>
        <div className="flex flex-col gap-2 pb-2">
          <Switch label={L.sound} checked={!muted} onChange={(on: boolean) => setMuted(!on)} />
          <Switch label={L.slow} checked={slow} onChange={setSlowPref} />
          <Switch label={L.calm} checked={userCalm} onChange={(on: boolean) => setA11y({ calm: on })} />
          <GhostButton block className="mt-2" onClick={restart} data-testid="restart">
            {L.restart}
          </GhostButton>
        </div>
      </BottomSheet>

      {panel === "done" && !doneSeen && (
        <SuccessScreen
          title={L.doneTitle}
          subtitle={L.doneSub(st.xp + 20)}
          characterId={tutorId}
          art={cast?.art.cheer}
          primary={{ label: practiceHref ? L.toPractice : L.toMap, href: practiceHref ?? backHref }}
          secondary={{ label: L.toMap, onClick: () => (setDoneSeen(true), router.push(backHref)) }}
          extra={<SaveCard next={backHref} />}
        />
      )}
    </div>
  );
}

/** `on`, but only once it has stayed true for `ms` (turns off at once) */
function useDelayedFlag(on: boolean, ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on) {
      setLate(false);
      return;
    }
    const id = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(id);
  }, [on, ms]);
  return on && late;
}

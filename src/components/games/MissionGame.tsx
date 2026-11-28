"use client";
// Kasb sinovi (mockup v2 #10): a warm panel with the step card ("QURUVCHI · 2 / 5 QADAM" + five bars) and the
// job's picture — the painted builder site with number tags for Quruvchi, the chalk scene for the other jobs.
// Below: the tutor's speech card with the question, four answer cards (select), a green tip, and the one green
// main button "Javobni tekshirish". After the check the panel shows the step's chalk scene filled in (bricks
// fill the row, tiles cover the floor…); a miss gets a friendly hint with the right answer. At the end the 5
// solved scenes join into the job's building (MissionFinale). A replay picks a different job of the course.
// Hand-written bank (careers.uz.json), no LLM; answers via /api/games/answer (mathjs re-check, mastery capped).
import { useCallback, useEffect, useState } from "react";
import { t } from "@/i18n/uz";
import { GameFrame, Choices, EndCard, ExitButton } from "@/components/games/GameKit";
import { useRound } from "@/components/games/useRound";
import TutorPortrait from "@/components/characters/TutorPortrait";
import MissionScene from "@/components/games/MissionScene";
import MissionFinale from "@/components/games/MissionFinale";
import { reportQuestion, saveBest, useGameSettings, type GameSettings } from "@/lib/games/client";
import { courseOf, pickMission, type Job, type MissionStep } from "@/lib/games/mission";
import { sceneTags } from "@/lib/games/scenes";
import { getCharacter } from "@/config/characters";
import { play } from "@/lib/games/sfx";
import { CheckLineIcon, TrophyLineIcon } from "@/components/games/icons";

const LAST_JOB = (course: string) => `to2:games:mission:lastJob:${course}`;
const readLast = (course: string) => {
  try {
    return localStorage.getItem(LAST_JOB(course));
  } catch {
    return null;
  }
};
const writeLast = (course: string, id: string) => {
  try {
    localStorage.setItem(LAST_JOB(course), id);
  } catch {
    /* blocked storage: replays may repeat a job */
  }
};

export default function MissionGame({ settings }: { settings?: GameSettings }) {
  const { calm } = useGameSettings(settings); // a11y-hook
  const { skills, characterId } = useRound();
  const tutorName = getCharacter(characterId).name;
  const [job, setJob] = useState<Job | null>(null);
  const [steps, setSteps] = useState<MissionStep[]>([]);
  const [done, setDone] = useState(false);
  const [i, setI] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [xp, setXp] = useState(0);
  const [fly, setFly] = useState<{ key: number; amount: number } | null>(null);
  const [announce, setAnnounce] = useState("");
  const [end, setEnd] = useState<{ best: number; record: boolean } | null>(null);

  const setup = useCallback(() => {
    if (!skills) return;
    const q = new URLSearchParams(window.location.search);
    const skillId = q.get("skill") ?? skills[0] ?? null;
    const course = courseOf(skillId);
    const m = pickMission({ skillId, course, jobId: q.get("job") ?? undefined, lastJobId: readLast(course) });
    writeLast(course, m.job.id);
    setJob(m.job);
    setSteps(m.steps);
    setDone(false);
    setI(0);
    setSelected(null);
    setPicked(null);
    setResults([]);
    setXp(0);
    setEnd(null);
    if (m.steps[0]) setAnnounce(`${m.job.intro} ${t.games.mission.step(1, m.steps.length)}. ${m.steps[0].story} ${m.steps[0].q}`);
  }, [skills]);
  useEffect(() => {
    setup();
  }, [setup]);

  const step = steps[i];
  const correct = results.filter(Boolean).length;
  const right = picked != null && step && picked === step.correct;
  const answerOf = (s: MissionStep) => s.choices[s.correct];

  const check = useCallback(
    (k: number) => {
      if (!step || picked != null || done || k < 0 || k >= step.choices.length) return;
      setSelected(k);
      setPicked(k);
      const ok = k === step.correct;
      setResults((r) => [...r, ok]);
      if (ok) {
        play("right", { soft: calm });
        setTimeout(() => play("place", { soft: calm }), calm ? 0 : 350);
        setAnnounce(`${t.games.right} ${t.games.mission.sceneDone}`);
        void reportQuestion("mission", step, step.choices[k]).then((r) => {
          if (!r) return;
          setXp((x) => x + r.xp);
          setFly({ key: Date.now(), amount: r.xp });
        });
      } else {
        play("wrong", { soft: true });
        setAnnounce(`${t.games.mission.almost(step.choices[step.correct])} ${step.hint}`);
      }
    },
    [step, picked, done, calm],
  );

  const next = () => {
    if (!job) return;
    if (i + 1 >= steps.length) {
      setDone(true);
      play("win", { soft: calm });
      setAnnounce(`${job.done} ${t.games.mission.result(correct, steps.length)} ${t.games.mission.built(job.finale.sign)}`);
      void saveBest("mission", correct).then(setEnd);
      return;
    }
    const n = steps[i + 1];
    setI(i + 1);
    setSelected(null);
    setPicked(null);
    setAnnounce(`${t.games.mission.step(i + 2, steps.length)}. ${n.story} ${n.q}`);
  };

  const painted = job?.id === "quruvchi";
  const tags = step ? sceneTags(step.scene) : [];

  return (
    <GameFrame v2 title={t.games.mission.name} calm={calm} announce={announce} testId="game-mission" xpFly={fly}>
      <div className="v2-panel flex-none bg-[#fbe2b4] px-4 pt-3 pb-7" data-job={job?.id} data-testid="mission-intro">
        <div className="relative z-[2] flex items-center gap-3">
          <ExitButton />
          {job && (
            <div className="min-w-0 flex-1 rounded-[22px] bg-white px-4 py-2.5 shadow-[0_3px_0_rgba(0,0,0,.05)]" data-testid="mission-progress">
              <div className="truncate text-[13px] font-black tracking-[0.05em] text-[#a0522d] uppercase">
                {job.title} · {t.games.mission.stepOf(Math.min(i + 1, steps.length), steps.length)}
              </div>
              <div className="mt-1.5 flex gap-1.5" aria-hidden>
                {steps.map((_, k) => (
                  <span key={k} className="h-2 flex-1 rounded-full" style={{ background: k < results.length ? (results[k] ? "#2c6b35" : "#e7b472") : k === i && !done ? "#ffc42e" : "#efe5d6" }} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* the job's picture: painted site with tags before the answer; the chalk scene fills in after it */}
        {step && !done && (
          <div className="relative mx-auto mt-3 w-full max-w-[380px]">
            {painted && picked == null ? (
              <div className="relative mx-auto aspect-[1.25] w-[88%]">
                <img src="/art/game-kasb-sinovi.webp" alt="" width={600} height={600} className="art-float h-full w-full object-contain" />
                {tags[0] && <span className="v2-pill absolute top-[12%] left-0 text-[15px]">{tags[0]}</span>}
                {tags[1] && <span className="v2-pill absolute right-0 bottom-[22%] text-[15px] text-[#c2410c]">{tags[1]}</span>}
              </div>
            ) : (
              <MissionScene scene={step.scene} solved={picked != null} answer={answerOf(step)} label={`${step.story} ${picked != null ? `${t.games.mission.sceneAnswer} ${answerOf(step)}` : ""}`} className="block w-full drop-shadow-[0_6px_0_rgba(120,70,20,.15)]" />
            )}
          </div>
        )}
        {done && job && (
          <div className="mx-auto mt-3 w-full max-w-[380px]">
            <MissionFinale kind={job.finale.kind} sign={job.finale.sign} steps={steps.map((s) => ({ scene: s.scene, answer: answerOf(s) }))} results={results} label={t.games.mission.built(job.finale.sign)} />
          </div>
        )}
      </div>

      {!done && step && job && (
        <div className="flex flex-1 flex-col px-4 pt-5 pb-5">
          {/* the tutor asks */}
          <div className="flex items-start gap-3">
            <span className="h-14 w-14 flex-none overflow-hidden rounded-full border-2 border-white bg-[#f3ead9] shadow-[0_2px_0_rgba(0,0,0,.06)]">
              <TutorPortrait id={characterId} pose={picked == null ? "idle" : right ? "cheer" : "point"} frame="face" alt="" className="h-14 w-14" />
            </span>
            <div className="min-w-0 flex-1 rounded-[22px] rounded-tl-[6px] bg-white px-4 py-3 shadow-[0_3px_0_var(--color-line)]">
              <div className="text-[14px] font-black text-[#2c6b35]">{tutorName}</div>
              <div className="mt-0.5 text-[17px] leading-snug font-bold text-ink" data-testid="game-question">
                <span className="text-[#6b6357]">{step.story} </span>
                {step.q}
              </div>
            </div>
          </div>
          <div className="mt-4">
            <Choices variant="v2cards" cols={2} question={step.q} choices={step.choices} onPick={check} onSelect={(k) => picked == null && setSelected(k)} selected={selected} disabled={picked != null} picked={picked} correct={picked != null ? step.correct : null} />
          </div>
          <div className={`v2-hint mt-4 ${picked != null && !right ? "soft" : "tip"}`} role={picked != null ? "status" : undefined}>
            <TrophyLineIcon size={20} className="mt-0.5 flex-none" />
            <span>{picked == null ? t.games.mission.goalTip(job.finale.sign) : right ? `${t.games.right} ${t.games.mission.sceneDone}` : `${t.games.mission.almost(answerOf(step))} ${step.hint}`}</span>
          </div>
          <div className="mt-auto pt-5">
            {picked == null ? (
              <button type="button" className="v2-main" disabled={selected == null} onClick={() => selected != null && check(selected)} data-testid="mission-check">
                <CheckLineIcon size={20} /> {selected == null ? t.games.mission.choose : t.games.mission.check}
              </button>
            ) : (
              <button type="button" className="v2-main" onClick={next} autoFocus data-testid="mission-next">
                {i + 1 >= steps.length ? t.games.mission.finish : t.games.mission.nextStep}
              </button>
            )}
          </div>
        </div>
      )}

      {done && job && (
        <div className="px-4 pt-4 pb-6">
          <EndCard hideTutor title={job.done} line={`${t.games.mission.result(correct, steps.length)} · ${t.games.mission.built(job.finale.sign)}`} best={end?.best ?? correct} record={!!end?.record} xp={xp} characterId={characterId} calm={calm} onAgain={setup} />
        </div>
      )}
    </GameFrame>
  );
}

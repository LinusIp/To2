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
import { CheckLineIcon } from "@/components/games/icons";
import { MainButton } from "@/components/ui/Button";
import { Hint } from "@/components/ui/Hint";
import { ProgressBar } from "@/components/ui/Progress";

/** a measurement label on the painted site ("devor 4,5 m"): small, flat white */
const TAG = "absolute rounded-pill bg-card px-3 py-1 text-small font-black text-ink";

/** numbers (with their unit) in bold, the rest regular: "devori **4,5 m**. Har bir g'isht **0,25 m**" */
const NUM = /(\d+(?:[.,]\d+)?(?:\s?(?:m²|m³|sm²|sm|mm|km|kg|m|g|l|%)(?![\p{L}'‘ʻ]))?)/u;
function BoldNumbers({ text }: { text: string }) {
  return (
    <>
      {text.split(NUM).map((part, k) => (k % 2 ? <b key={k} className="font-black">{part}</b> : part))}
    </>
  );
}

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
      <div className="v2-panel flex-none bg-game-scene-mission px-gutter pt-3 pb-6" data-job={job?.id} data-testid="mission-intro">
        <div className="relative z-[2] flex items-center gap-3">
          <ExitButton />
          {job && (
            <div className="min-w-0 flex-1 rounded-md bg-card px-4 py-2" data-testid="mission-progress">
              <div className="v2-label truncate text-caption! text-game-eyebrow!">
                {job.title} · {t.games.mission.stepOf(Math.min(i + 1, steps.length), steps.length)}
              </div>
              <ProgressBar className="mt-1.5" value={done ? steps.length : results.length} segments={steps.length} height={8} label={job.title} />
            </div>
          )}
        </div>

        {/* the job's picture: painted site with tags before the answer; the chalk scene fills in after it */}
        {step && !done && (
          <div className="relative mx-auto mt-2 w-full max-w-95">
            {painted && picked == null ? (
              <div className="relative mx-auto aspect-[1.25] w-[84%]">
                <img src="/art/game-kasb-sinovi.webp" alt="" width={600} height={600} className="art-float h-full w-full object-contain" />
                {tags[0] && <span className={`${TAG} top-[12%] left-0`}>{tags[0]}</span>}
                {tags[1] && <span className={`${TAG} right-0 bottom-[22%] text-flame`}>{tags[1]}</span>}
              </div>
            ) : (
              <MissionScene scene={step.scene} solved={picked != null} answer={answerOf(step)} label={`${step.story} ${picked != null ? `${t.games.mission.sceneAnswer} ${answerOf(step)}` : ""}`} className="block w-full" />
            )}
          </div>
        )}
        {done && job && (
          <div className="mx-auto mt-3 w-full max-w-95">
            <MissionFinale kind={job.finale.kind} sign={job.finale.sign} steps={steps.map((s) => ({ scene: s.scene, answer: answerOf(s) }))} results={results} label={t.games.mission.built(job.finale.sign)} />
          </div>
        )}
      </div>

      {!done && step && job && (
        <div className="flex flex-1 flex-col px-gutter pt-5 pb-5">
          {/* the tutor asks: regular text, the numbers in bold (mockup 10) */}
          <div className="flex items-start gap-3">
            <span className="h-12 w-12 flex-none overflow-hidden rounded-pill border-2 border-card bg-tan-soft">
              <TutorPortrait id={characterId} pose={picked == null ? "idle" : right ? "cheer" : "point"} frame="face" alt="" className="h-full w-full" />
            </span>
            <div className="min-w-0 flex-1 rounded-md bg-card px-4 py-3 shadow-1">
              <div className="text-small font-black text-success">{tutorName}</div>
              <div className="mt-0.5 text-body leading-snug font-medium text-ink" data-testid="game-question">
                <BoldNumbers text={`${step.story} ${step.q}`} />
              </div>
            </div>
          </div>
          <div className="mt-4">
            <Choices variant="v2cards" cols={2} question={step.q} choices={step.choices} onPick={check} onSelect={(k) => picked == null && setSelected(k)} selected={selected} disabled={picked != null} picked={picked} correct={picked != null ? step.correct : null} />
          </div>
          <Hint tone={picked != null && !right ? "soft" : "tip"} live={picked != null} className="mt-4">
            {picked == null ? t.games.mission.goalTip(job.finale.sign) : right ? `${t.games.right} ${t.games.mission.sceneDone}` : `${t.games.mission.almost(answerOf(step))} ${step.hint}`}
          </Hint>
          <div className="mt-auto pt-5">
            {picked == null ? (
              <MainButton icon={<CheckLineIcon size={20} />} disabled={selected == null} onClick={() => selected != null && check(selected)} data-testid="mission-check">
                {selected == null ? t.games.mission.choose : t.games.mission.check}
              </MainButton>
            ) : (
              <MainButton onClick={next} autoFocus data-testid="mission-next">
                {i + 1 >= steps.length ? t.games.mission.finish : t.games.mission.nextStep}
              </MainButton>
            )}
          </div>
        </div>
      )}

      {done && job && (
        <div className="px-gutter pt-4 pb-6">
          <EndCard hideTutor title={job.done} line={`${t.games.mission.result(correct, steps.length)} · ${t.games.mission.built(job.finale.sign)}`} best={end?.best ?? correct} record={!!end?.record} xp={xp} characterId={characterId} calm={calm} onAgain={setup} />
        </div>
      )}
    </GameFrame>
  );
}

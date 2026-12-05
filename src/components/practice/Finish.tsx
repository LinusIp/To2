"use client";
// The end of a practice run (design v4, canvas page "practice"):
//   <DoneScreen>      Done — the tutor cheering on the meadow island base, "Dars tugadi!", three stat banners (Jami XP · Aniqlik · Vaqt), "Davom etish".
//   <GoalDoneScreen>  GoalDone — the tutor in a green ring, "Kunlik maqsad bajarildi!", today's XP / goal · minutes, a new
//                     achievement card when one was just completed, "Davom etish" + "Yana bitta dars".
//   <StreakScreen>    Streak — the flame, "6 kunlik seriya!", the week's days, "Davom etish" + "Eslatmani sozlash".
//   <FailScreen>      under 60 %: the tutor encourages; back to the lesson's explanation or a quick review.
import type { ReactNode } from "react";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { Medal, StatTile } from "@/components/ui/v4";
import { MEADOW, tutorArt, v4Tutor } from "@/components/screens/art";
import { sx } from "@/i18n/uz-screens";
import { t } from "@/i18n/uz";
import { Main } from "@/components/ui/Landmark";

type Act = { label: string; onClick: () => void; testId?: string; icon?: ReactNode };

function Shell({ children, primary, secondary, testId }: { children: ReactNode; primary: Act; secondary?: Act; testId: string }) {
  return (
    <Main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid={testId}>
      <div className="flex flex-1 flex-col items-center px-5 pt-[calc(24px+env(safe-area-inset-top))] text-center">{children}</div>
      <footer className="v4s-foot plain">
        <MainButton onClick={primary.onClick} data-testid={primary.testId}>
          {primary.label}
        </MainButton>
        {secondary && (
          <GhostButton tone="text" block icon={secondary.icon} onClick={secondary.onClick} data-testid={secondary.testId}>
            {secondary.label}
          </GhostButton>
        )}
      </footer>
    </Main>
  );
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function DoneScreen({ tutorId, skill, xp, accuracy, ms, next }: { tutorId?: string | null; skill: string; xp: number; accuracy: number; ms: number; next: Act }) {
  const id = v4Tutor(tutorId);
  const name = id === "lola" ? "Lola" : id === "blokbek" ? "Blokbek" : "Ziyo";
  return (
    <Shell testId="quiz-done" primary={next}>
      {/* v4 Done: the tutor cheering (≈ 220 px) standing on the meadow island base (250 px wide), one 320 px block */}
      <div className="relative mt-4 h-[320px] w-full max-w-[300px] flex-none" data-testid="done-art">
        <img src={MEADOW} alt="" width={250} height={204} className="absolute bottom-0 left-1/2 w-[250px] -translate-x-1/2" />
        <img src={tutorArt(id, "cheer_half")} alt="" width={235} height={220} className="v4s-float absolute top-0 left-1/2 h-[220px] w-auto -translate-x-1/2" />
      </div>
      <h1 className="m-0 mt-6 text-[30px] leading-tight font-black text-xp-ink" role="status">
        {sx.practice.doneTitle}
      </h1>
      <p className="m-0 mt-2 max-w-[330px] text-[15px] font-bold text-ink-2">{sx.practice.doneText(skill, name)}</p>
      <div className="mt-5 flex w-full gap-2.5">
        <StatTile tone="xp" label={sx.practice.totalXp} value={`+${xp}`} icon="bolt" />
        <StatTile tone="success" label={sx.practice.accuracy} value={`${accuracy}%`} icon="target" />
        <StatTile tone="brand" label={sx.practice.time} value={mmss(ms)} icon="clock" />
      </div>
    </Shell>
  );
}

export function GoalDoneScreen({ tutorId, xp, goal, minutes, badge, next, more }: { tutorId?: string | null; xp: number; goal: number; minutes: number; badge?: { name: string; goal: string } | null; next: Act; more?: Act }) {
  return (
    <Shell testId="goal-done" primary={next} secondary={more}>
      <span className="mt-10 grid h-[200px] w-[200px] flex-none place-items-center overflow-hidden rounded-pill border-[6px] border-success bg-card">
        <img src={tutorArt(v4Tutor(tutorId), "thumbs_half")} alt="" width={180} height={180} className="mt-6 h-[180px] w-auto" />
      </span>
      <h1 className="m-0 mt-5 text-[28px] leading-tight font-black text-success-ink" role="status">
        {sx.goal.title}
      </h1>
      <p className="m-0 mt-2 text-[16px] font-extrabold text-ink-2">{sx.goal.meta(Math.min(xp, goal), goal, minutes)}</p>
      {badge && (
        // right under the title (v4 GoalDone), not pushed down to the buttons
        <div className="v4s-card mt-[clamp(24px,10dvh,96px)] mb-4 flex w-full items-center gap-3.5 px-4 py-3.5 text-left" data-testid="goal-badge">
          <Medal color="var(--color-xp)" icon="trophy" size={48} />
          <span>
            <b className="block text-[16px] font-black">{sx.goal.newBadge(badge.name)}</b>
            <span className="block text-[13px] font-bold text-mut">{badge.goal}</span>
          </span>
        </div>
      )}
    </Shell>
  );
}

export function StreakScreen({ streak, best, week, next, remind }: { streak: number; /** the record (server) */ best?: number; /** Mon..Sun: practised */ week: boolean[]; next: Act; remind: Act }) {
  const today = (new Date().getDay() + 6) % 7;
  return (
    <Shell testId="streak" primary={next} secondary={{ ...remind, icon: <Icon name="bell" size={20} /> }}>
      <svg className="mt-[clamp(32px,9dvh,80px)] flex-none" width="120" height="150" viewBox="0 0 120 150" aria-hidden>
        <path d="M60 6c6 26 44 42 44 86a44 44 0 0 1-88 0c0-22 12-32 16-52 12 9 18 21 18 35 9-16 12-44 10-69z" fill="var(--color-streak)" />
        <path d="M60 64c3 14 24 24 24 46a24 24 0 0 1-48 0c0-11 6-17 8-27 6 5 9 11 9 18 5-8 8-23 7-37z" fill="var(--color-xp)" />
      </svg>
      <div className="mt-2 text-[72px] leading-none font-black text-streak-ink">{streak}</div>
      <h1 className="m-0 mt-1 text-[24px] font-black text-streak-ink">{sx.streak.days}</h1>
      {/* the week card sits in the middle of the screen, as in v4 Streak (not right under the title) */}
      <ol className="v4s-card m-0 mt-[clamp(32px,9dvh,76px)] grid w-full list-none grid-cols-7 gap-1 px-3 pt-3 pb-4">
        {sx.streak.week.map((d, i) => {
          const on = week[i] || i === today;
          const label = i === today ? sx.streak.dayToday(d) : on ? sx.streak.dayDone(d) : sx.streak.dayEmpty(d);
          return (
            <li key={d} className="flex flex-col items-center gap-1.5" aria-label={label}>
              <span className={`text-[12px] font-black ${on ? "text-streak-ink" : "text-mut"}`} aria-hidden>
                {d}
              </span>
              <span aria-hidden className={`grid h-9 w-9 place-items-center rounded-pill ${on ? "bg-streak text-white" : "bg-line text-transparent"} ${i === today ? "ring-4 ring-streak-soft" : ""}`}>
                <Icon name={i === today ? "flame" : "check"} size={18} strokeWidth={3} />
              </span>
            </li>
          );
        })}
        <li className="col-span-7 mt-2 text-[14px] font-bold text-ink-2">{sx.streak.tomorrow(streak + 1)}</li>
        {best != null && best > streak && <li className="col-span-7 text-[13px] font-extrabold text-mut">{sx.streak.best(best)}</li>}
      </ol>
    </Shell>
  );
}

export function FailScreen({ tutorId, pct, toLesson, review }: { tutorId?: string | null; pct: number; toLesson: () => void; review: () => void }) {
  return (
    <Main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="quiz-fail" role="status">
      <div className="flex flex-1 flex-col items-center px-6 pt-[calc(32px+env(safe-area-inset-top))] text-center">
        <img src={tutorArt(v4Tutor(tutorId), "think2")} alt="" width={220} height={220} className="h-[220px] w-auto" />
        <h1 className="m-0 mt-4 text-[24px] leading-tight font-black">{t.quiz.failTitle}</h1>
        <p className="m-0 mt-2 text-[15px] font-bold text-mut">{t.quiz.failText(pct)}</p>
      </div>
      <footer className="v4s-foot plain">
        <MainButton onClick={toLesson}>{t.quiz.backToLesson}</MainButton>
        <GhostButton tone="text" block onClick={review}>
          {t.quiz.review}
        </GhostButton>
      </footer>
    </Main>
  );
}

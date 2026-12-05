"use client";
// "Dunyo" — Main (design v4): the top HUD (subject flag → its units, streak, XP), the world of subject islands with
// a white label per island (real links ≥ 44 px; Kimyo "Tez orada"), and the "Bugungi dars" card over the map:
// unit glyph, "KASRLAR · 3-DARS", the lesson, the daily-goal ring (today's XP / goal) and the ONE green
// "Darsni boshlash". When today's plan is done the card offers reviewing mistakes (AllDone).
// Under the fold: "Qaysi mavzuni o‘rganmoqchisiz?" (TopicAsk), kept by user decision (30 Nov).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MainButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { Eyebrow, ProgressRing, SubjectFlag, TopHud, TopicGlyph } from "@/components/ui/v4";
import TopicAsk from "@/components/home/TopicAsk";
import { ISLANDS, unitKind } from "@/components/screens/world";
import { useStreak } from "@/components/screens/useStreak";
import { WORLD_MAP } from "@/components/screens/art";
import { subjectSkills } from "@/config/subjects";
import { topoOrder } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { getProgress } from "@/lib/progress/client";
import { ui } from "@/i18n/uz-ui";
import { t } from "@/i18n/uz";
import { sx } from "@/i18n/uz-screens";

export default function HomePage() {
  const router = useRouter();
  const { user, roadmap, mastery, load, loaded } = useMe();
  const streak = useStreak();
  const [today, setToday] = useState({ xp: 0, goal: 20, done: false });
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
    // today's XP vs the goal + "all done" from the server; offline keeps the defaults (ring at 0, the lesson button)
    void getProgress().then((s) => s && setToday({ xp: s.today.xp, goal: s.today.goal.xp, done: s.today.planDone }));
  }, [load, router]);

  const cur = roadmap?.nodes.find((n) => n.id === roadmap.currentId);
  // the current lesson's number inside its unit (KASRLAR · 3-DARS)
  const lessonNo = useMemo(() => {
    if (!cur) return 1;
    const list = topoOrder(subjectSkills("matematika")).filter((s) => s.section === cur.section);
    return Math.max(1, list.findIndex((s) => s.id === cur.id) + 1);
  }, [cur]);

  const islandMeta = (id: string) => {
    const skills = subjectSkills(id);
    if (!skills.length) return sx.main.soon;
    const pct = Math.round((skills.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length / skills.length) * 100);
    const topic = id === "ingliz" ? sx.main.beta : id === "matematika" && cur ? cur.section : (skills.find((s) => (mastery[s.id] ?? 0) < MASTERED) ?? skills[0]).section;
    return sx.main.islandMeta(pct, topic);
  };

  return (
    <div className="bg-sky">
      {/* the screen's one h1: the v4 Main mockup has no visible title (the HUD + the map say where you are) */}
      <h1 className="sr-only">{t.tabs.world}</h1>
      <TopHud className="sticky top-0 z-20" left={<SubjectFlag label="Matematika" href="/fan/matematika" />} streak={streak} xp={user?.xp ?? 0} streakHref="/profile" xpHref="/rewards" />

      {/* the world: one painted map, the islands' labels are links */}
      <div className="relative -mt-6 aspect-[2/3] w-full overflow-hidden" role="group" aria-label={ui.home.mapLabel}>
        <img src={WORLD_MAP} alt="" width={780} height={1170} className="absolute inset-0 h-full w-full select-none" draggable={false} fetchPriority="high" />
        {ISLANDS.map((isl) => {
          const meta = islandMeta(isl.id);
          const pos = { left: `${isl.left}%`, top: `${isl.top}%`, maxWidth: `calc(${100 - isl.left}% - 8px)` };
          const chip = (
            <>
              {isl.href ? (
                <span aria-hidden className="h-7 w-7 flex-none rounded-[9px]" style={{ background: isl.color }} />
              ) : (
                <span aria-hidden className="grid h-7 w-7 flex-none place-items-center rounded-pill bg-ground-2 text-faint">
                  <Icon name="lock" size={15} />
                </span>
              )}
              <span className="flex min-w-0 flex-col leading-tight">
                <b className="truncate text-[14px] font-black text-ink">{isl.name}</b>
                <span className="truncate text-[11px] font-extrabold text-mut">{meta}</span>
              </span>
            </>
          );
          const cls = "absolute flex min-h-tap items-center gap-2 rounded-[14px] border-2 border-line bg-card py-1.5 pr-3 pl-2 no-underline shadow-[0_4px_0_var(--color-line)]";
          return isl.href ? (
            <Link key={isl.id} href={isl.href} className={`${cls} v4-press ui-ring`} style={pos} aria-label={`${isl.name}, ${meta}`} data-testid={`island-${isl.id}`}>
              {chip}
            </Link>
          ) : (
            <span key={isl.id} className={cls} style={pos} role="img" aria-label={ui.home.islandLocked(isl.name)} data-testid={`island-${isl.id}`}>
              {chip}
            </span>
          );
        })}
      </div>

      {/* today's lesson: a white panel over the bottom of the map */}
      <section className="relative z-10 -mt-5 rounded-t-[24px] border-t-2 border-line bg-card px-4 pt-4 pb-4" aria-label={ui.home.today} data-testid="home-today">
        {cur ? (
          <>
            <div className="flex items-center gap-3">
              <TopicGlyph kind={unitKind(cur.section)} color="var(--color-brand)" size={44} />
              <div className="min-w-0 flex-1">
                <Eyebrow>{sx.main.lessonOf(cur.section, lessonNo)}</Eyebrow>
                <h2 className="m-0 line-clamp-2 text-[18px] leading-tight font-black">{cur.title}</h2>
              </div>
              <ProgressRing value={today.xp} total={today.goal} label={sx.main.goalRing(today.xp, today.goal)} />
            </div>
            {today.done ? (
              <MainButton href="/review" className="mt-3.5">
                {sx.system.toReview}
              </MainButton>
            ) : (
              <MainButton href={`/lesson/${cur.id}`} className="mt-3.5">
                {sx.main.start}
              </MainButton>
            )}
          </>
        ) : (
          loaded && (
            <>
              <h2 className="m-0 text-[18px] font-black">{ui.home.noPath}</h2>
              <MainButton href="/diagnostic" className="mt-3">
                {ui.home.diagnostic}
              </MainButton>
            </>
          )
        )}
      </section>

      {/* any topic (beta), under the fold */}
      <div className="bg-card px-3 pt-2 pb-gutter">
        <TopicAsk />
      </div>
    </div>
  );
}

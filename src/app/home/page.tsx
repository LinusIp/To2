"use client";
// "Dunyo" — Home (Buddy UI v2, docs/mockups/v2/2-dunyo-xaritasi.png): the painted world map with the subject islands.
// The island labels are real buttons (≥ 44 px) → each subject's topics page; Kimyo is locked ("Tez orada").
// Header: avatar · hello · level/grade · streak + XP pills. The sky continues below the map down to the tab bar, and
// the "Bugungi dars" card (ONE green "Davom ettirish") floats over it. Under it, smaller: "Qaysi mavzuni
// o‘rganmoqchisiz?" (any-topic lessons, TopicAsk) — kept by user decision (30 Nov).
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ui } from "@/i18n/uz-ui";
import TutorPortrait from "@/components/characters/TutorPortrait";
import TopicArt, { TOPIC_BG, topicKind } from "@/components/v2/TopicArt";
import { BoltLineIcon, FlameLineIcon, LockIcon, PlayIcon } from "@/components/ui/icons";
import { MainButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Chip";
import { ProgressBar } from "@/components/ui/Progress";
import TopicAsk from "@/components/home/TopicAsk";
import { subjectSkills } from "@/config/subjects";
import { getCharacter } from "@/config/characters";
import { GUEST_NAME } from "@/config/brand";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";

/** the islands on public/art/world-map.webp (label anchors in % of the map, measured on the mockup) */
const ISLANDS = [
  { id: "kimyo", name: "Kimyo", left: 11.3, top: 36.8, dot: "", href: null as string | null },
  { id: "fizika", name: "Fizika", left: 60.5, top: 40.7, dot: "var(--color-subj-physics)", href: "/fan/fizika" },
  { id: "matematika", name: "Matematika", left: 6.2, top: 65.5, dot: "var(--color-subj-math)", href: "/fan/matematika" },
  { id: "ingliz", name: "Ingliz tili", left: 54.9, top: 85, dot: "var(--color-subj-english)", href: "/fan/ingliz" },
];

/** a flat white label on the map: soft shadow, no chunky edge (mockup 2) */
const LABEL = "absolute flex min-h-tap items-center gap-2 rounded-tile bg-card px-3 py-1.5 text-ink no-underline shadow-1";

export default function HomePage() {
  const router = useRouter();
  const { user, roadmap, mastery, load, loaded } = useMe();
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  const cur = roadmap?.nodes.find((n) => n.id === roadmap.currentId);
  const ch = getCharacter(user?.characterId);
  // U4: no "Salom, Mehmon!" — a learner without a nickname is greeted by the tutor's own line
  const nick = user?.nickname?.trim() ?? "";
  const guest = !!user && (!nick || nick === GUEST_NAME);
  const curKind = cur ? topicKind(cur.section) : "book";

  /** a subject island's subtitle: the next topic's section · % of its skills mastered */
  const islandInfo = (id: string) => {
    const skills = subjectSkills(id);
    if (!skills.length) return null;
    const done = skills.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length;
    const pct = Math.round((done / skills.length) * 100);
    const next = (id === "matematika" && cur ? cur.section : skills.find((s) => (mastery[s.id] ?? 0) < MASTERED)?.section) ?? skills[0].section;
    return { pct, next };
  };

  return (
    // the sky: one gradient from the map's bottom colour (sky) down behind the tab bar (sky-soft).
    // On phones it runs under the tab bar: it takes back the shell's bottom padding as its own.
    <div className="min-h-dvh bg-linear-to-b from-sky to-sky-soft max-md:mb-[calc(-1*(var(--tabbar-h)+var(--spacing-gutter)))] max-md:pb-tabbar md:rounded-b-lg">
      {/* first screen = the mockup: map + "Bugungi dars" over the sky. On phones it is at least one viewport tall, so the
          ask-topic card below starts under the fold instead of peeking out half-hidden behind the floating tab bar. */}
      <div className="max-md:min-h-dvh">
        {/* the painted world map (the only art on this screen) */}
        <div className="relative w-full overflow-hidden" role="group" aria-label={ui.home.mapLabel}>
          <img src="/art/world-map.webp" alt="" width={1024} height={1536} className="float-img-slow block h-auto w-full select-none" draggable={false} fetchPriority="high" />
          {/* soften the map's bottom edge into the sky below it */}
          <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-b from-transparent to-sky" />

          {/* header over the sky */}
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-gutter pt-gutter">
            <Link href="/tutors" aria-label={ui.home.chooseTutor} title={ui.home.chooseTutor} className="ui-ring flex min-w-0 items-center gap-3 rounded-pill no-underline">
              <span className="h-14 w-14 flex-none overflow-hidden rounded-pill border-3 border-card bg-tan-soft shadow-1">
                <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-full w-full" alt="" />
              </span>
              <span className="min-w-0">
                <h1 className="t-h2 m-0 truncate text-ink">{guest || !user ? ui.home.helloGuest : ui.home.hello(nick)}</h1>
                {user && <span className="block text-label font-extrabold text-ink">{ui.home.levelGrade(user.level, user.grade)}</span>}
              </span>
            </Link>
            {user && (
              <div className="flex flex-none gap-2">
                <Pill tone="warm" icon={<FlameLineIcon size={18} />} srLabel={ui.home.streak(user.streak)} title={ui.home.streak(user.streak)}>
                  {user.streak}
                </Pill>
                <Pill icon={<BoltLineIcon size={18} />} className="text-hint-soft-ink" srLabel={ui.home.xp(user.xp)}>
                  {user.xp}
                </Pill>
              </div>
            )}
          </div>
          {guest && (
            <p className="absolute top-21 left-gutter m-0 max-w-64 rounded-sm bg-card/90 px-3 py-1.5 text-label leading-snug font-extrabold text-ink" data-testid="home-tutor-hi">
              {ch.name}: «{ch.hi}»
            </p>
          )}

          {/* island labels = real buttons */}
          {ISLANDS.map((isl) => {
            const info = islandInfo(isl.id);
            // never wider than the map edge (big text at 360 px): the subtitle truncates instead
            const pos = { left: `${isl.left}%`, top: `${isl.top}%`, maxWidth: `calc(${100 - isl.left}% - var(--spacing-stack))` };
            if (!isl.href)
              return (
                <span key={isl.id} className={LABEL} style={pos} role="img" aria-label={ui.home.islandLocked(isl.name)} data-testid={`island-${isl.id}`}>
                  <LockIcon size={14} />
                  <span>
                    <b className="block font-head text-body leading-tight font-extrabold">{isl.name}</b>
                    <span className="block text-caption leading-tight font-bold text-mut">{ui.home.islandSoon}</span>
                  </span>
                </span>
              );
            const first = info ? (isl.id === "ingliz" ? ui.home.islandBeta : info.next) : ui.home.islandSoon;
            const sub = info ? `${first} · ${info.pct}%` : first;
            return (
              <Link key={isl.id} href={isl.href} className={`${LABEL} ui-ring transition-transform active:scale-95`} style={pos} aria-label={`${isl.name}, ${sub}`} data-testid={`island-${isl.id}`}>
                <span aria-hidden className="h-3 w-3 flex-none rounded-pill" style={{ background: isl.dot }} />
                <span className="min-w-0">
                  <b className="block truncate font-head text-body leading-tight font-extrabold">{isl.name}</b>
                  <span className="flex max-w-36 text-caption leading-tight font-bold whitespace-nowrap text-mut">
                    <span className="truncate">{first}</span>
                    {info && <span className="flex-none">&nbsp;· {info.pct}%</span>}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        {/* today's lesson: one green CTA, floating over the sky */}
        <div className="relative z-10 -mt-7 px-3">
          {cur ? (
            <Card className="rounded-lg p-4" role="region" aria-label={ui.home.today} data-testid="home-today">
              <div className="flex items-center gap-3.5">
                <span className="h-16 w-16 flex-none overflow-hidden rounded-tile" style={{ background: TOPIC_BG[curKind] }}>
                  <TopicArt kind={curKind} className="h-full w-full" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="v2-label">{ui.home.todayMeta(6)}</div>
                  <h2 className="t-h3 m-0 truncate">{cur.title}</h2>
                  <ProgressBar value={Math.round(cur.p * 100)} label={ui.home.mastery} height={8} className="mt-2" />
                </div>
              </div>
              <MainButton href={`/lesson/${cur.id}`} icon={<PlayIcon size={20} />} className="mt-4">
                {ui.home.continue}
              </MainButton>
            </Card>
          ) : (
            loaded && (
              <Card className="rounded-lg p-5">
                <h2 className="t-h3 m-0">{ui.home.noPath}</h2>
                <MainButton href="/diagnostic" className="mt-3">
                  {ui.home.diagnostic}
                </MainButton>
              </Card>
            )
          )}
        </div>
      </div>

      {/* any topic (beta): smaller, keeps the TopicAsk feature reachable. The outer pb-tabbar keeps it clear of the bar
          when scrolled to the end. */}
      <div className="px-3 pt-stack pb-gutter">
        <TopicAsk />
      </div>
    </div>
  );
}

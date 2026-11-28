"use client";
// "Dunyo" — Home (Buddy UI v2, docs/mockups/v2/2-dunyo-xaritasi.png): the painted world map with the subject islands.
// The island labels are real buttons (≥ 44 px) → each subject's topics page; Kimyo is locked ("Tez orada").
// Header: avatar · hello · level/grade · streak + XP chips. "Bugungi dars" card with ONE green "Davom ettirish".
// Below the fold: "Qaysi mavzuni o'rganmoqchisiz?" (any-topic lessons, TopicAsk) so that feature stays reachable.
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import AppShell from "@/components/ui/AppShell";
import TutorPortrait from "@/components/characters/TutorPortrait";
import TopicArt, { TOPIC_BG, topicKind } from "@/components/v2/TopicArt";
import { BoltIcon, FlameIcon, LockIcon, PlayIcon } from "@/components/ui/icons";
import TopicAsk from "@/components/home/TopicAsk";
import { subjectSkills } from "@/config/subjects";
import { getCharacter } from "@/config/characters";
import { GUEST_NAME } from "@/config/brand";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";

/** the islands on public/art/world-map.webp (label anchors in % of the map, measured on the mockup) */
const ISLANDS = [
  { id: "kimyo", name: "Kimyo", left: 11.5, top: 36.5, dot: "", href: null as string | null },
  { id: "fizika", name: "Fizika", left: 60, top: 39.5, dot: "#f08a34", href: "/fan/fizika" },
  { id: "matematika", name: "Matematika", left: 6, top: 66, dot: "#4a7fe0", href: "/fan/matematika" },
  { id: "ingliz", name: "Ingliz tili", left: 55, top: 82, dot: "#d84b3a", href: "/fan/ingliz" },
];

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
    <AppShell>
      <div className="relative">
        {/* the painted world map (the only art on this screen) */}
        <div className="relative w-full overflow-hidden md:rounded-b-[30px]" role="group" aria-label={ui.v2.mapLabel}>
          <img src="/art/world-map.webp" alt="" width={1024} height={1536} className="float-img-slow block h-auto w-full select-none" draggable={false} fetchPriority="high" />

          {/* header over the sky */}
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-4 pt-4">
            <Link href="/tutors" aria-label={t.home.chooseTutor} title={t.home.chooseTutor} className="flex min-w-0 items-center gap-3 no-underline">
              <span className="h-14 w-14 flex-none overflow-hidden rounded-full border-[3px] border-white bg-tan-soft shadow-[0_4px_12px_rgba(0,0,0,.12)]">
                <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-full w-full" alt="" />
              </span>
              <span className="min-w-0">
                <h1 className="m-0 truncate text-[22px] leading-tight font-extrabold text-ink">{guest || !user ? ui.v2.helloGuest : ui.v2.hello(nick)}</h1>
                {user && <span className="block text-[13px] font-extrabold text-[#3d3a35]">{ui.v2.levelGrade(user.level, user.grade)}</span>}
              </span>
            </Link>
            {user && (
              <div className="flex flex-none gap-2">
                <span className="chip h-10 px-3 text-[15px]" title={t.profile.streakDays(user.streak)} aria-label={ui.v2.streak(user.streak)}>
                  <FlameIcon size={18} /> {user.streak}
                </span>
                <span className="chip h-10 px-3 text-[15px] text-[#7a4a00]" aria-label={ui.v2.xp(user.xp)}>
                  <BoltIcon size={18} /> {user.xp}
                </span>
              </div>
            )}
          </div>
          {guest && (
            <p className="absolute top-[84px] left-4 m-0 max-w-[260px] rounded-2xl bg-white/90 px-3 py-1.5 text-[13px] leading-snug font-extrabold text-ink" data-testid="home-tutor-hi">
              {ch.name}: «{ch.hi}»
            </p>
          )}

          {/* island labels = real buttons */}
          {ISLANDS.map((isl) => {
            const info = islandInfo(isl.id);
            const box = "absolute flex min-h-[48px] items-center gap-2.5 rounded-[18px] bg-white px-3.5 py-2 shadow-[0_4px_0_rgba(70,52,25,.08),0_8px_18px_rgba(30,40,80,.18)] no-underline";
            if (!isl.href)
              return (
                <span key={isl.id} className={`${box} text-ink`} style={{ left: `${isl.left}%`, top: `${isl.top}%` }} role="img" aria-label={ui.v2.islandLocked(isl.name)} data-testid={`island-${isl.id}`}>
                  <LockIcon size={14} />
                  <span>
                    <b className="block font-head text-[16px] leading-tight font-extrabold">{isl.name}</b>
                    <span className="block text-[12px] leading-tight font-bold text-mut">{ui.v2.islandSoon}</span>
                  </span>
                </span>
              );
            const first = info ? (isl.id === "ingliz" ? ui.v2.islandBeta : info.next) : ui.v2.islandSoon;
            const sub = info ? `${first} · ${info.pct}%` : first;
            return (
              <Link key={isl.id} href={isl.href} className={`${box} press-in text-ink`} style={{ left: `${isl.left}%`, top: `${isl.top}%` }} aria-label={`${isl.name}, ${sub}`} data-testid={`island-${isl.id}`}>
                <span aria-hidden className="h-3 w-3 flex-none rounded-full" style={{ background: isl.dot }} />
                <span>
                  <b className="block font-head text-[16px] leading-tight font-extrabold">{isl.name}</b>
                  <span className="flex max-w-[150px] text-[12px] leading-tight font-bold whitespace-nowrap text-mut">
                    <span className="truncate">{first}</span>
                    {info && <span className="flex-none">&nbsp;· {info.pct}%</span>}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        {/* today's lesson: one green CTA */}
        <div className="relative z-10 -mt-7 px-3">
          {cur ? (
            <section className="card rounded-[28px] p-4" aria-label={t.home.today} data-testid="home-today">
              <div className="flex items-center gap-3.5">
                <span className="h-16 w-16 flex-none overflow-hidden rounded-[18px]" style={{ background: TOPIC_BG[topicKind(`${cur.section} ${cur.title}`)] }}>
                  <TopicArt kind={topicKind(`${cur.section} ${cur.title}`)} className="h-full w-full" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-extrabold tracking-[0.06em] text-mut uppercase">{ui.v2.todayMeta(6)}</div>
                  <h2 className="m-0 truncate text-[20px] leading-tight font-extrabold">{cur.title}</h2>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#efe5d6]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cur.p * 100)} aria-label={t.practice.mastery}>
                    <div className="h-full rounded-full bg-cta" style={{ width: `${Math.round(cur.p * 100)}%` }} />
                  </div>
                </div>
              </div>
              <Link href={`/lesson/${cur.id}`} className="btn btn-primary mt-4 w-full">
                <PlayIcon size={20} /> {ui.v2.continue}
              </Link>
            </section>
          ) : (
            loaded && (
              <Link href="/diagnostic" className="card card-press flex items-center gap-3 rounded-[28px] p-5 no-underline">
                <div className="flex-1">
                  <h2 className="m-0 text-[18px] font-extrabold">{t.home.noPath}</h2>
                  <span className="btn btn-primary mt-3 w-full">{t.home.diagnostic}</span>
                </div>
              </Link>
            )
          )}
        </div>

        {/* any topic (beta): keeps the TopicAsk feature reachable */}
        <div className="px-3 pb-2">
          <TopicAsk />
        </div>
      </div>
    </AppShell>
  );
}

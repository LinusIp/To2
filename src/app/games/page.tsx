"use client";
// "O'yinlar" hub (mockup v2 #7): a navy page, "O'yinlar / Har bir o'yin — kichik dunyo" with the XP pill,
// two big painted cards (Blok minorasi, Qizil avtobus) in a swipe row, then "Yana o'yinlar" rows (Kasb sinovi,
// Tezkor hisob, Juftini top, and Vulqon sirri locked). Painted art only on the cards; everything else is flat.
// Both groups are real lists (ul > li > link). ?skill=<id> (a roadmap node) is passed through to the skill-based games.
import { useEffect, useState } from "react";
import Link from "next/link";
import { t } from "@/i18n/uz";
import { useRound } from "@/components/games/useRound";
import { useMe } from "@/lib/client/me";
import { getSkill } from "@/data/skills";
import { courseOf, JOBS } from "@/lib/games/mission";
import { Pill } from "@/components/ui/Chip";
import { BoltIcon, LockLineIcon } from "@/components/games/icons";

const ART = (name: string) => `/art/game-${name}.webp`;

function BigCard({ href, art, bg, title, sub, xp, testId }: { href: string; art: string; bg: string; title: string; sub: string; xp: number; testId: string }) {
  return (
    <li className="w-58 flex-none snap-start">
      <Link href={href} className="hub-big ui-ring block rounded-md no-underline" data-testid={testId} style={{ ["--ring" as string]: "var(--color-gold)" }}>
        <span className={`relative block aspect-[1.4] overflow-hidden rounded-md ${bg}`}>
          <span className="absolute top-3 left-3 z-[1] rounded-pill bg-white/20 px-3 py-1 text-label font-black text-white">{t.games.hub.xp(xp)}</span>
          <img src={art} alt="" width={600} height={600} className="art-float absolute inset-x-0 -bottom-[6%] mx-auto h-[112%] w-auto object-contain" />
        </span>
        <span className="mt-2 block font-head text-body leading-tight font-black text-white">{title}</span>
        <span className="mt-0.5 block truncate text-caption font-bold text-navy-ink">{sub}</span>
      </Link>
    </li>
  );
}

function Row({ href, art, title, sub, locked, testId }: { href?: string; art: string; title: string; sub: string; locked?: boolean; testId: string }) {
  const inner = (
    <>
      <img src={art} alt="" width={600} height={600} loading="lazy" className={`h-15 w-15 flex-none object-contain ${locked ? "opacity-45 grayscale" : ""}`} />
      <span className="min-w-0 flex-1">
        <span className={`block font-head text-body leading-tight font-black ${locked ? "text-navy-ink" : "text-white"}`}>{title}</span>
        <span className="mt-0.5 block text-caption font-bold text-navy-ink">{sub}</span>
      </span>
      {locked && (
        <span className="grid h-9 w-9 flex-none place-items-center self-start rounded-pill bg-white/10 text-navy-ink" aria-hidden>
          <LockLineIcon size={16} />
        </span>
      )}
    </>
  );
  const cls = "flex min-h-20 items-center gap-3.5 rounded-md bg-navy-2 px-3.5 py-2 no-underline";
  return (
    <li>
      {locked ? (
        <div className={cls} data-testid={testId} data-locked="">
          {inner}
        </div>
      ) : (
        <Link href={href!} className={`${cls} hub-row ui-ring`} style={{ ["--ring" as string]: "var(--color-gold)" }} data-testid={testId}>
          {inner}
        </Link>
      )}
    </li>
  );
}

export default function GamesPage() {
  const { skills } = useRound();
  const { user } = useMe();
  const [skillParam, setSkillParam] = useState<string | null>(null);
  useEffect(() => {
    setSkillParam(new URLSearchParams(window.location.search).get("skill"));
  }, []);
  const q = skillParam ? `?skill=${encodeURIComponent(skillParam)}` : "";
  const skill = getSkill(skillParam ?? skills?.[0] ?? "");
  const section = skill?.section ?? t.games.hub.defaultSection;
  // Kasb sinovi row names the job of the learner's course (the game itself rotates jobs on replay)
  const job = JOBS[courseOf(skillParam ?? skills?.[0])][0];
  const xp = user?.xp ?? 0;

  return (
    <>
      {/* the navy page behind everything (the tab bar turns navy itself on /games); md: starts after the sidebar */}
      <div className="fixed inset-0 z-0 bg-navy md:left-58" aria-hidden />
      <div className="relative z-[1] min-h-dvh px-gutter pt-5 pb-6 md:px-6" data-testid="games-hub">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="m-0 t-h1 text-white">{t.games.title}</h1>
            <div className="mt-1 t-small text-navy-ink">{t.games.hub.tagline}</div>
          </div>
          <Pill tone="warm" className="mt-1 flex-none" data-testid="hub-xp">
            <BoltIcon size={17} />
            <span aria-hidden>{xp}</span>
            <span className="sr-only">{t.games.xpEarned(xp)}</span>
          </Pill>
        </div>

        {/* two big painted cards, swipe for the second */}
        <ul className="m-0 -mx-gutter mt-4 flex list-none snap-x snap-mandatory scroll-px-gutter gap-3.5 overflow-x-auto px-gutter pb-1 [scrollbar-width:none]" aria-label={t.games.hub.featured}>
          <BigCard href={`/games/tower${q}`} art={ART("blok-minorasi")} bg="bg-navy-3" title={t.games.tower.name} sub={t.games.hub.towerSub(section)} xp={30} testId="game-card-tower" />
          <BigCard href="/games/bus" art={ART("qizil-avtobus")} bg="bg-game-hub-bus" title={t.games.bus.name} sub={t.games.bus.sub} xp={30} testId="game-card-bus" />
        </ul>

        <h2 className="m-0 mt-4 mb-2.5 t-h3 text-white">{t.games.hub.more}</h2>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label={t.games.hub.more}>
          <Row href={`/games/mission${q}`} art={ART("kasb-sinovi")} title={t.games.hub.missionTitle(job.title)} sub={t.games.hub.missionSub(job.finale.sign)} testId="game-card-mission" />
          <Row href={`/games/speed${q}`} art={ART("tezkor-hisob")} title={t.games.speed.name} sub={t.games.hub.speedSub} testId="game-card-speed" />
          <Row href={`/games/memory${q}`} art={ART("juftini-top")} title={t.games.memory.name} sub={t.games.hub.memorySub} testId="game-card-memory" />
          <Row art={ART("vulqon-sirri")} title={t.games.hub.volcano} sub={t.games.hub.volcanoLock} locked testId="game-card-volcano" />
        </ul>
      </div>
    </>
  );
}

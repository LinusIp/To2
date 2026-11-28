"use client";
// "O'yinlar" hub (mockup v2 #7): a navy page, "O'yinlar / Har bir o'yin — kichik dunyo" with the XP chip,
// two big painted cards (Blok minorasi, Qizil avtobus) in a swipe row, then "Yana o'yinlar" rows (Kasb sinovi,
// Tezkor hisob, Juftini top, and Vulqon sirri locked). Painted art only on the cards; everything else is flat.
// ?skill=<id> (a roadmap node) is passed through to the skill-based games.
import { useEffect, useState } from "react";
import Link from "next/link";
import { t } from "@/i18n/uz";
import AppShell from "@/components/ui/AppShell";
import { useRound } from "@/components/games/useRound";
import { useMe } from "@/lib/client/me";
import { loadBest } from "@/lib/games/client";
import type { GameId } from "@/lib/games/answer";
import { getSkill } from "@/data/skills";
import { courseOf, JOBS } from "@/lib/games/mission";
import { BoltIcon, LockLineIcon } from "@/components/games/icons";

const ART = (name: string) => `/art/game-${name}.webp`;

function BigCard({ href, art, bg, title, sub, xp, testId }: { href: string; art: string; bg: string; title: string; sub: string; xp: number; testId: string }) {
  return (
    <Link href={href} className="hub-big w-[60%] max-w-[250px] flex-none snap-start no-underline" data-testid={testId}>
      <span className="relative block aspect-[1.36] overflow-hidden rounded-[26px]" style={{ background: bg }}>
        <span className="absolute top-3 left-3 z-[1] rounded-full bg-[#ffffff33] px-3 py-1 text-[13px] font-black text-white">{t.games.hub.xp(xp)}</span>
        <img src={art} alt="" width={600} height={600} className="art-float absolute inset-x-0 -bottom-[6%] mx-auto h-[112%] w-auto object-contain" />
      </span>
      <span className="mt-2.5 block font-head text-[19px] leading-tight font-black text-white">{title}</span>
      <span className="mt-0.5 block truncate text-[13px] font-bold text-[#aab3e6]">{sub}</span>
    </Link>
  );
}

function Row({ href, art, title, sub, locked, lockText, testId }: { href?: string; art: string; title: string; sub: string; locked?: boolean; lockText?: string; testId: string }) {
  const inner = (
    <>
      <img src={art} alt="" width={600} height={600} loading="lazy" className={`h-[58px] w-[58px] flex-none object-contain ${locked ? "opacity-45 grayscale" : ""}`} />
      <span className="min-w-0 flex-1">
        <span className={`block font-head text-[17px] leading-tight font-black ${locked ? "text-white/70" : "text-white"}`}>{title}</span>
        <span className="mt-0.5 block text-[13.5px] font-bold text-[#aab3e6]">{locked ? lockText : sub}</span>
      </span>
      {locked && (
        <span className="grid h-9 w-9 flex-none place-items-center self-start rounded-full bg-white/10 text-white/80" aria-hidden>
          <LockLineIcon size={16} />
        </span>
      )}
    </>
  );
  const cls = "flex min-h-[72px] items-center gap-3.5 rounded-[22px] bg-navy-2 px-3.5 py-2 no-underline";
  return locked ? (
    <div className={cls} aria-disabled="true" aria-label={`${title}: ${lockText}`} data-testid={testId}>
      {inner}
    </div>
  ) : (
    <Link href={href!} className={`${cls} hub-row`} data-testid={testId}>
      {inner}
    </Link>
  );
}

export default function GamesPage() {
  const { skills } = useRound();
  const { user } = useMe();
  const [, setBest] = useState<Partial<Record<GameId, number>>>({});
  const [skillParam, setSkillParam] = useState<string | null>(null);
  useEffect(() => {
    setSkillParam(new URLSearchParams(window.location.search).get("skill"));
    void loadBest().then(setBest);
  }, []);
  const q = skillParam ? `?skill=${encodeURIComponent(skillParam)}` : "";
  const skill = getSkill(skillParam ?? skills?.[0] ?? "");
  const section = skill?.section ?? t.games.hub.defaultSection;
  // Kasb sinovi row names the job of the learner's course (the game itself rotates jobs on replay)
  const job = JOBS[courseOf(skillParam ?? skills?.[0])][0];

  return (
    <AppShell>
      {/* the navy page behind everything (the tab bar turns navy itself on /games) */}
      <div className="fixed inset-0 z-0 bg-navy md:left-[232px]" aria-hidden />
      <div className="relative z-[1] min-h-dvh px-[18px] pt-5 pb-6 md:px-6" data-testid="games-hub">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="m-0 font-head text-[32px] leading-[1.05] font-black text-white">{t.games.title}</h1>
            <div className="mt-1.5 text-[15px] font-bold text-[#aab3e6]">{t.games.hub.tagline}</div>
          </div>
          <span className="mt-1 flex flex-none items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[15px] font-black text-[#8a5a00]" aria-label={t.games.xpEarned(user?.xp ?? 0)} data-testid="hub-xp">
            <BoltIcon size={17} /> {user?.xp ?? 0}
          </span>
        </div>

        {/* two big painted cards, swipe for the second */}
        <div className="-mx-[18px] mt-4 flex snap-x snap-mandatory scroll-px-[18px] gap-3.5 overflow-x-auto px-[18px] pb-1 [scrollbar-width:none]" role="list" aria-label={t.games.hub.featured}>
          <BigCard href={`/games/tower${q}`} art={ART("blok-minorasi")} bg="#2a3280" title={t.games.tower.name} sub={t.games.hub.towerSub(section)} xp={30} testId="game-card-tower" />
          <BigCard href="/games/bus" art={ART("qizil-avtobus")} bg="#7a2a3a" title={t.games.bus.name} sub={t.games.bus.sub} xp={30} testId="game-card-bus" />
        </div>

        <h2 className="m-0 mt-5 mb-3 font-head text-[20px] font-black text-white">{t.games.hub.more}</h2>
        <div className="flex flex-col gap-3">
          <Row href={`/games/mission${q}`} art={ART("kasb-sinovi")} title={t.games.hub.missionTitle(job.title)} sub={t.games.hub.missionSub(job.finale.sign)} testId="game-card-mission" />
          <Row href={`/games/speed${q}`} art={ART("tezkor-hisob")} title={t.games.speed.name} sub={t.games.hub.speedSub} testId="game-card-speed" />
          <Row href={`/games/memory${q}`} art={ART("juftini-top")} title={t.games.memory.name} sub={t.games.hub.memorySub} testId="game-card-memory" />
          <Row art={ART("vulqon-sirri")} title={t.games.hub.volcano} sub="" locked lockText={t.games.hub.volcanoLock} testId="game-card-volcano" />
        </div>
      </div>
    </AppShell>
  );
}

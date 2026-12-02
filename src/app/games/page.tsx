"use client";
// "O'yinlar" hub v4 (mockup docs/design/buddy-design-v4/mockup/games-v4/1-oyinlar-hub.html): a voxel meadow playground
// under a blocky sky. Top: the "O'yinlar" pill, streak and XP. The day's game ("Kun o'yini · ×2 XP", rotating daily,
// hub.ts) floats big on its island with a white name plate, stars and a green play button. Below, a 3-column grid of
// the other game islands with name plates and stars, a subject tag (½ maths, ABC English), Blokbek's "Seni kutyapti"
// challenge on Tezkor hisob, and the locked Vulqon sirri volcano with its progress. Real lists (ul > li > a).
// ?skill=<id> (a roadmap node) is passed through to the skill-based games.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { t } from "@/i18n/uz";
import { useRound } from "@/components/games/useRound";
import { useMe } from "@/lib/client/me";
import { courseOf, JOBS, type Course } from "@/lib/games/mission";
import { dailyGame, HUB_GAMES, starsFor, VOLCANO_GOAL, volcanoOpen, type HubGame } from "@/lib/games/hub";
import { loadBest, loadRace, playedCount } from "@/lib/games/client";
import { g4 } from "@/lib/games/strings.uz";
import { getProgress } from "@/lib/progress/client";
import css from "@/components/games/hub.module.css";

const ART: Record<HubGame | "volcano", string> = {
  tower: "/art/game-blok-minorasi.webp",
  speed: "/art/game-tezkor-hisob.webp",
  bus: "/art/game-qizil-avtobus.webp",
  memory: "/art/game-juftini-top.webp",
  mission: "/art/game-kasb-sinovi.webp",
  volcano: "/art/game-vulqon-sirri.webp",
};
const TAG: Record<Course, { label: string; bg: string }> = {
  math: { label: "½", bg: "#2563eb" },
  physics: { label: "F", bg: "#0a7a6e" },
  english: { label: "ABC", bg: "#c2363b" },
};

function Stars({ n, size = 18 }: { n: number; size?: number }) {
  return (
    <span className="flex justify-center gap-px" role="img" aria-label={g4.hub.stars(n)} data-stars={n}>
      {[0, 1, 2].map((k) => (
        <svg key={k} width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ color: k < n ? "#ffb800" : "#d5d9e0" }}>
          <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}

const Flame = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
    <path d="M12 2.8c.6 3.6 5.6 5.6 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.8 1.6-4 2-6.6 1.5 1.1 2.4 2.6 2.4 4.4 1.2-2 1.4-5.6 1.2-8.8z" fill="currentColor" />
  </svg>
);
const Bolt = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
    <path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor" />
  </svg>
);
const Pad = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
    <rect x="2.5" y="7" width="19" height="11" rx="5.5" />
    <path d="M7 11v3M5.5 12.5h3" />
    <circle cx="15.5" cy="11.5" r=".6" fill="currentColor" />
    <circle cx="17.5" cy="13.5" r=".6" fill="currentColor" />
  </svg>
);
const Lock = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);

/** decorative voxel trees and flowers on the meadow (fixed spots, like the mockup) */
const TREES = [
  [10, 374, 36],
  [342, 508, 40],
  [8, 643, 44],
] as const;
const SPECKS = Array.from({ length: 46 }, (_, i) => [(i * 97) % 380, 340 + ((i * 151) % 500), i % 3 === 0] as const);
/** [left px of 390, bottom px above the meadow line, w, h] */
const CLOUDS = [
  [-20, 200, 120, 30],
  [10, 226, 60, 24],
  [250, 250, 150, 37],
  [287, 284, 75, 30],
] as const;

export default function GamesPage() {
  const { skills } = useRound();
  const { user } = useMe();
  const [skillParam, setSkillParam] = useState<string | null>(null);
  const [best, setBest] = useState<Partial<Record<HubGame, number>>>({});
  const [raceStars, setRaceStars] = useState(0);
  const [played, setPlayed] = useState(0);
  const [progressStreak, setProgressStreak] = useState<number | null>(null);
  // the same on the server and in the browser (Tashkent day), so the big island never swaps after hydration
  const today = useMemo(() => dailyGame(), []);
  useEffect(() => {
    setSkillParam(new URLSearchParams(window.location.search).get("skill"));
    setPlayed(playedCount());
    void loadBest().then(setBest);
    void loadRace().then((r) => setRaceStars(r.stars));
    void getProgress().then((p) => p && setProgressStreak(p.streak.current));
  }, []);
  const q = skillParam ? `?skill=${encodeURIComponent(skillParam)}` : "";
  const course = courseOf(skillParam ?? skills?.[0]);
  const job = JOBS[course][0];

  const games = useMemo(() => {
    const meta: Record<HubGame, { name: string; href: string; course: Course }> = {
      tower: { name: t.games.tower.name, href: `/games/tower${q}`, course },
      speed: { name: g4.race.name, href: `/games/speed${q}`, course: "math" },
      bus: { name: t.games.bus.name, href: "/games/bus", course: "english" },
      memory: { name: t.games.memory.name, href: `/games/memory${q}`, course: "math" },
      mission: { name: job.title, href: `/games/mission${q}`, course },
    };
    return HUB_GAMES.map((id) => ({ id, ...meta[id], stars: starsFor(id, best[id], raceStars) }));
  }, [q, course, job.title, best, raceStars]);
  const daily = games.find((g) => g.id === today) ?? games[0];
  const rest = games.filter((g) => g.id !== daily.id);
  const xp = user?.xp ?? 0;
  const streak = progressStreak ?? user?.streak ?? 0;
  const volcanoPct = Math.min(100, Math.round((played / VOLCANO_GOAL) * 100));

  return (
    <>
      <div className={css.meadow} aria-hidden>
        {SPECKS.map(([x, y, dark], i) => (
          <span key={i} className={css.speck} style={{ left: x, top: y, background: dark ? "#71c653" : "#8fdd70" }} />
        ))}
        {TREES.map(([x, y, s], i) => (
          <span key={i} className={css.tree} style={{ left: x, top: y, width: s, height: s }} />
        ))}
      </div>

      <div className={css.page} data-testid="games-hub">
        <header className="relative z-[4] flex flex-wrap items-center gap-2">
          <h1 className="m-0 flex h-10 items-center gap-2 rounded-[20px] bg-[#12164a] py-0 pr-3.5 pl-1.5 text-[17px] font-black text-white">
            <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[#7c4ddb]">
              <Pad />
            </span>
            {g4.hub.title}
          </h1>
          <span className="flex-1" />
          <span className={css.pill} style={{ color: "#e0640a" }} role="img" aria-label={g4.hub.streak(streak)} data-testid="hub-streak">
            <Flame />
            <span aria-hidden>{streak}</span>
          </span>
          <span className={css.pill} style={{ color: "#9a6400" }} role="img" aria-label={g4.hub.xp(xp)} data-testid="hub-xp">
            <Bolt />
            <span aria-hidden>{xp}</span>
          </span>
        </header>

        {/* the day's game */}
        <Link href={daily.href} className={`${css.daily} ${css.press}`} aria-label={`${g4.hub.dailyAria(daily.name)}. ${g4.hub.stars(daily.stars)}`} data-testid={`game-card-${daily.id}`} data-daily="1">
          {/* the sky ends where the island meets the meadow, whatever height the island gets */}
          <span className={css.skyBand} aria-hidden>
            {CLOUDS.map(([x, y, w, h], i) => (
              <span key={i} className={css.cloud} style={{ left: `${(x / 390) * 100}%`, bottom: y, width: w, height: h }} />
            ))}
          </span>
          <img src={ART[daily.id]} alt="" width={600} height={600} className={`${css.float} ${css.dailyArt}`} />
          <span className={css.dailyTag} aria-hidden>
            {g4.hub.daily.toUpperCase()}
          </span>
          <span className={css.dailyPlate} aria-hidden>
            <span>
              <span className="block text-[18px] leading-tight font-black text-[#1b1f2a]">{daily.name}</span>
              <Stars n={daily.stars} />
            </span>
            <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#1f8a3a] text-white shadow-[0_4px_0_#156a2b]">
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
                <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
              </svg>
            </span>
          </span>
        </Link>

        <ul className="m-0 grid flex-none list-none grid-cols-3 gap-x-2.5 gap-y-3 p-0" aria-label={g4.hub.list}>
          {rest.map((g) => (
            <li key={g.id} className="min-w-0">
              <Link href={g.href} className={`${css.island} ${css.press}`} aria-label={`${g.name}. ${g.stars ? g4.hub.stars(g.stars) : ""}${g.id === "speed" ? `. ${g4.hub.waitingAria("Blokbek")}` : ""}`} data-testid={`game-card-${g.id}`}>
                <img src={ART[g.id]} alt="" width={600} height={600} className={css.islandArt} />
                {g.id !== "speed" && (
                  <span className={css.tag} style={{ background: TAG[g.course].bg }} aria-hidden>
                    {TAG[g.course].label}
                  </span>
                )}
                {g.id === "speed" && (
                  <span className={css.waiting} aria-hidden data-testid="hub-waiting">
                    <img src="/ui/blokbek_idle_face.webp" alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full bg-white object-cover" />
                    {g4.hub.waiting}
                  </span>
                )}
                <span className={css.plate} aria-hidden>
                  <span className="block truncate text-[clamp(12px,3.6vw,14px)] leading-tight font-black tracking-[-0.01em] text-[#1b1f2a]">{g.name}</span>
                  <span className="mt-0.5 block">
                    <Stars n={g.stars} size={16} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li className="min-w-0">
            <div className={css.island} data-testid="game-card-volcano" data-locked="" role="img" aria-label={`${t.games.hub.volcano}. ${g4.hub.locked(played, VOLCANO_GOAL)}`}>
              <img src={ART.volcano} alt="" width={600} height={600} className={`${css.islandArt} opacity-55 grayscale`} />
              <span className={css.lock} aria-hidden>
                <Lock />
              </span>
              <span className={css.plate} aria-hidden>
                <span className="block truncate text-[clamp(12px,3.6vw,14px)] leading-tight font-black tracking-[-0.01em] text-[#1b1f2a]">{t.games.hub.volcano}</span>
                <span className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-black text-[#667085]">
                  <span className="h-[7px] w-11 overflow-hidden rounded-[7px] bg-[#e5e7eb]">
                    <span className="block h-full rounded-[7px] bg-[#ffb800]" style={{ width: `${volcanoOpen(played) ? 100 : volcanoPct}%` }} />
                  </span>
                  {Math.min(played, VOLCANO_GOAL)}/{VOLCANO_GOAL}
                </span>
              </span>
            </div>
          </li>
        </ul>
      </div>
    </>
  );
}

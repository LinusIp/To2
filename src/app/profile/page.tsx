"use client";
// "Profil" (Buddy UI v2, docs/mockups/v2/12-profil.png): the learner card (tutor face · level · XP bar), the week's
// streak, badges as flat SVG medals, "Mening dunyolarim" (the games, with their diorama art), and the entries to
// Progress and Mukofotlar. The gear opens Sozlamalar (/settings).
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "@/components/ui/AppShell";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { ChevronIcon, FlameIcon, GearIcon } from "@/components/ui/icons";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { getCharacter } from "@/config/characters";
import { GUEST_NAME } from "@/config/brand";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";

const DAYS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const WORLDS = [
  { href: "/games/tower", art: "/art/game-blok-minorasi.webp", name: "Blok minorasi" },
  { href: "/games/speed", art: "/art/game-tezkor-hisob.webp", name: "Tezkor hisob" },
  { href: "/games/memory", art: "/art/game-juftini-top.webp", name: "Juftini top" },
  { href: "/games/mission", art: "/art/game-kasb-sinovi.webp", name: "Kasb sinovi" },
];

/** a flat ribbon medal; `on` = earned (colour) else grey with a lock */
function Medal({ color, on, glyph }: { color: string; on: boolean; glyph: "check" | "star" | "bars" | "flame" }) {
  const c = on ? color : "#b8b2a7";
  return (
    <svg viewBox="0 0 64 76" width="58" height="68" aria-hidden>
      <path d="M18 2h10l8 24h-12z" fill={on ? color : "#cfc9be"} opacity=".75" />
      <path d="M46 2H36l-8 24h12z" fill={on ? color : "#cfc9be"} />
      <circle cx="32" cy="46" r="24" fill={c} />
      <circle cx="32" cy="46" r="17" fill="#fff" opacity=".22" />
      {!on ? (
        <path d="M25 46v-4a7 7 0 0 1 14 0v4M23 46h18v11H23z" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      ) : glyph === "check" ? (
        <path d="M23 46l6 6 12-13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      ) : glyph === "star" ? (
        <path d="M32 34l3.6 7.4 8 1.1-5.8 5.6 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.8-5.6 8-1.1z" fill="#fff" />
      ) : glyph === "bars" ? (
        <path d="M23 56V47h5v9M30 56V39h5v17M37 56V43h5v13" fill="#fff" />
      ) : (
        <path d="M32 34c5 6 9 9 9 15a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 2 4 3 4-1-4 0-8 2-11z" fill="#fff" />
      )}
    </svg>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, mastery, lessonsFinished, load } = useMe();
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  const gear = (
    <Link href="/settings" aria-label={ui.v2.settings} title={ui.v2.settings} className="icon-btn rounded-full bg-white shadow-[var(--shadow-1)]">
      <GearIcon size={24} />
    </Link>
  );
  const top = (
    <div className="flex min-h-[64px] items-center justify-between px-4 pt-4 md:px-2 md:pt-6">
      <h1 className="m-0 text-[30px] font-extrabold">{ui.v2.profile}</h1>
      {gear}
    </div>
  );
  if (!user)
    return (
      <AppShell>
        {top}
        <SkeletonPage rows={3} />
      </AppShell>
    );

  const ch = getCharacter(user.characterId);
  const nick = user.nickname?.trim() && user.nickname !== GUEST_NAME ? user.nickname : ch.name;
  const mastered = Object.values(mastery).filter((p) => p >= MASTERED).length;
  // the week's streak: the last `streak` days up to today, Monday-first
  const today = (new Date().getDay() + 6) % 7;
  const lit = (d: number) => d <= today && today - d < user.streak;
  const badges = [
    { name: "Seriya", sub: t.profile.badgeNames.streak3, on: user.streak >= 3, color: "#f08a34", glyph: "check" as const },
    { name: "Yulduz", sub: t.profile.badgeNames.xp100, on: user.xp >= 100, color: "#3d6fe0", glyph: "star" as const },
    { name: "Quruvchi", sub: t.profile.badgeNames.first, on: lessonsFinished >= 1, color: "#2c8a4a", glyph: "bars" as const },
    { name: "Poygachi", sub: t.profile.badgeNames.master5, on: mastered >= 5, color: "#c0503a", glyph: "flame" as const },
  ];

  return (
    <AppShell>
      {top}
      <div className="stagger flex flex-col gap-4 px-4 pb-6 md:px-2">
        {/* learner card */}
        <section className="flex items-center gap-4 rounded-[28px] bg-tan p-4" aria-label={nick}>
          <span className="h-[72px] w-[72px] flex-none overflow-hidden rounded-full border-4 border-white bg-tan-soft">
            <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-full w-full" alt="" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-head text-[24px] leading-tight font-extrabold text-ink">{nick}</div>
            <div className="text-[14px] font-extrabold text-ink">
              {user.level}-daraja · {user.xpInLevel} / {user.xpPerLevel} XP
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/60" role="progressbar" aria-valuemin={0} aria-valuemax={user.xpPerLevel} aria-valuenow={user.xpInLevel} aria-label="XP">
              <div className="h-full rounded-full bg-ink" style={{ width: `${Math.round((user.xpInLevel / Math.max(1, user.xpPerLevel)) * 100)}%` }} />
            </div>
          </div>
        </section>

        {/* streak week */}
        <section className="card rounded-[24px] p-4" aria-label={ui.v2.streak(user.streak)}>
          <h2 className="m-0 text-[18px] font-extrabold">{ui.v2.streak(user.streak)}</h2>
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {DAYS.map((d, i) => (
              <div key={d} className="flex flex-col items-center gap-1">
                <span className={`grid h-10 w-full max-w-[42px] place-items-center rounded-[12px] ${lit(i) ? "bg-[#fde6d2]" : "bg-[#efe9df] opacity-60"}`}>
                  <FlameIcon size={18} />
                </span>
                <span className="text-[12px] font-bold text-mut">{d}</span>
              </div>
            ))}
          </div>
        </section>

        {/* badges */}
        <section aria-label={ui.v2.badges}>
          <h2 className="m-0 mb-2 text-[22px] font-extrabold">{ui.v2.badges}</h2>
          <div className="grid grid-cols-4 gap-1">
            {badges.map((b) => (
              <div key={b.name} className="flex flex-col items-center text-center" aria-label={`${b.name}: ${b.on ? b.sub : "yopiq"}`} role="img">
                <span className={b.on ? "float-img" : ""}>
                  <Medal color={b.color} on={b.on} glyph={b.glyph} />
                </span>
                <b className="mt-1 text-[14px] leading-tight font-extrabold">{b.name}</b>
                <span className="text-[12px] leading-tight font-bold text-mut">{b.on ? b.sub : "Yopiq"}</span>
              </div>
            ))}
          </div>
        </section>

        {/* my worlds = the games (diorama art) */}
        <section aria-label={ui.v2.myWorlds}>
          <h2 className="m-0 mb-2 text-[22px] font-extrabold">{ui.v2.myWorlds}</h2>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
            {WORLDS.map((w) => (
              <Link key={w.href} href={w.href} className="card press-in flex w-[150px] flex-none flex-col items-center rounded-[24px] p-3 no-underline">
                <img src={w.art} alt="" width={600} height={600} loading="lazy" className="float-img h-[110px] w-[110px] object-contain" />
                <span className="mt-1 text-center text-[14px] font-extrabold text-ink">{w.name}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* entries: Progress and Mukofotlar live under Profil */}
        <nav className="card overflow-hidden rounded-[24px]" aria-label={ui.v2.profile}>
          {[
            { href: "/progress", label: t.tabs.progress },
            { href: "/rewards", label: t.tabs.rewards },
            { href: "/settings", label: ui.v2.settings },
          ].map((r, i) => (
            <Link key={r.href} href={r.href} className={`flex min-h-14 items-center px-4 text-[16px] font-extrabold text-ink no-underline hover:bg-[#fbf7f0] ${i ? "border-t border-line" : ""}`}>
              {r.label}
              <ChevronIcon className="ml-auto text-mut" />
            </Link>
          ))}
        </nav>
      </div>
    </AppShell>
  );
}

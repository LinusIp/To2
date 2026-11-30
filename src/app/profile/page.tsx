"use client";
// "Profil" (Buddy UI v2, docs/mockups/v2/12-profil.png): the learner card (tutor face · level · XP bar), the week's
// streak with the record, badges as flat SVG medals and "Mening dunyolarim" (the games, with their diorama art).
// The gear opens Sozlamalar (/settings), which also holds the entries to Progress, Mukofotlar and Qulaylik.
// Tokens only — no raw hex / px font sizes in this file.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { FlameLineIcon, GearIcon } from "@/components/ui/icons";
import { ScreenTop } from "@/components/ui/AppShell";
import { Card, LinkCard } from "@/components/ui/Card";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { getCharacter } from "@/config/characters";
import { tokenVar } from "@/config/tokens";
import { GUEST_NAME } from "@/config/brand";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { readPref, writePref } from "@/lib/client/prefs";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";

const DAYS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
// the games, in the mockup's order (Blok minorasi · Qizil avtobus · the builder mission first)
const WORLDS = [
  { href: "/games/tower", art: "/art/game-blok-minorasi.webp", name: "Blok minorasi" },
  { href: "/games/bus", art: "/art/game-qizil-avtobus.webp", name: "Qizil avtobus" },
  { href: "/games/mission", art: "/art/game-kasb-sinovi.webp", name: "Kasb sinovi" },
  { href: "/games/speed", art: "/art/game-tezkor-hisob.webp", name: "Tezkor hisob" },
  { href: "/games/memory", art: "/art/game-juftini-top.webp", name: "Juftini top" },
];

type Glyph = "check" | "star" | "bars" | "flame";
/** a flat ribbon medal; `on` = earned (its colour) else grey with a lock. Colours are tokens (CSS variables). */
function Medal({ color, on, glyph }: { color: string; on: boolean; glyph: Glyph }) {
  const c = on ? color : tokenVar.color.faint;
  const ribbon = on ? color : tokenVar.color.edge;
  const white = tokenVar.color.white;
  return (
    <svg viewBox="0 0 64 76" width="58" height="68" aria-hidden>
      <path d="M18 2h10l8 24h-12z" fill={ribbon} opacity=".7" />
      <path d="M46 2H36l-8 24h12z" fill={ribbon} />
      <circle cx="32" cy="46" r="24" fill={c} opacity={on ? 1 : 0.6} />
      <circle cx="32" cy="46" r="17" fill={white} opacity=".2" />
      {!on ? (
        <path d="M25 46v-4a7 7 0 0 1 14 0v4M23 46h18v11H23z" fill="none" stroke={white} strokeWidth="3" strokeLinejoin="round" />
      ) : glyph === "check" ? (
        <path d="M23 46l6 6 12-13" fill="none" stroke={white} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      ) : glyph === "star" ? (
        <path d="M32 34l3.6 7.4 8 1.1-5.8 5.6 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.8-5.6 8-1.1z" fill={white} />
      ) : glyph === "bars" ? (
        <path d="M23 56V47h5v9M30 56V39h5v17M37 56V43h5v13" fill={white} />
      ) : (
        <path d="M32 34c5 6 9 9 9 15a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 2 4 3 4-1-4 0-8 2-11z" fill={white} />
      )}
    </svg>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, mastery, lessonsFinished, load } = useMe();
  /** the longest streak seen on this device (the server keeps only the current one) */
  const [best, setBest] = useState(0);
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);
  useEffect(() => {
    if (!user) return;
    const b = Math.max(user.streak, Number(readPref("streakBest", "0")) || 0);
    writePref("streakBest", String(b));
    setBest(b);
  }, [user]);

  const top = (
    <ScreenTop
      title={ui.v2.profile}
      back={null}
      right={
        <Link href="/settings" aria-label={ui.v2.settings} title={ui.v2.settings} className="icon-btn ui-ring rounded-pill bg-card shadow-1">
          <GearIcon size={24} />
        </Link>
      }
    />
  );
  if (!user)
    return (
      <>
        {top}
        <SkeletonPage rows={3} />
      </>
    );

  const ch = getCharacter(user.characterId);
  const nick = user.nickname?.trim() && user.nickname !== GUEST_NAME ? user.nickname : ch.name;
  const mastered = Object.values(mastery).filter((p) => p >= MASTERED).length;
  // the week's streak: the last `streak` days up to today, Monday-first
  const today = (new Date().getDay() + 6) % 7;
  const lit = (d: number) => d <= today && today - d < user.streak;
  const pct = Math.round((user.xpInLevel / Math.max(1, user.xpPerLevel)) * 100);
  const badges: { name: string; sub: string; on: boolean; color: string; glyph: Glyph }[] = [
    { name: "Seriya", sub: t.profile.badgeNames.streak3, on: user.streak >= 3, color: tokenVar.color["block-orange"], glyph: "check" },
    { name: "Yulduz", sub: t.profile.badgeNames.xp100, on: user.xp >= 100, color: tokenVar.color["block-blue"], glyph: "star" },
    { name: "Quruvchi", sub: t.profile.badgeNames.first, on: lessonsFinished >= 1, color: tokenVar.color["block-green"], glyph: "bars" },
    { name: "Poygachi", sub: t.profile.badgeNames.master5, on: mastered >= 5, color: tokenVar.color["block-red"], glyph: "flame" },
  ];

  return (
    <>
      {top}
      <div className="stagger mt-2 flex flex-col gap-4 px-gutter pb-section md:px-2">
        {/* learner card */}
        <section className="flex items-center gap-4 rounded-lg bg-tan p-4" aria-label={nick}>
          <span className="size-18 flex-none overflow-hidden rounded-pill border-4 border-card bg-tan-soft">
            <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-full w-full" alt="" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-head text-h2 leading-tight font-black text-ink">{nick}</div>
            <div className="text-small font-extrabold text-ink">
              {user.level}-daraja · {user.xpInLevel} / {user.xpPerLevel} XP
            </div>
            {/* TODO(progress-ink): <ProgressBar tone="ink"> once To2-tokens adds it — ink on a light track, as in the mockup */}
            <div className="mt-2 h-2.5 overflow-hidden rounded-pill bg-card/60" role="progressbar" aria-valuemin={0} aria-valuemax={user.xpPerLevel} aria-valuenow={user.xpInLevel} aria-label="XP">
              <div className="h-full rounded-pill bg-ink" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>

        {/* streak week + record */}
        <Card tone="line" className="p-4 shadow-none!" aria-label={ui.v2.streak(user.streak)} role="group">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="m-0 font-head text-h3 font-black">{ui.v2.streak(user.streak)}</h2>
            {best > 0 && <span className="text-small font-black text-flame">{ui.v2.record(best)}</span>}
          </div>
          <ul className="m-0 mt-3 grid list-none grid-cols-7 gap-1.5 p-0">
            {DAYS.map((d, i) => (
              <li key={d} className="flex flex-col items-center gap-1" aria-label={lit(i) ? ui.profile.dayLit(d) : ui.profile.dayOff(d)}>
                <span className={`grid h-10 w-full max-w-11 place-items-center rounded-xl ${lit(i) ? "bg-tan/40 text-flame" : "bg-soft2 text-faint"}`} aria-hidden>
                  <FlameLineIcon size={18} />
                </span>
                <span className="text-caption font-bold text-mut" aria-hidden>
                  {d}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        {/* badges */}
        <section aria-label={ui.v2.badges}>
          <h2 className="m-0 mb-2 font-head text-h2 font-black">{ui.v2.badges}</h2>
          <div className="grid grid-cols-4 gap-2">
            {badges.map((b) => (
              <div key={b.name} className="flex flex-col items-center text-center" aria-label={`${b.name}: ${b.on ? b.sub : ui.profile.badgeLocked}`} role="img">
                <span className={b.on ? "float-img" : ""}>
                  <Medal color={b.color} on={b.on} glyph={b.glyph} />
                </span>
                <b className="mt-1 max-w-full text-small leading-tight font-extrabold wrap-break-word">{b.name}</b>
                <span className="text-caption leading-tight font-bold text-mut">{b.on ? b.sub : ui.profile.badgeLocked}</span>
              </div>
            ))}
          </div>
        </section>

        {/* my worlds = the games (diorama art) */}
        <section aria-label={ui.profile.worldsLabel}>
          <h2 className="m-0 mb-2 font-head text-h2 font-black">{ui.v2.myWorlds}</h2>
          <div className="no-scrollbar -mx-4 flex gap-stack overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
            {WORLDS.map((w) => (
              <LinkCard key={w.href} href={w.href} tone="line" className="flex w-34 flex-none flex-col items-center rounded-md p-3 shadow-none!">
                <img src={w.art} alt="" width={600} height={600} loading="lazy" className="float-img size-26 object-contain" />
                <span className="mt-1 text-center text-small font-extrabold text-ink">{w.name}</span>
              </LinkCard>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

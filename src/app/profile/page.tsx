"use client";
// "Profil" — Buddy v5 (docs/design/buddy-v5/Buddy-06-Profil.html; CSS: src/components/v5-tutor/v5-tutor.css).
// Layout (owner, 15 Dec 2026): the four stats are one joined grid (.v5-join); two panes from 1024 px.
//   title "Profil" + the settings circle (→ /settings: account /hisob, grade, tutor, sound, …);
//   the learner: avatar letter (their onboarding colour as a v5 pastel; cyan by default), name, "6-sinf · 2026-yil
//     dekabridan beri", the tutor chip (→ /tutors);
//   the sand "Natijalaringni saqla · Kirish" card — only for a guest while accounts are on (/api/auth/config email ≠
//     "off") → /profil-yarat (which links on to /kirish);
//   the 2 × 2 stat bento: streak (progress) · total XP · level · worlds, each opening its screen;
//   "Bu hafta": this week's XP per day (GET /api/progress streak.weekXp) — hatched past days, today solid teal with a
//     black "N XP" tooltip, outlined days ahead; "Maqsad: 20 XP / kun" = the learner's daily goal;
//   below the mockup's content: the first three achievements + "Hammasi" (→ /rewards), kept from the v4 Profil.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RoundButton } from "@/components/ui/RoundButton";
import { SmallButton } from "@/components/ui/Button";
import { IconChip } from "@/components/ui/Bento";
import { Icon5 } from "@/components/ui/icons5";
import { Skeleton, SkeletonPage } from "@/components/ui/Skeleton";
import { AchievementRow } from "@/components/screens/AchievementList";
import { TutorIcon } from "@/components/v5-tutor/icons";
import { v5Face } from "@/components/v5-tutor/art";
import { weekBars } from "@/components/v5-tutor/week";
import { v4Tutor } from "@/components/screens/art";
import { GUEST_NAME } from "@/config/brand";
import { getCharacter } from "@/config/characters";
import { SUBJECTS, subjectSkills } from "@/config/subjects";
import { useMe } from "@/lib/client/me";
import { useBoardMotion } from "@/lib/client/useBoardMotion";
import { accountsOn } from "@/lib/client/auth";
import { getProgress, type AvatarColor, type BadgeView, type ProgressSnapshot } from "@/lib/progress/client";
import { joinedAt } from "@/lib/client/device";
import { num, tv } from "@/i18n/uz-v5-tutor";
import "@/components/v5-tutor/v5-tutor.css";

/** the onboarding avatar colour as a v5 pastel (ink letter on it, ≥ 4.5:1) */
const AVATAR_BG: Record<AvatarColor, string> = {
  brand: "var(--color-cyan)",
  success: "var(--color-mint)",
  teal: "var(--color-teal)",
  orange: "var(--color-sand)",
  purple: "var(--color-teal-soft)",
};

export default function ProfilePage() {
  const router = useRouter();
  const { user, account, mastery, load, loaded } = useMe();
  const [snap, setSnap] = useState<ProgressSnapshot | null | undefined>(undefined);
  const [accountsLive, setAccountsLive] = useState(false);
  const [since, setSince] = useState<Date | null>(null);
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
    void getProgress().then(setSnap);
    void accountsOn().then(setAccountsLive);
    setSince(joinedAt());
  }, [load, router]);

  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, loaded && !!user);

  // worlds = live subjects; visited = the learner has mastery on one of its skills
  const worlds = useMemo(() => {
    const live = SUBJECTS.filter((s) => s.status !== "soon");
    const visited = live.filter((s) => subjectSkills(s.id).some((k) => (mastery[k.id] ?? 0) > 0)).length;
    return { visited: Math.max(1, visited), total: live.length + 3 };
  }, [mastery]);

  if (!loaded || !user) return <SkeletonPage />;
  const name = user.nickname || GUEST_NAME;
  const tutor = v4Tutor(user.characterId);
  const tutorName = getCharacter(tutor).name;
  const badges: BadgeView[] | null | undefined = snap === undefined ? undefined : (snap?.badges ?? null);
  const streak = snap?.streak.current ?? user.streak;
  const goalXp = snap?.today.goal.xp ?? 20;
  const bars = weekBars(snap?.day ?? null, snap?.streak.weekXp ?? null);
  const color = snap?.settings.avatarColor ?? "brand";
  const showSave = accountsLive && !account;

  return (
    <div className="v5t v5t-profile" ref={root}>
      <header className="v5t-title">
        <h1>{tv.profile.title}</h1>
        <RoundButton tone="line" icon={<TutorIcon name="gear" size={20} />} label={tv.profile.settings} href="/settings" />
      </header>

      <div className="v5t-board">
      <div className="v5t-side">
      <div className="v5t-me">
        <span className="v5t-ava" style={{ "--v5t-ava": AVATAR_BG[color] } as CSSProperties} aria-hidden>
          {(name.trim()[0] ?? "A").toUpperCase()}
        </span>
        <div className="min-w-0">
          <h2>{name}</h2>
          <p>{since ? tv.profile.since(user.grade, since) : " "}</p>
          <Link href="/tutors" className="v5t-tchip ui-ring" aria-label={tv.profile.tutorLink(tutorName)}>
            <img src={v5Face(tutor)} width={212} height={212} alt="" />
            {tv.profile.tutor(tutorName)}
          </Link>
        </div>
      </div>

      {showSave && (
        <section className="v5-bento v5t-save" data-tone="sand" aria-label={tv.profile.saveLabel} data-testid="profile-save">
          <span>
            <b>{tv.profile.saveTitle}</b>
            <span>{tv.profile.saveText}</span>
          </span>
          <SmallButton href="/profil-yarat?next=/profile">{tv.profile.saveCta}</SmallButton>
        </section>
      )}

      <div className="v5-join v5-cols-2 v5t-stats">
        <Stat tone="cyan" icon={<Icon5 name="flame" size={17} className="v5t-flame" />} value={num(streak)} label={tv.profile.streak} href="/progress" />
        <Stat tone="mint" icon={<Icon5 name="bolt" size={17} className="v5t-gold" />} value={num(user.xp)} label={tv.profile.xp} href="/progress" />
        <Stat tone="sand" icon={<TutorIcon name="trophy" size={16} />} value={num(user.level)} label={tv.profile.level} href="/rewards" />
        <Stat tone="teal-soft" icon={<Icon5 name="island" size={17} />} value={`${worlds.visited}/${worlds.total}`} label={tv.profile.worlds} href="/home" />
      </div>

      </div>

      <div className="v5t-side">
      <section className="v5-bento v5t-week" data-tone="white" aria-labelledby="profile-week">
        <div className="v5t-week-head">
          <h2 id="profile-week">{tv.profile.week}</h2>
          <span className="v5-pill">{tv.profile.goal(goalXp)}</span>
        </div>
        <ul className="v5t-bars" data-testid="week-bars">
          {bars.map((b) => (
            <li key={b.i} className="v5t-col" data-today={b.kind === "today" ? "" : undefined} aria-label={tv.profile.dayBar(b.i, b.kind === "next" ? null : b.xp, b.kind === "today")}>
              <span className="v5t-bar" data-day={b.kind === "past" ? undefined : b.kind} style={{ height: b.h }} aria-hidden>
                {b.kind === "today" && <span className="v5t-tip">{tv.profile.xpN(b.xp)}</span>}
              </span>
              <span className="v5t-day" aria-hidden>
                {tv.profile.dayShort(b.i)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* not in the mockup: the achievements of the v4 Profil, kept reachable below its content */}
      <section className="v5t-more" aria-labelledby="profile-ach">
        <div className="v5-sec">
          <h2 id="profile-ach" className="v5-sec-title">
            {tv.profile.achievements}
          </h2>
          <Link href="/rewards" className="v5-sec-link ui-ring inline-flex min-h-tap items-center">
            {tv.profile.all}
          </Link>
        </div>
        <ul className="v5-bento v5t-ach divide-y divide-line" data-tone="white" data-testid="profile-achievements">
          {badges === undefined ? (
            [0, 1, 2].map((i) => (
              <li key={i} className="py-3.5">
                <Skeleton className="h-14 w-full rounded-tile" />
              </li>
            ))
          ) : badges === null ? (
            <li className="py-4 text-[14px] font-bold text-mut">{tv.profile.offline}</li>
          ) : (
            badges.slice(0, 3).map((a) => <AchievementRow key={a.id} a={a} />)
          )}
        </ul>
      </section>
      </div>
      </div>
    </div>
  );
}

function Stat({ tone, icon, value, label, href }: { tone: string; icon: ReactNode; value: string; label: string; href: string }) {
  return (
    <Link href={href} className="v5-bento v5t-stat ui-ring" data-tone={tone} aria-label={tv.profile.statOpen(value, label)}>
      <span className="v5t-stat-top">
        <IconChip>{icon}</IconChip>
        {/* the mockup's light ↗ circle (38 px, a 15 px arrow); decorative: the whole card is the link */}
        <span className="v5-go light" aria-hidden>
          <Icon5 name="go" size={15} />
        </span>
      </span>
      <span className="v5t-num">
        <span className="v5t-big">{value}</span>
        <span className="v5t-label">{label}</span>
      </span>
    </Link>
  );
}

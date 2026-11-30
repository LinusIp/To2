"use client";
// "Progress" (Profil → Sozlamalar → Progress; Buddy UI v2 look like docs/mockups/v2/12-profil.png): level + XP,
// per-subject mastery, badges, mastered skills. Tokens only — no raw hex / px font sizes in this file.
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ScreenTop } from "@/components/ui/AppShell";
import { ProgressBar } from "@/components/ui/Progress";
import { Card, LinkCard } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Chip";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/States";
import { ui } from "@/i18n/uz-ui";
import { BarsIcon, CheckIcon, FlameLineIcon, LockIcon, StarLineIcon, TriangleIcon } from "@/components/ui/icons";
import { SUBJECTS } from "@/config/mathTopics";
import { SKILLS, getSkill } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";

const TILE = "grid size-12 flex-none place-items-center rounded-xl bg-soft font-head text-body font-black text-ink";

export default function ProgressPage() {
  const router = useRouter();
  const { user, mastery, lessonsFinished, load } = useMe();
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  if (!user)
    return (
      <>
        <ScreenTop title={t.tabs.progress} back="/settings" />
        <SkeletonPage rows={5} />
      </>
    );

  const mastered = Object.entries(mastery).filter(([, p]) => p >= MASTERED).map(([id]) => id);
  const subj = SUBJECTS.map((s) => {
    const ids = SKILLS.filter((k) => s.sections.includes(k.section)).map((k) => k.id);
    const done = ids.filter((id) => (mastery[id] ?? 0) >= MASTERED).length;
    return { s, pct: Math.round((done / Math.max(1, ids.length)) * 100) };
  });
  const badges = [
    { on: lessonsFinished >= 1, label: t.profile.badgeNames.first },
    { on: user.streak >= 3, label: t.profile.badgeNames.streak3 },
    { on: user.xp >= 100, label: t.profile.badgeNames.xp100 },
    { on: mastered.length >= 1, label: t.profile.badgeNames.master1 },
    { on: mastered.length >= 5, label: t.profile.badgeNames.master5 },
  ];

  return (
    <>
      <ScreenTop title={t.tabs.progress} back="/settings" />
      <div className="mt-2 flex flex-col gap-4 px-gutter pb-section md:px-2">
        {/* level + XP */}
        <section className="flex flex-col gap-stack rounded-lg bg-tan p-4 text-ink" aria-label={t.profile.level}>
          <div className="grid grid-cols-2 gap-stack">
            <div className="flex items-center gap-3 rounded-md bg-card/60 p-3">
              <span className="grid size-11 flex-none place-items-center rounded-xl bg-card" aria-hidden>
                <StarLineIcon size={24} />
              </span>
              <div>
                <div className="font-head text-h1 leading-none font-black">{user.level}</div>
                <div className="mt-1 text-small font-extrabold">{t.profile.level.toLowerCase()}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-md bg-card/60 p-3">
              <span className="grid size-11 flex-none place-items-center rounded-xl bg-card text-flame" aria-hidden>
                <FlameLineIcon size={24} />
              </span>
              <div>
                <div className="font-head text-h1 leading-none font-black">{user.xp}</div>
                <div className="mt-1 text-small font-extrabold">{ui.xp}</div>
              </div>
            </div>
          </div>
          <ProgressBar value={user.xpInLevel} max={user.xpPerLevel} label="XP" tone="cta" height={12} />
          <div className="flex justify-between text-small font-extrabold">
            <span>
              {user.xpInLevel} / {user.xpPerLevel} XP
            </span>
            <span>{t.profile.streakDays(user.streak)}</span>
          </div>
        </section>

        <div className="mx-0.5 mt-2 flex items-center justify-between">
          <h2 className="m-0 font-head text-h3 font-black">{ui.profile.bySubject}</h2>
          <Link href="/roadmap" className="ui-ring flex min-h-tap items-center rounded-sm px-1 text-small font-extrabold text-cta no-underline">
            {t.home.all} →
          </Link>
        </div>
        <div className="stagger flex flex-col gap-stack">
          {subj.map(({ s, pct }) => (
            <LinkCard key={s.id} href={`/roadmap?subject=${s.id}`} tone="line" className="flex items-center gap-3.5 p-3.5 shadow-none!">
              <span className={TILE} aria-hidden>
                {pct === 100 ? <CheckIcon size={20} /> : s.icon === "triangle" ? <TriangleIcon size={22} /> : s.icon === "bars" ? <BarsIcon size={22} /> : s.glyph}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between text-body font-extrabold">
                  <span>{s.title}</span>
                  <span className={pct === 100 ? "text-success" : undefined}>{pct}%</span>
                </div>
                <ProgressBar value={pct} className="mt-1.5" tone="cta" height={10} label={s.title} />
              </div>
            </LinkCard>
          ))}
        </div>

        <div className="mx-0.5 mt-2 flex items-center justify-between">
          <h2 className="m-0 font-head text-h3 font-black">{t.profile.badges}</h2>
          <Pill>{ui.badgesEarned(badges.filter((b) => b.on).length, badges.length)}</Pill>
        </div>
        <div className="stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {badges.map((b) => (
            <div
              key={b.label}
              className={`flex min-h-14 min-w-0 items-center gap-2.5 rounded-tile px-3 py-2.5 text-small leading-tight font-extrabold wrap-break-word ${b.on ? "bg-hint-soft text-hint-soft-ink" : "border-2 border-dashed border-edge bg-card text-mut"}`}
            >
              <span className={`grid size-9 flex-none place-items-center rounded-xl ${b.on ? "bg-card text-gold-dark" : "bg-soft"}`} aria-hidden>
                {b.on ? <StarLineIcon size={20} /> : <LockIcon size={14} />}
              </span>
              {/* min-w-0 + break-word: long words ("o'zlashtirish") wrap at 150 % text instead of widening the page */}
              <span className="min-w-0">{b.label}</span>
            </div>
          ))}
        </div>

        {mastered.length === 0 && (
          <Card tone="line" className="shadow-none!">
            <EmptyState tutor={user.characterId} text={ui.noBadges} />
          </Card>
        )}
        {mastered.length > 0 && (
          <>
            <h2 className="mx-0.5 mt-2 mb-0 font-head text-h3 font-black">{t.profile.mastered}</h2>
            <div className="flex flex-col gap-2">
              {mastered.map((id) => (
                <LinkCard key={id} href={`/practice/${id}`} tone="line" className="flex items-center gap-3 px-3.5 py-3 shadow-none!">
                  <span className="grid size-8 place-items-center rounded-lg bg-success text-white" aria-hidden>
                    <CheckIcon size={14} />
                  </span>
                  <span className="font-extrabold">{getSkill(id)?.title_uz ?? id}</span>
                </LinkCard>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

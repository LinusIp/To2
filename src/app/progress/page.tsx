"use client";
// "Progress" (Profil → Sozlamalar → Progress; Buddy UI v2 look like docs/mockups/v2/12-profil.png): level + XP,
// per-subject mastery, badges, mastered skills. Tokens only — no raw hex / px font sizes in this file.
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ScreenTop } from "@/components/ui/AppShell";
import { ProgressBar } from "@/components/ui/Progress";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { ui } from "@/i18n/uz-ui";
import { BarsIcon, CheckIcon, FlameLineIcon, LockIcon, StarLineIcon, TriangleIcon } from "@/components/ui/icons";
import { SUBJECTS } from "@/config/mathTopics";
import { SKILLS, getSkill } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { useBoardMotion } from "@/lib/client/useBoardMotion";

const TILE = "grid size-12 flex-none place-items-center rounded-xl bg-soft font-head text-body font-black text-ink";

export default function ProgressPage() {
  const router = useRouter();
  const { user, mastery, lessonsFinished, load } = useMe();
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, !!user);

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
      {/* three joined grids (.v5-join): level, badges, subjects; two panes from 1024 px, stacked on phones */}
      <div ref={root} className="mx-auto max-w-[1240px] px-4 py-4 md:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-6">
            {/* level + XP */}
            <section className="v5-join v5-cols-2" aria-label={t.profile.level}>
              <Stat icon={<StarLineIcon size={24} />} value={user.level} label={t.profile.level.toLowerCase()} tone="cyan" />
              <Stat icon={<FlameLineIcon size={24} className="text-flame" />} value={user.xp} label={ui.xp} tone="mint" />
              <div data-cell className="col-span-2 p-4">
                <ProgressBar value={user.xpInLevel} max={user.xpPerLevel} label="XP" tone="cta" height={12} />
                <div className="mt-2 flex justify-between text-small font-extrabold">
                  <span>
                    {user.xpInLevel} / {user.xpPerLevel} XP
                  </span>
                  <span>{t.profile.streakDays(user.streak)}</span>
                </div>
              </div>
            </section>

            <section aria-labelledby="progress-badges">
              <div className="v5-sec">
                <h2 id="progress-badges" className="v5-sec-title">
                  {t.profile.badges}
                </h2>
                <span className="v5-sec-link">{ui.badgesEarned(badges.filter((b) => b.on).length, badges.length)}</span>
              </div>
              <ul className="v5-join v5-cols-2 mt-3!">
                {badges.map((b) => (
                  <li key={b.label}>
                    <div data-cell className={`flex min-h-16 items-center gap-2.5 px-4 py-2.5 text-small leading-tight font-extrabold ${b.on ? "bg-hint-soft! text-hint-soft-ink" : "text-mut"}`}>
                      <span className={`grid size-9 flex-none place-items-center rounded-full ${b.on ? "bg-card text-gold-dark" : "bg-soft"}`} aria-hidden>
                        {b.on ? <StarLineIcon size={20} /> : <LockIcon size={14} />}
                      </span>
                      {/* min-w-0 + break-word: long words ("o'zlashtirish") wrap at 150 % text instead of widening the page */}
                      <span className="min-w-0 wrap-break-word">{b.label}</span>
                    </div>
                  </li>
                ))}
              </ul>
              {mastered.length === 0 && (
                <p className="mx-1 mt-3 mb-0 text-small font-bold text-mut">
                  {ui.noBadges}
                </p>
              )}
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <section aria-labelledby="progress-subjects">
              <div className="v5-sec">
                <h2 id="progress-subjects" className="v5-sec-title">
                  {ui.profile.bySubject}
                </h2>
                <Link href="/roadmap" className="v5-sec-link ui-ring inline-flex min-h-tap items-center">
                  {t.home.all} →
                </Link>
              </div>
              <ul className="v5-join mt-3!">
                {subj.map(({ s, pct }) => (
                  <li key={s.id}>
                    <Link href={`/roadmap?subject=${s.id}`} data-tone="white" className="v5-bento ui-ring flex! min-h-[72px] items-center gap-3.5">
                      <span className={TILE} aria-hidden>
                        {pct === 100 ? <CheckIcon size={20} color="var(--color-ink)" /> : s.icon === "triangle" ? <TriangleIcon size={22} color="var(--color-ink)" /> : s.icon === "bars" ? <BarsIcon size={22} color="var(--color-ink)" /> : s.glyph}
                      </span>
                      <span className="block min-w-0 flex-1">
                        <span className="flex justify-between text-body font-extrabold">
                          <span>{s.title}</span>
                          <span className={pct === 100 ? "text-success" : undefined}>{pct}%</span>
                        </span>
                        <ProgressBar value={pct} className="mt-1.5" tone="cta" height={10} label={s.title} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {mastered.length > 0 && (
              <section aria-labelledby="progress-mastered">
                <div className="v5-sec">
                  <h2 id="progress-mastered" className="v5-sec-title">
                    {t.profile.mastered}
                  </h2>
                </div>
                <ul className="v5-join mt-3!">
                  {mastered.map((id) => (
                    <li key={id}>
                      <Link href={`/practice/${id}`} data-tone="white" className="v5-bento ui-ring flex! items-center gap-3">
                        <span className="grid size-8 flex-none place-items-center rounded-full bg-success text-white" aria-hidden>
                          <CheckIcon size={14} />
                        </span>
                        <span className="font-extrabold">{getSkill(id)?.title_uz ?? id}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Stat({ icon, value, label, tone }: { icon: ReactNode; value: number; label: string; tone: string }) {
  return (
    <div className="v5-bento flex! items-center gap-3" data-tone={tone}>
      <span className="v5-chip" aria-hidden>
        {icon}
      </span>
      <span>
        <span className="block font-head text-h1 leading-none font-black">{value}</span>
        <span className="mt-1 block text-small leading-tight font-extrabold">{label}</span>
      </span>
    </div>
  );
}

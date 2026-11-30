"use client";
// "Mukofotlar" (Profil → Sozlamalar → Mukofotlar; Buddy UI v2 look): badges earned so far + the tutor collection
// (unlocks). Tokens only — no raw hex / px font sizes in this file.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ScreenTop } from "@/components/ui/AppShell";
import { Card } from "@/components/ui/Card";
import { SkeletonPage } from "@/components/ui/Skeleton";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { LockIcon, StarLineIcon, TrophyLineIcon } from "@/components/ui/icons";
import { CHARACTERS, isUnlocked, lockText } from "@/config/characters";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { ui } from "@/i18n/uz-ui";

export default function RewardsPage() {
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
        <ScreenTop title={t.tabs.rewards} back="/settings" />
        <SkeletonPage rows={3} />
      </>
    );

  const mastered = Object.values(mastery).filter((p) => p >= MASTERED).length;
  const badges = [
    { on: lessonsFinished >= 1, label: t.profile.badgeNames.first, need: ui.profile.badgeNeed.first },
    { on: user.streak >= 3, label: t.profile.badgeNames.streak3, need: ui.profile.badgeNeed.streak3 },
    { on: user.xp >= 100, label: t.profile.badgeNames.xp100, need: ui.profile.badgeNeed.xp100 },
    { on: mastered >= 1, label: t.profile.badgeNames.master1, need: ui.profile.badgeNeed.master1 },
    { on: mastered >= 5, label: t.profile.badgeNames.master5, need: ui.profile.badgeNeed.master5 },
  ];
  const got = badges.filter((b) => b.on).length;

  return (
    <>
      <ScreenTop title={t.tabs.rewards} back="/settings" />
      <div className="mt-2 flex flex-col gap-4 px-gutter pb-section md:px-2">
        <section className="flex items-center gap-4 rounded-lg bg-tan p-4 text-ink" aria-label={t.profile.badges}>
          <span className="grid size-14 flex-none place-items-center rounded-md bg-card" aria-hidden>
            <TrophyLineIcon size={30} />
          </span>
          <div>
            <div className="font-head text-h1 leading-none font-black">
              {got}/{badges.length}
            </div>
            <div className="text-small font-extrabold">{t.profile.badges}</div>
          </div>
          <div className="ml-auto text-right">
            <div className="font-head text-h2 leading-none font-black">{user.xp}</div>
            <div className="text-small font-extrabold">XP</div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-2.5">
          {badges.map((b) => (
            <div key={b.label} className={`flex flex-col items-center gap-1.5 rounded-sm p-4 text-center ${b.on ? "bg-hint-soft text-hint-soft-ink" : "border-2 border-dashed border-edge bg-card text-mut"}`}>
              <span aria-hidden>{b.on ? <StarLineIcon size={30} /> : <LockIcon size={22} />}</span>
              <div className="text-small font-black">{b.label}</div>
              {!b.on && <div className="text-caption font-extrabold">{b.need}</div>}
            </div>
          ))}
        </div>

        <h2 className="mx-0.5 mt-2 mb-0 font-head text-h3 font-black">{t.tutors.title}</h2>
        <Card tone="line" className="grid grid-cols-4 gap-2 p-3 shadow-none!">
          {CHARACTERS.map((c) => {
            const open = isUnlocked(c.id, user.xp, user.streak);
            return (
              <div key={c.id} className="flex flex-col items-center gap-1 text-center" role="img" aria-label={open ? c.name : `${c.name}: ${lockText(c, user.xp)}`}>
                <div className={`size-18 overflow-hidden rounded-tile ${open ? "bg-sky" : "bg-soft"}`}>
                  <TutorPortrait id={c.id} pose="idle" frame="face" alt="" className={`h-full w-full ${open ? "" : "opacity-45 saturate-50"}`} />
                </div>
                <div className="text-caption font-black">{c.name}</div>
                {!open && <div className="text-caption font-bold text-mut">{lockText(c, user.xp)}</div>}
              </div>
            );
          })}
        </Card>
      </div>
    </>
  );
}

"use client";
// "Sozlamalar" (behind the Profil gear; Buddy UI v2 look like docs/mockups/v2/12–13): the tutor card, sound /
// notifications, grade, Qulaylik (the one-screen /qulaylik page + every option on its own + the Namuna card), and the
// entries to Progress, Mukofotlar, re-check, privacy. Tokens only — no raw hex / px font sizes in this file.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ScreenTop } from "@/components/ui/AppShell";
import { Card, LinkCard } from "@/components/ui/Card";
import { GhostButton } from "@/components/ui/Button";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { ChevronIcon } from "@/components/ui/icons";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { readPref, writePref } from "@/lib/client/prefs";
import { toast } from "@/components/ui/Toast";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { ui } from "@/i18n/uz-ui";
import { DeviceOnlyNote, OptionList, SampleTest } from "@/components/a11y/QulaylikPanel";
import { Switch } from "@/components/ui/Switch";
import { SegmentedControl } from "@/components/ui/Segmented";

// one icon style (as the Qulaylik profile cards): a soft rounded tile with an ink line icon
const Ico = ({ d }: { d: string }) => (
  <span className="grid size-10 flex-none place-items-center rounded-xl bg-soft text-ink" aria-hidden>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  </span>
);

const LINKS = [
  { href: "/progress", label: t.tabs.progress, d: "M5 20V11M12 20V5M19 20v-6" },
  { href: "/rewards", label: t.tabs.rewards, d: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4" },
  { href: "/tutors", label: t.settings.changeTutor, d: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" },
  { href: "/diagnostic", label: "Qayta tekshiruv (diagnostika)", d: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" },
  { href: "/maxfiylik", label: t.privacy.title, d: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" },
  { href: "/", label: t.settings.about, d: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7h.01" },
];
const ROW = "ui-ring flex min-h-14 w-full items-center gap-3.5 px-4 py-2 text-body font-extrabold text-ink no-underline [&+&]:border-t-2 [&+&]:border-line";

export default function SettingsPage() {
  const router = useRouter();
  const { user, load, setUser } = useMe();
  const [sound, setSound] = useState(true);
  const [notif, setNotif] = useState(true);
  useEffect(() => {
    void load().then((u) => {
      if (!u) router.replace("/onboarding");
    });
    setSound(readPref("sound", "1") === "1");
    setNotif(readPref("notif", "1") === "1");
  }, [load, router]);

  const setGrade = async (g: number) => {
    if (!user) return;
    const r = await fetch("/api/user", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ grade: g }) });
    if (r.ok) {
      setUser({ ...user, grade: g });
      toast(ui.gradeSaved(g), "success");
    } else toast(ui.error, "error");
    void load(true);
  };

  const reset = async () => {
    if (!window.confirm(t.profile.reset + "?")) return;
    await fetch("/api/user", { method: "DELETE" });
    await load(true);
    router.replace("/");
  };

  const ch = getCharacter(user?.characterId);

  if (!user)
    return (
      <>
        <ScreenTop title={t.settings.title} back="/profile" />
        <SkeletonPage rows={3} />
      </>
    );

  return (
    <>
      <ScreenTop title={t.settings.title} back="/profile" />
      <div className="stagger mt-2 flex flex-col gap-4 px-gutter pb-section md:px-2">
        {/* the learner + tutor (tap = change tutor) */}
        <LinkCard href="/tutors" className="flex items-center gap-4 bg-tan! p-4 shadow-none!">
          <span className="size-16 flex-none overflow-hidden rounded-pill border-4 border-card bg-tan-soft">
            <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-full w-full" alt="" />
          </span>
          <span className="min-w-0 flex-1 text-ink">
            <span className="block truncate font-head text-h2 font-black">{user.nickname}</span>
            <span className="text-small font-extrabold">
              {t.common.grade(user.grade)} · {ch.name}
            </span>
          </span>
          <ChevronIcon size={20} className="text-ink" />
        </LinkCard>

        <Card tone="line" className="divide-y-2 divide-line px-3 shadow-none!">
          <div className="flex min-h-tap-lg items-center gap-stack px-1 py-2 text-body font-extrabold text-ink">
            <span className="flex-1">{t.settings.language}</span>
            <span className="font-bold text-mut">{t.settings.languageVal}</span>
          </div>
          <Switch
            checked={sound}
            label={t.settings.sound}
            onChange={(v) => {
              writePref("sound", v ? "1" : "0");
              setSound(v);
            }}
          />
          <Switch
            checked={notif}
            label={t.settings.notifications}
            onChange={(v) => {
              writePref("notif", v ? "1" : "0");
              setNotif(v);
            }}
          />
        </Card>

        <Card tone="line" className="flex flex-wrap items-center justify-between gap-stack px-4 py-3.5 shadow-none!">
          <span className="text-body font-extrabold">{t.settings.grade}</span>
          <SegmentedControl label={t.settings.grade} options={[5, 6, 7, 8, 9].map((g) => ({ value: String(g), label: String(g) }))} value={String(user.grade)} onChange={(v) => void setGrade(Number(v))} />
        </Card>

        {/* Qulaylik: the quick page (text size, colours, profiles) + every option on its own + the Namuna */}
        <section aria-labelledby="qulaylik" className="flex flex-col gap-stack">
          <h2 id="qulaylik" className="m-0 mt-2 font-head text-h2 font-black">
            {t.a11y.title}
          </h2>
          <LinkCard href="/qulaylik?next=/settings" tone="line" className={`${ROW} rounded-md shadow-none!`} data-testid="settings-qulaylik">
            <span className="min-w-0 flex-1">
              <span className="block">{ui.profile.qulaylikRow}</span>
              <span className="block text-small font-bold text-mut">{ui.profile.qulaylikSub}</span>
            </span>
            <ChevronIcon className="text-mut" />
          </LinkCard>
          <OptionList />
          <SampleTest />
          <DeviceOnlyNote />
        </section>

        <Card tone="line" className="overflow-hidden shadow-none!">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={ROW}>
              <Ico d={l.d} />
              {l.label}
              <ChevronIcon className="ml-auto text-mut" />
            </Link>
          ))}
        </Card>

        <GhostButton block onClick={() => void reset()}>
          {t.profile.reset}
        </GhostButton>
      </div>
    </>
  );
}

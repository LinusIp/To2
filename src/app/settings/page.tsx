"use client";
// "Sozlamalar" (design v4 Settings), on the grey ground: grouped lists.
//   QULAYLIK          text size (stepper 100 / 125 / 150 %), high contrast, calm mode, all the other
//                     options (→ /qulaylik)
//   OVOZ VA ESLATMA   sound effects, the tutor's voice speed (cycles slow → normal → fast), the daily reminder
//   OTA-ONALAR UCHUN  the parent panel (PIN), reported answers
//   HISOB             the account (→ /hisob; a guest: "Profil yarat" → /profil-yarat, only while accounts are on), grade,
//                     daily goal (a sheet: the onboarding no longer asks it), change tutor, re-check
//   MA’LUMOT          privacy
//   (own group)       "Boshidan boshlash" in the danger tone (guests only: an account is deleted on /hisob) → a confirm sheet (Bekor qilish / Boshidan boshlash)
// Settings live in the a11y store (src/lib/a11y) and prefs; the reminder preference on the server (src/lib/progress).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ListGroup, ListRow, OptionRow, ScreenHeader, Stepper, SwitchRow } from "@/components/ui/v4";
import { SegmentedControl } from "@/components/ui/Segmented";
import { BottomSheet } from "@/components/ui/Sheet";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { toast } from "@/components/ui/Toast";
import { getCharacter } from "@/config/characters";
import { useA11y, clampRate } from "@/lib/a11y/settings";
import { useMe } from "@/lib/client/me";
import { ax } from "@/i18n/uz-auth";
import { accountsOn } from "@/lib/client/auth";
import { readPref, writePref } from "@/lib/client/prefs";
import { GOALS, getProgress, goalOf, setDailyGoal, setReminder, type GoalId, type Reminder } from "@/lib/progress/client";
import { v4Tutor } from "@/components/screens/art";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";

const SCALES = [1, 1.25, 1.5] as const;
const RATES = [0.85, 1, 1.15];
const TIMES = ["07:00", "16:00", "19:00", "20:30"];

export default function SettingsPage() {
  const router = useRouter();
  const { user, account, load, setUser } = useMe();
  const [accountsLive, setAccountsLive] = useState(false); // false while no email provider is set (production)
  useEffect(() => {
    void accountsOn().then(setAccountsLive);
  }, []);
  const a = useA11y();
  const [sound, setSound] = useState(true);
  const [rem, setRem] = useState<Reminder>({ on: false, time: "19:00", permission: "unknown" });
  const [remOpen, setRemOpen] = useState(false);
  const [goal, setGoal] = useState<GoalId>("medium");
  const [goalOpen, setGoalOpen] = useState(false);
  const [restart, setRestart] = useState(false);
  useEffect(() => {
    void load();
    useA11y.getState().hydrate();
    setSound(readPref("sound", "1") === "1");
    void getProgress().then((s) => {
      if (!s) return;
      setRem(s.settings.reminder);
      setGoal(s.settings.goalId);
    });
  }, [load]);

  const scaleIx = Math.max(0, SCALES.indexOf(a.textScale));
  const saveRem = (r: Reminder) => {
    const before = rem;
    setRem(r);
    void setReminder({ on: r.on, time: r.time }).then((saved) => {
      if (saved) setRem(saved.reminder);
      else {
        setRem(before); // offline: nothing changed
        toast(t.common.error);
      }
    });
  };
  const saveGoal = (g: GoalId) => {
    const before = goal;
    setGoal(g);
    setGoalOpen(false);
    void setDailyGoal(g).then((saved) => {
      if (saved) setGoal(saved.goalId);
      else {
        setGoal(before); // offline: nothing changed
        toast(t.common.error);
      }
    });
  };
  const setGrade = async (g: number) => {
    if (!user || g === user.grade) return;
    const r = await fetch("/api/user", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ grade: g }) });
    if (r.ok) {
      setUser({ ...user, grade: g });
      toast(ui.gradeSaved(g), "success");
    } else toast(t.common.error);
  };
  const startOver = async () => {
    await fetch("/api/user", { method: "DELETE" });
    await load(true);
    router.replace("/");
  };
  const nextRate = () => {
    const i = RATES.findIndex((r) => Math.abs(r - a.speechRate) < 0.05);
    a.set({ speechRate: clampRate(RATES[(i + 1) % RATES.length]) });
  };

  return (
    <div className="min-h-dvh bg-ground-2 pb-8">
      <ScreenHeader title={sx.settings.title} back={() => (history.length > 1 ? router.back() : router.push("/profile"))} className="sticky top-0 z-20 bg-ground" />
      {/* rows as tall as the mockup's (min-height 60 + padding + edge = 76 px; .v4-row is unlayered → "!") */}
      {/* tablet / desktop: the groups flow into two columns over the whole width */}
      <div className="mx-auto max-w-[1240px] px-4 md:px-8 lg:columns-2 lg:gap-6 [&>section]:break-inside-avoid [&_.v4-row]:min-h-[68px]!">
        <ListGroup label={sx.settings.access}>
          <ListRow icon="eye" title={sx.settings.textSize} right={<Stepper label={sx.settings.textSize} value={`${Math.round(SCALES[scaleIx] * 100)}%`} canDecrease={scaleIx > 0} canIncrease={scaleIx < SCALES.length - 1} onDecrease={() => a.set({ textScale: SCALES[scaleIx - 1] })} onIncrease={() => a.set({ textScale: SCALES[scaleIx + 1] })} />} />
          <SwitchRow icon="eye" title={sx.settings.contrast} checked={a.highContrast} onChange={(v) => a.set({ highContrast: v })} />
          <SwitchRow icon="brain" title={sx.settings.calm} subtitle={sx.settings.calmSub} checked={a.calm} onChange={(v) => a.set({ calm: v })} />
          <ListRow icon="ear" title={sx.settings.more} subtitle={sx.settings.moreSub} href="/qulaylik?next=/settings" />
        </ListGroup>

        <ListGroup label={sx.settings.sound}>
          <SwitchRow
            icon="speaker"
            title={sx.settings.sfx}
            checked={sound}
            onChange={(v) => {
              setSound(v);
              writePref("sound", v ? "1" : "0");
            }}
          />
          <ListRow icon="ear" title={sx.settings.voice} subtitle={sx.settings.voiceSub(sx.settings.rate(a.speechRate))} onClick={nextRate} />
          <ListRow icon="bell" title={sx.settings.daily} subtitle={rem.on ? sx.settings.dailySub(rem.time) : sx.settings.dailyOff} onClick={() => setRemOpen(true)} />
        </ListGroup>


        <ListGroup label={sx.settings.parents}>
          <ListRow icon="shield" title={sx.settings.parentPanel} subtitle={sx.settings.parentSub} href="/parent" />
        </ListGroup>
        {user && (
          <>
            <ListGroup label={sx.settings.account}>
              {account ? (
                <ListRow icon="user" title={ax.account.settingsRow} subtitle={account.displayName} href="/hisob" />
              ) : accountsLive ? (
                <ListRow icon="user" title={ax.save.cta} subtitle={ax.account.settingsGuest} href="/profil-yarat?next=/settings" />
              ) : null}
              <div className="v4-row flex-col items-stretch! gap-2.5! py-3!">
                <span className="text-[15px] leading-snug font-black" aria-hidden>
                  {t.settings.grade}
                </span>
                <SegmentedControl label={t.settings.grade} options={[5, 6, 7, 8, 9].map((g) => ({ value: String(g), label: String(g) }))} value={String(user.grade)} onChange={(v) => void setGrade(Number(v))} />
              </div>
              <ListRow icon="target" title={sx.settings.goal} subtitle={`${sx.onb.goals[goal]} · ${sx.onb.goalMeta(goalOf(goal).minutes, goalOf(goal).xp)}`} onClick={() => setGoalOpen(true)} />
              <ListRow icon="hero" title={sx.settings.tutor} subtitle={getCharacter(v4Tutor(user.characterId)).name} href="/tutors" />
              <ListRow icon="target" title={ui.profile.recheck} href="/diagnostic" />
            </ListGroup>
            <ListGroup label={sx.settings.info}>
              <ListRow icon="shield" title={sx.settings.privacy} href="/maxfiylik" />
            </ListGroup>
            {/* destructive, so on its own at the very end, in the danger tone (amber, never red); it opens a confirm sheet */}
            {!account && (
            <ListGroup className="mt-6">
              <ListRow
                icon={<Icon name="x" size={22} strokeWidth={2.6} className="text-wrong-ink" />}
                title={<span className="text-wrong-ink">{sx.settings.restart}</span>}
                subtitle={sx.settings.restartSub}
                onClick={() => setRestart(true)}
              />
            </ListGroup>
            )}
          </>
        )}
      </div>

      <BottomSheet open={goalOpen} onClose={() => setGoalOpen(false)} title={sx.settings.goal}>
        <div role="group" aria-label={sx.settings.goal} className="flex flex-col gap-2.5">
          {GOALS.map((g) => (
            <OptionRow key={g.id} selected={g.id === goal} onClick={() => saveGoal(g.id)} label={<b className="text-[17px] font-black">{sx.onb.goals[g.id]}</b>} meta={sx.onb.goalMeta(g.minutes, g.xp)} className="min-h-[60px]!" />
          ))}
        </div>
      </BottomSheet>

      <BottomSheet open={remOpen} onClose={() => setRemOpen(false)} title={sx.settings.reminderTime}>
        <div role="radiogroup" aria-label={sx.settings.reminderTime} className="grid grid-cols-2 gap-3">
          {TIMES.map((tm) => (
            <button key={tm} type="button" role="radio" aria-checked={rem.on && rem.time === tm} onClick={() => saveRem({ ...rem, on: true, time: tm })} className="v4-option v4-press ui-ring justify-center text-[18px] font-black">
              {tm}
            </button>
          ))}
        </div>
        <GhostButton tone="text" block className="mt-3" onClick={() => saveRem({ ...rem, on: false })}>
          {sx.onb.remindNo}
        </GhostButton>
      </BottomSheet>

      <BottomSheet
        open={restart}
        onClose={() => setRestart(false)}
        title={sx.settings.restart}
        description={sx.settings.restartSub}
        footer={
          <>
            <MainButton tone="blue" onClick={() => setRestart(false)}>
              {t.report.cancel}
            </MainButton>
            <GhostButton tone="text" block className="text-wrong-ink!" onClick={() => void startOver()} data-testid="settings-restart-confirm">
              {sx.settings.restart}
            </GhostButton>
          </>
        }
      />
    </div>
  );
}

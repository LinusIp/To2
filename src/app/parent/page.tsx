"use client";
// Parent panel (design v4 ParentPin → ParentDash), on the server (src/lib/progress: PBKDF2 PIN, lockout, a 15-minute
// HttpOnly parent session). First the PIN status: already unlocked → the dashboard; no PIN yet → "Yangi PIN" (the first
// PIN entered sets it and opens the panel); else the 4-digit keypad with tries left / a lock time. Then "<Name>ning
// haftasi": minutes per day this week, progress by topic (mastery per unit) and the tutor's tip on the weakest skill.
// Offline / no profile → a friendly line. ?demo=1 (dev builds) shows the dashboard with sample data for screenshots.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExitButton } from "@/components/ui/ExitButton";
import { Icon, BackspaceIcon } from "@/components/ui/icons";
import { ProgressBar, type ProgressTone } from "@/components/ui/Progress";
import { RoundButton } from "@/components/ui/RoundButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { ScreenHeader } from "@/components/ui/v4";
import { v4Tutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { getParentSummary, getPinStatus, lockParent, setParentPin, unlockParent, type ParentSummary, type PinStatus } from "@/lib/progress/client";
import { sx } from "@/i18n/uz-screens";
import { Main } from "@/components/ui/Landmark";

const DEMO: ParentSummary = {
  nickname: "Aziz",
  grade: 7,
  week: { days: [], minutes: [9, 24, 6, 25, 14, 27, 0], totalMinutes: 105 },
  streak: { current: 5, best: 9 },
  goal: { id: "medium", minutes: 10, xp: 20 },
  skills: [
    { skillId: "frac-add-like", title: "Kasrlarni qo‘shish", section: "Kasrlar", subject: "matematika", p: 0.82, level: "progress", updatedAt: 0 },
    { skillId: "pct-of-number", title: "Sonning foizi", section: "Foizlar", subject: "matematika", p: 0.45, level: "weak", updatedAt: 0 },
    { skillId: "phys-speed", title: "Tezlik", section: "Harakat", subject: "fizika", p: 0.3, level: "weak", updatedAt: 0 },
  ],
  counts: { mastered: 3, inProgress: 4, weak: 2, lessonsFinished: 7, badges: 1 },
  weakest: { skillId: "pct-of-number", title: "Foizlar", p: 0.45 },
  recent: [],
};
const minutesLeft = (until: number | null | undefined) => Math.max(1, Math.ceil(((until ?? Date.now()) - Date.now()) / 60000));

export default function ParentPage() {
  const router = useRouter();
  const [status, setStatus] = useState<PinStatus | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "1" && process.env.NODE_ENV !== "production") {
      setDemo(true);
      setOpen(true);
      return;
    }
    void getPinStatus().then((s) => {
      setStatus(s);
      if (s?.unlocked) setOpen(true);
    });
  }, []);
  const back = () => (history.length > 1 ? router.back() : router.push("/settings"));
  const relock = useCallback(() => setOpen(false), []);
  if (open) return <Dashboard demo={demo} back={back} onLocked={relock} />;
  return <Pin status={status} onOk={() => setOpen(true)} close={back} />;
}

function Pin({ status, onOk, close }: { status: PinStatus | null | undefined; onOk: () => void; close: () => void }) {
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  useEffect(() => {
    if (status?.locked) setLockedUntil(status.lockedUntil);
  }, [status]);
  const fresh = status ? !status.hasPin : false;
  const locked = !!lockedUntil && lockedUntil > Date.now();

  const submit = async (full: string) => {
    setBusy(true);
    if (fresh) {
      const r = await setParentPin(full);
      if (r.ok) return onOk();
      setMsg(r.reason === "offline" ? sx.parent.offline : r.reason === "locked" ? sx.parent.pinLocked(minutesLeft(r.lockedUntil)) : sx.parent.pinWrong);
    } else {
      const r = await unlockParent(full);
      if (r.result === "ok") return onOk();
      if (r.result === "wrong") {
        setMsg(r.lockedUntil ? sx.parent.pinLocked(minutesLeft(r.lockedUntil)) : sx.parent.pinTries(r.triesLeft));
        setLockedUntil(r.lockedUntil);
      } else if (r.result === "locked") {
        setMsg(sx.parent.pinLocked(minutesLeft(r.lockedUntil)));
        setLockedUntil(r.lockedUntil);
      } else if (r.result === "no-pin") setMsg(sx.parent.pinNew);
      else setMsg(sx.parent.offline);
    }
    // keep the keypad still until the dots clear, so a fast tap never re-sends the same PIN
    setTimeout(() => {
      setPin("");
      setBusy(false);
    }, 350);
  };
  const press = (d: string) => {
    if (busy || locked) return;
    setMsg(null);
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) void submit(next);
  };
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
  const lead = status === null ? sx.parent.offline : fresh ? sx.parent.pinNew : sx.parent.pinText;
  return (
    <Main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="parent-pin">
      <header className="v4s-top">
        <ExitButton tone="plain" label={sx.parent.close} onClick={close} />
      </header>
      <div className="flex flex-col items-center px-6 pt-[52px] text-center">
        <span className="grid h-[60px] w-[60px] place-items-center rounded-[16px] bg-brand-soft text-brand" aria-hidden>
          <Icon name="shield" size={30} />
        </span>
        <h1 className="m-0 mt-4 text-[22px] font-black">{sx.parent.pinTitle}</h1>
        <p className="m-0 mt-1.5 min-h-5 text-[14px] font-bold text-mut">{status === undefined ? "" : lead}</p>
        <div className="mt-6 flex gap-4" role="img" aria-label={sx.parent.pinFilled(pin.length)}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-4 w-4 rounded-pill ${i < pin.length ? (msg ? "bg-wrong" : "bg-ink") : "bg-line"}`} />
          ))}
        </div>
        <p className="m-0 mt-3 min-h-6 text-[14px] font-extrabold text-wrong-ink" role="status">
          {msg ?? (locked ? sx.parent.pinLocked(minutesLeft(lockedUntil)) : "")}
        </p>
      </div>
      {/* the mockup's full-width keypad: 3 × ≈100 px keys, 68 px tall, 60 px off the bottom (≈70 px higher than before) */}
      <div className="mx-auto mt-auto grid w-full max-w-[340px] grid-cols-3 gap-3 px-2 pt-6 pb-[max(60px,calc(16px+env(safe-area-inset-bottom)))]">
        {keys.map((k) =>
          k === "" ? (
            <span key="gap" aria-hidden />
          ) : (
            <button
              key={k}
              type="button"
              disabled={busy || locked || status === undefined || status === null}
              onClick={() => (k === "back" ? setPin((p) => p.slice(0, -1)) : press(k))}
              aria-label={k === "back" ? sx.parent.erase : k}
              className="v4-press ui-ring grid h-[68px] w-full place-items-center rounded-[18px] border-2 border-edge bg-card text-[26px] font-black text-ink shadow-[0_4px_0_var(--color-edge)] disabled:opacity-55"
            >
              {k === "back" ? <BackspaceIcon size={24} /> : k}
            </button>
          ),
        )}
      </div>
    </Main>
  );
}

function Dashboard({ demo, back, onLocked }: { demo: boolean; back: () => void; onLocked: () => void }) {
  const { user, load } = useMe();
  const [sum, setSum] = useState<ParentSummary | null | undefined>(undefined);
  useEffect(() => {
    void load();
    if (demo) return setSum(DEMO);
    void getParentSummary().then((s) => {
      if (s) setSum(s);
      else onLocked(); // the parent session ended (or offline): back to the PIN screen
    });
  }, [load, demo, onLocked]);
  const tutor = getCharacter(v4Tutor(user?.characterId)).name;

  // progress by topic: mean mastery per unit (section) of the skills practised, most recent first, max 4
  const topics = useMemo(() => {
    if (!sum) return [];
    const by = new Map<string, number[]>();
    for (const k of sum.skills) by.set(k.section, [...(by.get(k.section) ?? []), k.p]);
    const tones: ProgressTone[] = ["success", "brand", "gold", "brand"];
    return [...by].slice(0, 4).map(([name, ps], i) => ({ name, pct: Math.round((ps.reduce((a, b) => a + b, 0) / ps.length) * 100), tone: tones[i] }));
  }, [sum]);

  if (sum === undefined)
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-[calc(80px+env(safe-area-inset-top))]" aria-busy="true">
        <Skeleton className="h-[170px] w-full rounded-md" />
        <Skeleton className="h-[160px] w-full rounded-md" />
      </div>
    );
  if (!sum) return null;
  const max = Math.max(10, ...sum.week.minutes);
  const close = async () => {
    await lockParent(); // locked on the server before leaving, so coming back asks for the PIN
    back();
  };

  return (
    <div className="min-h-dvh bg-ground-2" data-testid="parent-dash">
      <ScreenHeader title={sx.parent.weekOf(sum.nickname)} back={back} right={<RoundButton tone="plain" icon={<Icon name="lock" size={22} />} label={sx.parent.lock} onClick={() => void close()} />} className="sticky top-0 z-20 bg-ground" />
      <div className="flex flex-col gap-3.5 px-4 py-4">
        <section className="v4s-card px-4 pt-3.5 pb-3 shadow-none!">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-[15px] font-black">{sx.parent.daily}</h2>
            <span className="text-[12px] font-extrabold text-mut">{sx.parent.total(sum.week.totalMinutes)}</span>
          </div>
          <ol className="m-0 mt-3 flex h-[110px] list-none items-end gap-2.5 p-0">
            {sum.week.minutes.map((m, i) => (
              <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" aria-label={sx.parent.dayBar(sx.streak.week[i], m)}>
                <span className={`w-full rounded-[8px_8px_4px_4px] ${m >= max * 0.7 ? "bg-success" : "bg-success-bar-soft"}`} style={{ height: `${Math.max(4, (m / max) * 82)}px` }} aria-hidden />
                <span className="text-[12px] font-black text-ink-2" aria-hidden>
                  {sx.streak.week[i]}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="v4s-card px-4 pt-3.5 pb-4 shadow-none!">
          <h2 className="m-0 text-[15px] font-black">{sx.parent.byTopic}</h2>
          {topics.length === 0 && <p className="m-0 mt-2 text-[13px] font-bold text-mut">{sx.parent.empty}</p>}
          {topics.map((tp) => (
            <div key={tp.name} className="mt-3">
              <div className="flex justify-between text-[13px] font-black">
                <span>{tp.name}</span>
                <span className="text-mut">{tp.pct}%</span>
              </div>
              <ProgressBar value={tp.pct} tone={tp.tone} height={8} label={`${tp.name}: ${tp.pct}%`} className="mt-1" />
            </div>
          ))}
        </section>

        <section className="v4s-card flex gap-2.5 px-4 py-3.5 shadow-none!">
          <span className="mt-0.5 flex-none text-streak-ink" aria-hidden>
            <Icon name="brain" size={20} />
          </span>
          <div>
            <h2 className="m-0 text-[14px] font-black">{sx.parent.tip(tutor)}</h2>
            <p className="m-0 mt-0.5 text-[13px] leading-snug font-bold text-ink-2">{sum.week.totalMinutes === 0 && sum.skills.length === 0 ? sx.parent.empty : sum.weakest && sum.weakest.p < 0.6 ? sx.parent.tipWeak(sum.weakest.title) : sx.parent.tipGood}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

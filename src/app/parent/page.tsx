"use client";
// Parent panel (design v4 ParentPin → ParentDash). First a 4-digit PIN on a big keypad (the first PIN entered sets it —
// a device-local STUB in src/lib/client/progress.ts until there are parent accounts), then "<Name>ning haftasi":
// minutes per day this week (bars), progress by topic (bars per unit/subject) and the tutor's tip on the weakest topic.
// ?demo=1 (dev builds) opens the dashboard with sample minutes for the screenshots.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExitButton } from "@/components/ui/ExitButton";
import { Icon, BackspaceIcon } from "@/components/ui/icons";
import { ProgressBar, type ProgressTone } from "@/components/ui/Progress";
import { ScreenHeader } from "@/components/ui/v4";
import { v4Tutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { subjectSkills } from "@/config/subjects";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { checkParentPin, getWeekMinutes, hasParentPin } from "@/lib/client/progress";
import { sx } from "@/i18n/uz-screens";

export default function ParentPage() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") === "1" && process.env.NODE_ENV !== "production") {
      setDemo(true);
      setOpen(true);
    }
  }, []);
  const back = () => (history.length > 1 ? router.back() : router.push("/settings"));
  return open ? <Dashboard demo={demo} back={back} /> : <Pin onOk={() => setOpen(true)} close={back} />;
}

function Pin({ onOk, close }: { onOk: () => void; close: () => void }) {
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const [fresh, setFresh] = useState(false);
  useEffect(() => setFresh(!hasParentPin()), []);
  const press = (d: string) => {
    setWrong(false);
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      const r = checkParentPin(next);
      if (r === "wrong") {
        setWrong(true);
        setTimeout(() => setPin(""), 350);
      } else onOk();
    }
  };
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
  return (
    <main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="parent-pin">
      <header className="v4s-top">
        <ExitButton tone="plain" label={sx.parent.close} onClick={close} />
      </header>
      <div className="flex flex-col items-center px-6 pt-8 text-center">
        <span className="grid h-[60px] w-[60px] place-items-center rounded-[16px] bg-brand-soft text-brand" aria-hidden>
          <Icon name="shield" size={30} />
        </span>
        <h1 className="m-0 mt-4 text-[22px] font-black">{sx.parent.pinTitle}</h1>
        <p className="m-0 mt-1.5 text-[14px] font-bold text-mut">{fresh ? sx.parent.pinNew : sx.parent.pinText}</p>
        <div className="mt-6 flex gap-4" role="img" aria-label={sx.parent.pinFilled(pin.length)}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-4 w-4 rounded-pill ${i < pin.length ? (wrong ? "bg-wrong" : "bg-ink") : "bg-line"}`} />
          ))}
        </div>
        <p className="m-0 mt-3 min-h-6 text-[14px] font-extrabold text-wrong-ink" role="status">
          {wrong ? sx.parent.pinWrong : ""}
        </p>
      </div>
      <div className="mx-auto mt-auto grid w-full max-w-[300px] grid-cols-3 gap-3 px-2 pb-[max(32px,calc(16px+env(safe-area-inset-bottom)))]">
        {keys.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={k}
              type="button"
              onClick={() => (k === "back" ? setPin((p) => p.slice(0, -1)) : press(k))}
              aria-label={k === "back" ? sx.parent.erase : k}
              className="v4-press ui-ring grid h-[60px] place-items-center rounded-[16px] border-2 border-edge bg-card text-[24px] font-black text-ink shadow-[0_4px_0_var(--color-edge)]"
            >
              {k === "back" ? <BackspaceIcon size={24} /> : k}
            </button>
          ),
        )}
      </div>
    </main>
  );
}

function Dashboard({ demo, back }: { demo: boolean; back: () => void }) {
  const { user, mastery, load } = useMe();
  const [week, setWeek] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  useEffect(() => {
    void load();
    setWeek(demo ? [9, 24, 6, 25, 14, 27, 0] : getWeekMinutes());
  }, [load, demo]);
  const tutor = getCharacter(v4Tutor(user?.characterId)).name;
  const total = week.reduce((a, b) => a + b, 0);
  const max = Math.max(10, ...week);

  // progress by topic: the maths units the learner touched (else the first two), plus physics + English
  const topics = useMemo(() => {
    const pct = (ids: string[]) => (ids.length ? Math.round((ids.filter((id) => (mastery[id] ?? 0) >= MASTERED).length / ids.length) * 100) : 0);
    const avg = (ids: string[]) => (ids.length ? Math.round((ids.reduce((s, id) => s + (mastery[id] ?? 0), 0) / ids.length) * 100) : 0);
    const math = subjectSkills("matematika");
    const secs = [...new Set(math.map((s) => s.section))];
    const touched = secs.filter((sec) => math.some((s) => s.section === sec && (mastery[s.id] ?? 0) > 0));
    const rows: { name: string; pct: number; tone: ProgressTone }[] = (touched.length ? touched : secs.slice(0, 2)).slice(0, 3).map((sec, i) => {
      const ids = math.filter((s) => s.section === sec).map((s) => s.id);
      return { name: sec, pct: Math.max(pct(ids), avg(ids) > 30 ? Math.min(avg(ids), 99) : pct(ids)), tone: i === 0 ? "success" : "brand" };
    });
    const phys = subjectSkills("fizika").map((s) => s.id);
    if (phys.length) rows.push({ name: "Fizika", pct: pct(phys), tone: "gold" });
    return rows;
  }, [mastery]);
  const weakest = [...topics].sort((a, b) => a.pct - b.pct)[0];
  const name = user?.nickname ?? "";

  return (
    <div className="min-h-dvh bg-ground" data-testid="parent-dash">
      <ScreenHeader title={sx.parent.weekOf(name)} back={back} className="sticky top-0 z-20 bg-ground" />
      <div className="flex flex-col gap-3.5 px-4 py-4">
        <section className="v4s-card px-4 pt-3.5 pb-3 shadow-none!">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-[15px] font-black">{sx.parent.daily}</h2>
            <span className="text-[12px] font-extrabold text-mut">{sx.parent.total(total)}</span>
          </div>
          <ol className="m-0 mt-3 flex h-[110px] list-none items-end gap-2.5 p-0">
            {week.map((m, i) => (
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
            <p className="m-0 mt-0.5 text-[13px] leading-snug font-bold text-ink-2">{total === 0 && !demo ? sx.parent.empty : weakest && weakest.pct < 60 ? sx.parent.tipWeak(weakest.name) : sx.parent.tipGood}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

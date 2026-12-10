"use client";
// Onboarding. Step 1 (tutor) is v5: docs/design/buddy-v5/Buddy-02-Ustoz-tanlash.html (TutorPick below, CSS in
// ./welcome-v5.css). The other steps are still the v4 canvas page "onboard": OnbTutor → OnbGrade → [Bilmayman → OnbPlacement → OnbPlacementQ] → OnbGoal →
// OnbReminder → OnbProfile → OnbReady → /home. Each step is a URL (?s=grade…), so the phone's back button walks back
// through the steps. The guest is created (nickname = guest) when the grade is chosen, because the placement test needs
// a learner; the name and colour are saved at OnbProfile. Data the backend doesn't keep yet (goal, reminder, colour,
// "with a parent") is saved on the server through src/lib/progress/client.ts (offline: the step goes on, defaults stay).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { MainButton, GhostButton, PrimaryButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/v4";
import { StepFrame, TutorSays } from "./Frame";
import PlacementQuiz from "./PlacementQuiz";
import { useGreeting } from "./useGreeting";
import { AVATAR_BG, tutorArt, v4Tutor, type TripoTutor } from "./art";
import { brand, GUEST_NAME } from "@/config/brand";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { AVATAR_COLORS, GOALS, getProgress, goalOf, saveSettings, setDailyGoal, setReminder, type AvatarColor, type GoalId } from "@/lib/progress/client";
import { joinedAt } from "@/lib/client/device";
import type { PublicUser } from "@/lib/server/repo";
import { sx } from "@/i18n/uz-screens";
import { loadSettings } from "@/lib/a11y/settings";
import { Main } from "@/components/ui/Landmark";
import { Icon5 } from "@/components/ui/icons5";
import { V5Icon } from "./v5icons";
import { v5Stand } from "@/components/v5-tutor/art";
import { wx } from "@/i18n/uz-v5-welcome";
import "./welcome-v5.css";

const STEPS = ["tutor", "grade", "placement", "test", "goal", "reminder", "profile", "ready"] as const;
type Step = (typeof STEPS)[number];
/** progress per step (the mockup's bar: 25 · 40 · 55 · — · 70 · 85 · 95 %) */
const PCT: Record<Step, number> = { tutor: 25, grade: 40, placement: 55, test: 55, goal: 70, reminder: 85, profile: 95, ready: 100 };
const ORDER: TripoTutor[] = ["lola", "blokbek", "ziyo"];

async function saveUser(body: { nickname: string; grade: number; characterId: string }): Promise<PublicUser> {
  const r = await fetch("/api/user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { user: PublicUser }).user;
}

export default function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params?.get("s") ?? "tutor";
  const step: Step = (STEPS as readonly string[]).includes(raw) ? (raw as Step) : "tutor";
  const { user, roadmap, load, setUser } = useMe();
  const hello = useGreeting();

  // a new visitor starts on Blokbek (the v5 mockup Buddy-02-Ustoz-tanlash.html shows him picked)
  const [tutor, setTutor] = useState<TripoTutor>("blokbek");
  const [grade, setGrade] = useState(7);
  const [goal, setGoal] = useState<GoalId>("medium");
  const [name, setName] = useState("");
  const [color, setColor] = useState<AvatarColor>("brand");
  const [withParent, setParent] = useState(true);
  const [remTime, setRemTime] = useState("19:00");
  // what the learner already chose here: the saved settings arriving later never overwrite it
  const touched = useRef(new Set<"goal" | "color" | "parent">());
  const [tested, setTested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  // a returning guest: start from what we know
  useEffect(() => {
    void load().then(async (u) => {
      if (!u) return;
      setTutor(v4Tutor(u.characterId));
      setGrade(u.grade);
      if (u.nickname !== GUEST_NAME) setName(u.nickname);
      // saved settings (goal, reminder time, colour, with a parent); no profile / offline → the defaults above
      const s = await getProgress();
      if (!s) return;
      if (!touched.current.has("goal")) setGoal(s.settings.goalId);
      if (!touched.current.has("color")) setColor(s.settings.avatarColor);
      if (!touched.current.has("parent")) setParent(s.settings.withParent);
      setRemTime(s.settings.reminder.time);
    });
  }, [load]);

  const go = (s: Step) => router.push(`/onboarding?s=${s}`);
  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));
  const ch = getCharacter(tutor);
  const face = tutorArt(tutor, "idle_face");
  const min = goalOf(goal).minutes;

  const ensureGuest = async (next: Step) => {
    setBusy(true);
    setErr(false);
    try {
      const u = await saveUser({ nickname: user && user.nickname !== GUEST_NAME ? user.nickname : GUEST_NAME, grade, characterId: tutor });
      setUser(u);
      go(next);
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };

  const finishProfile = async () => {
    setBusy(true);
    setErr(false);
    try {
      joinedAt();
      const u = await saveUser({ nickname: name.trim() || GUEST_NAME, grade, characterId: tutor });
      await saveSettings({ avatarColor: color, withParent }); // null offline: the profile still goes on
      setUser(u);
      await load(true);
      void import("@/components/characters/glbTutor").then((m) => m.preloadGlb(tutor)).catch(() => {});
      go("ready");
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };

  const errLine = err && (
    <p role="alert" className="m-0 rounded-tile bg-wrong-soft px-3.5 py-2.5 text-small font-extrabold text-wrong-ink">
      {sx.onb.error}
    </p>
  );
  const next = (onClick: () => void | Promise<void>, label: string = sx.onb.next, disabled = false) => (
    <>
      {errLine}
      <MainButton onClick={onClick} disabled={busy || disabled} data-testid="onb-next">
        {label}
      </MainButton>
    </>
  );

  if (step === "test")
    return (
      <PlacementQuiz
        onExit={() => go("goal")}
        onDone={() => {
          setTested(true);
          void load(true);
          go("goal");
        }}
      />
    );

  if (step === "tutor") return <TutorPick tutor={tutor} setTutor={setTutor} hello={hello} back={back} next={() => go("grade")} />;

  if (step === "grade")
    return (
      <StepFrame value={PCT.grade} label={sx.onb.progress(2, 6)} back={back} footer={next(() => void ensureGuest("goal"))} testId="onb-grade">
        <TutorSays face={face} name={ch.name} heading>
          {sx.onb.gradeAsk}
        </TutorSays>
        <div role="radiogroup" aria-label={sx.onb.gradeAsk} className="mt-10 flex flex-col gap-2.5">
          {[5, 6, 7, 8, 9].map((g) => (
            <OptionRow key={g} selected={g === grade} onClick={() => setGrade(g)} label={<b className="text-[18px] font-black">{sx.onb.grade(g)}</b>} meta={sx.onb.age(g)} />
          ))}
        </div>
        <GhostButton tone="text" block className="mt-4 h-auto! px-1! py-2! text-[14px]! leading-snug! tracking-[0.03em]! whitespace-normal [&>span]:text-center" disabled={busy} onClick={() => void ensureGuest("placement")} data-testid="onb-dont-know">
          {sx.onb.dontKnow}
        </GhostButton>
      </StepFrame>
    );

  if (step === "placement")
    return (
      <StepFrame value={PCT.placement} label={sx.onb.progress(3, 6)} back={back} footer={next(() => go("test"))} testId="onb-placement">
        <TutorSays face={face} name={ch.name} heading>
          {sx.onb.placementAsk}
        </TutorSays>
        <ul className="v4s-card m-0 mt-10 list-none px-4 py-2 shadow-none!">
          {sx.onb.placementFacts.map((f, i) => (
            <li key={f} className="v4s-fact">
              <span className="v4s-fact-icon" aria-hidden>
                <Icon name={(["clock", "target", "map"] as const)[i]} size={18} />
              </span>
              {f}
            </li>
          ))}
        </ul>
      </StepFrame>
    );

  if (step === "goal")
    return (
      <StepFrame
        value={PCT.goal}
        label={sx.onb.progress(4, 6)}
        back={back}
        footer={next(async () => {
          // saved before the next step reads the settings back (offline: null, the step still goes on)
          setBusy(true);
          await setDailyGoal(goal);
          setBusy(false);
          go("reminder");
        })}
        testId="onb-goal"
      >
        <TutorSays face={face} name={ch.name} heading>
          {sx.onb.goalAsk}
        </TutorSays>
        <div role="radiogroup" aria-label={sx.onb.goalAsk} className="mt-10 flex flex-col gap-2.5">
          {GOALS.map((g) => (
            <OptionRow key={g.id} selected={g.id === goal} onClick={() => {
                touched.current.add("goal");
                setGoal(g.id);
              }} label={<b className="text-[17px] font-black">{sx.onb.goals[g.id]}</b>} meta={sx.onb.goalMeta(g.minutes, g.xp)} className="min-h-[60px]!" />
          ))}
        </div>
        <p className="m-0 mt-4 flex items-start gap-2.5 rounded-tile bg-ground-2 px-3.5 py-3 text-[13px] font-bold text-ink-2">
          <Icon name="bell" size={16} className="mt-0.5 flex-none text-brand" />
          {sx.onb.goalNote}
        </p>
      </StepFrame>
    );

  if (step === "reminder") {
    const time = remTime;
    const answer = (on: boolean) => {
      // the wish (+ "later" when declined); the OS permission + scheduling are To2-native's
      void setReminder({ on, time, permission: on ? "unknown" : "later" });
      go("profile");
    };
    return (
      <StepFrame
        value={PCT.reminder}
        label={sx.onb.progress(5, 6)}
        back={back}
        footer={
          <>
            <MainButton onClick={() => answer(true)} data-testid="onb-next">
              {sx.onb.remindYes}
            </MainButton>
            <GhostButton tone="text" block onClick={() => answer(false)}>
              {sx.onb.remindNo}
            </GhostButton>
          </>
        }
        testId="onb-reminder"
      >
        <div className="flex flex-col items-center pt-6 text-center">
          <div className="relative grid h-[170px] w-[170px] place-items-center rounded-pill bg-streak-soft text-streak" aria-hidden>
            <Icon name="bell" size={72} strokeWidth={2.6} />
            <img src={face} alt="" width={72} height={72} className="v4-avatar absolute -right-1 bottom-0 border-4 border-card" style={{ width: 78, height: 78 }} />
          </div>
          <h1 className="m-0 mt-6 text-[24px] leading-tight font-black">{sx.onb.reminderTitle(time)}</h1>
          <p className="m-0 mt-2.5 text-[15px] leading-normal font-bold text-mut">{sx.onb.reminderText}</p>
          <div className="v4s-card mt-6 flex w-full items-center gap-3 px-3.5 py-3 text-left" aria-hidden>
            <img src={face} alt="" width={40} height={40} className="v4-avatar" style={{ width: 40, height: 40, borderRadius: 10 }} />
            <span className="min-w-0">
              <b className="block text-[14px] font-black">{sx.onb.reminderPreview(brand.name, time)}</b>
              <span className="block text-[13px] font-bold text-ink-2">{sx.onb.reminderBody(ch.name, min)}</span>
            </span>
          </div>
        </div>
      </StepFrame>
    );
  }

  if (step === "profile")
    return (
      <StepFrame value={PCT.profile} label={sx.onb.progress(6, 6)} back={back} footer={next(() => void finishProfile(), sx.onb.ready)} testId="onb-profile">
        <TutorSays face={face} name={ch.name} heading>
          {sx.onb.profileAsk}
        </TutorSays>
        <label className="mt-11 block">
          <span className="mb-2 block text-[14px] font-black text-ink-2">{sx.onb.name}</span>
          <input className="v4s-input" value={name} maxLength={24} autoComplete="off" placeholder={sx.onb.namePlaceholder} onChange={(e) => setName(e.target.value.slice(0, 24))} data-testid="onb-name" />
        </label>
        <div className="mt-5">
          <div id="onb-color" className="mb-2 text-[14px] font-black text-ink-2">
            {sx.onb.color}
          </div>
          <div role="radiogroup" aria-labelledby="onb-color" className="flex flex-wrap gap-3">
            {AVATAR_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={sx.onb.colorName[c]} className="v4s-swatch ui-ring" style={{ background: AVATAR_BG[c] }} onClick={() => {
                  touched.current.add("color");
                  setColor(c);
                }}>
                {(name.trim()[0] ?? "A").toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-tile bg-ground-2 px-3.5 py-3">
          <input type="checkbox" checked={withParent} onChange={(e) => {
              touched.current.add("parent");
              setParent(e.target.checked);
            }} className="mt-0.5 h-6 w-6 flex-none accent-[var(--color-success)]" />
          <span className="text-[13px] leading-snug font-bold text-ink-2">{sx.onb.withParent}</span>
        </label>
        <Link href="/maxfiylik" className="ui-ring mt-3 inline-flex min-h-tap items-center text-[13px] font-extrabold text-brand underline">
          {sx.onb.privacy}
        </Link>
      </StepFrame>
    );

  return <Ready tutor={tutor} name={name.trim() || user?.nickname || GUEST_NAME} tested={tested} roadmap={roadmap} onStart={(href) => router.replace(href)} />;
}

function Ready({ tutor, name, tested, roadmap, onStart }: { tutor: TripoTutor; name: string; tested: boolean; roadmap: ReturnType<typeof useMe.getState>["roadmap"]; onStart: (href: string) => void }) {
  const ch = getCharacter(tutor);
  // three rows of the personal path: a strong section, where we start, what comes later
  const rows = useMemo(() => {
    const nodes = roadmap?.nodes ?? [];
    const cur = nodes.find((n) => n.id === roadmap?.currentId) ?? nodes.find((n) => n.status === "current");
    const strong = nodes.find((n) => n.status === "mastered" && n.section !== cur?.section);
    // the next units: along the personal path first, then the curriculum order (never a unit already shown)
    const seen = new Set([cur?.section, strong?.section]);
    const order = [...(roadmap?.path ?? []).map((id) => nodes.find((n) => n.id === id)?.section), ...nodes.map((n) => n.section)];
    const later: string[] = [];
    for (const sec of order) if (sec && !seen.has(sec) && !later.includes(sec)) later.push(sec);
    const rows = [
      strong && { icon: "check" as const, tone: "var(--color-success)", title: strong.section, sub: sx.onb.strong },
      cur && { icon: "star" as const, tone: "var(--color-brand)", title: cur.section, sub: sx.onb.startHere },
      ...later.slice(0, 2).map((sec, i) => ({ icon: "lock" as const, tone: "var(--color-faint)", title: sec, sub: sx.onb.later(i + 2) })),
    ].filter(Boolean) as { icon: "check" | "star" | "lock"; tone: string; title: string; sub: string }[];
    return rows.slice(0, 3);
  }, [roadmap]);
  const lesson = roadmap?.currentId ? `/lesson/${roadmap.currentId}` : "/home";
  // "Sizga qanday qulay?" (docs/INCLUSIVE.md) is still offered once, between onboarding and the first lesson
  const start = loadSettings().asked ? lesson : `/qulaylik?next=${encodeURIComponent(lesson)}`;
  return (
    <Main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="onb-ready">
      <div className="v4s-body flex flex-col items-center pt-[calc(28px+env(safe-area-inset-top))] text-center">
        <img src={tutorArt(tutor, "cheer_half")} alt={ch.name} width={260} height={250} className="v4s-hero-img v4s-float h-[250px] w-auto" />
        <h1 className="m-0 mt-3 text-[28px] leading-tight font-black">{sx.onb.readyTitle(name)}</h1>
        <p className="m-0 mt-2 text-[14px] font-bold text-mut">{tested ? sx.onb.readyText(ch.name) : sx.onb.readyTextNoTest(ch.name)}</p>
        {rows.length > 0 && (
          <ul className="v4s-card m-0 mt-6 flex w-full list-none flex-col gap-1 px-4 py-3 text-left">
            {rows.map((r) => (
              <li key={r.sub} className="flex items-center gap-3 py-1.5">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-pill text-white" style={{ background: r.tone }} aria-hidden>
                  <Icon name={r.icon} size={18} strokeWidth={3} />
                </span>
                <span>
                  <b className="block text-[16px] font-black">{r.title}</b>
                  <span className="block text-[13px] font-extrabold text-mut">{r.sub}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className="v4s-foot plain">
        <MainButton onClick={() => onStart(start)} data-testid="onb-start">
          {sx.onb.firstLesson}
        </MainButton>
      </footer>
    </Main>
  );
}

/** v5 card colour per tutor (fixed, as in the mockup: Lola sand, Blokbek cyan, Ziyo mint) */
const PICK_TONE: Record<TripoTutor, "sand" | "cyan" | "mint"> = { lola: "sand", blokbek: "cyan", ziyo: "mint" };

/**
 * Step 1 — "Salom! Kim bilan o‘rganishni xohlaysan?" (Buddy-02-Ustoz-tanlash.html): back circle + 6-step bar, the three
 * tutor cards (the whole card is a radio; the selected one gets a 3 px ink ring + a black tick; the speaker plays the
 * tutor's hello), the note, and the ONE black pill "Davom etish". Arrow keys move the choice (radio group pattern).
 */
function TutorPick({ tutor, setTutor, hello, back, next }: { tutor: TripoTutor; setTutor: (t: TripoTutor) => void; hello: (t: TripoTutor) => void; back: () => void; next: () => void }) {
  const p = wx.pick;
  // data-ready once hydrated (the cards are server-rendered; e2e waits for this before tapping)
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const key = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + ORDER.length) % ORDER.length;
    setTutor(ORDER[j]);
    radios.current[j]?.focus();
  };
  return (
    <Main className="w5p" data-testid="onb-tutor" aria-label={p.label} data-ready={ready ? "1" : undefined}>
      <div className="w5p-col">
        <div className="w5p-head">
          <button type="button" className="w5p-back ui-ring" aria-label={p.back} title={p.back} onClick={back}>
            <V5Icon name="arrowLeft" size={20} />
          </button>
          <div className="w5p-bar" role="progressbar" aria-label={p.progress(1, 6)} aria-valuemin={0} aria-valuemax={6} aria-valuenow={1}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <i key={i} className={i === 0 ? "on" : undefined} />
            ))}
          </div>
        </div>
        <h1 className="w5p-q">{p.ask}</h1>
        <div className="w5p-list" role="radiogroup" aria-label={p.group}>
          {ORDER.map((id, i) => {
            const c = getCharacter(id);
            const on = id === tutor;
            const nameId = `pick-${id}`;
            return (
              <div key={id} className="w5p-card" data-tone={PICK_TONE[id]} data-on={on ? "" : undefined} data-testid={`pick-${id}`}>
                <button
                  ref={(el) => {
                    radios.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  aria-labelledby={nameId}
                  className="w5p-radio ui-ring"
                  onClick={() => setTutor(id)}
                  onKeyDown={(e) => key(e, i)}
                />
                {/* the full-body render cropped to head + shoulders (3.8× the well's pixels; the owner's renders more);
                    the chosen one breathes and sways, and hops when picked (CSS, reduced motion = still) */}
                <span className="w5p-face" aria-hidden>
                  <img className="w5p-fig" src={v5Stand(id)} height={572} alt="" draggable={false} />
                </span>
                <span className="w5p-tx" id={nameId}>
                  <b translate="no">{c.name}</b>
                  <em>{p.tutors[id].mood}</em>
                  <span>{p.tutors[id].how}</span>
                </span>
                <button type="button" className="w5p-voice ui-ring" aria-label={p.hear(c.name)} title={p.hear(c.name)} onClick={() => hello(id)}>
                  <V5Icon name="speaker" size={20} />
                </button>
                {on && (
                  <span className="w5p-tick" aria-hidden>
                    <Icon5 name="check" size={14} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <p className="w5p-note">
          <V5Icon name="info" size={16} />
          {p.note}
        </p>
        <div className="w5p-foot">
          <PrimaryButton onClick={next} data-testid="onb-next">
            {p.next}
          </PrimaryButton>
        </div>
      </div>
    </Main>
  );
}

"use client";
// Onboarding, shortened (owner decisions 10–11 Dec 2026, docs/plan/registration/google-only-report.md):
//   Welcome «Boshlash» → subject (SubjectPick, one tap: 14 Dec 2026, testers) → tutor (?s=tutor, v5 docs/design/buddy-v5/Buddy-02-Ustoz-tanlash.html: TutorPick below, CSS in
//   ./welcome-v5.css) → Google sign-in (?s=signin, optional: «Google bilan davom etish» or «Keyinroq») → the first lesson.
// = 4 taps from Welcome to the lesson, the first lesson of the chosen subject. No grade, placement, goal, reminder, name/colour or "yo‘ling tayyor" screens any more:
// grade 5 (DEFAULT_GRADE; Settings changes it), goal "medium", reminder off at 19:00, colour "brand", "with a parent" on — the progress
// profile's own defaults (drizzle/0002_progress_v4.sql), so nothing extra is saved. Nickname: the guest name, or the Google
// name once signed in.
// The sign-in step only shows where Google works: on the web, on buddyapp.uz (or the dev mock). In the Android app and
// wherever Google is "off" the flow is subject → tutor → lesson; the same inside Instagram's (or another app's) browser, where
// Google refuses to sign in (owner, 15 Dec 2026: an ad visitor starts learning first; /kirish has the way out). The accessibility screen (/qulaylik) comes before the first lesson
// only when an inclusive / hands-free mode is already on; otherwise it stays in Profil → Sozlamalar.
// Old ?s= steps (grade, goal, …) fall back to the subject step.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PrimaryButton } from "@/components/ui/Button";
import { useGreeting } from "./useGreeting";
import { v4Tutor, type TripoTutor } from "./art";
import { GUEST_NAME } from "@/config/brand";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { googleModeNow, type GoogleMode } from "@/lib/client/auth";
import { inAppBrowserNow } from "@/lib/client/inAppBrowser";
import { joinedAt } from "@/lib/client/device";
import { DEFAULT_GRADE, firstLessonHref } from "@/lib/client/onboarding";
import { currentLessonId, readSubject, START_SUBJECTS, writeSubject, type StartSubject } from "@/lib/client/subject";
import type { PublicUser } from "@/lib/server/repo";
import { sx } from "@/i18n/uz-screens";
import { loadSettings } from "@/lib/a11y/settings";
import { Main } from "@/components/ui/Landmark";
import { Icon5 } from "@/components/ui/icons5";
import { V5Icon } from "./v5icons";
import { v5Stand } from "@/components/v5-tutor/art";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import { wx } from "@/i18n/uz-v5-welcome";
import "./welcome-v5.css";

const STEPS = ["subject", "tutor", "signin"] as const;
type Step = (typeof STEPS)[number];
const ORDER: TripoTutor[] = ["lola", "blokbek", "ziyo"];

async function saveUser(body: { nickname: string; grade: number; characterId: string }): Promise<PublicUser> {
  const r = await fetch("/api/user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { user: PublicUser }).user;
}

/** Google for the sign-in step: "off" = no such step */
const signInMode = async (): Promise<GoogleMode> => (inAppBrowserNow() ? "off" : googleModeNow());

export default function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params?.get("s") ?? "subject";
  const step: Step = (STEPS as readonly string[]).includes(raw) ? (raw as Step) : "subject";
  const { user, account, loaded, load, setUser } = useMe();
  const hello = useGreeting();

  // a new visitor starts on Blokbek (the v5 mockup Buddy-02-Ustoz-tanlash.html shows him picked)
  const [tutor, setTutor] = useState<TripoTutor>("blokbek");
  const picked = useRef(false);
  const [google, setGoogle] = useState<GoogleMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  // a returning guest: start from their tutor (unless they already tapped another)
  useEffect(() => {
    void load().then((u) => {
      if (u && !picked.current) setTutor(v4Tutor(u.characterId));
    });
    void signInMode().then(setGoogle);
  }, [load]);

  const choose = (t: TripoTutor) => {
    picked.current = true;
    setTutor(t);
  };
  const back = () => (window.history.length > 1 ? router.back() : router.push("/"));
  const lessonHref = () => {
    const me = useMe.getState();
    return firstLessonHref(currentLessonId(readSubject(), { roadmap: me.roadmap, mastery: me.mastery, grade: me.user?.grade ?? DEFAULT_GRADE }), loadSettings());
  };
  const signInShown = google !== null && google !== "off" && !account;
  const steps = google === null ? null : signInShown ? 3 : 2;

  // the 3D tutor (and three.js) load while the learner is still choosing, so the lesson opens faster. English has its own teacher.
  useEffect(() => {
    if (step !== "tutor" || readSubject() === "ingliz") return;
    const t = setTimeout(() => void import("@/components/characters/glbTutor").then((m) => m.preloadGlb(tutor)).catch(() => {}), 1200);
    return () => clearTimeout(t);
  }, [step, tutor]);

  // «Davom etish» on the tutor step: the guest is created (or updated) with the tutor + default grade, then sign-in or the lesson
  const finishTutor = async () => {
    if (busy) return;
    setBusy(true);
    setErr(false);
    try {
      const u = await saveUser({ nickname: user && user.nickname !== GUEST_NAME ? user.nickname : GUEST_NAME, grade: user?.grade ?? DEFAULT_GRADE, characterId: tutor });
      joinedAt();
      setUser(u);
      await load(true);
      const mode = google ?? (await signInMode());
      if (mode !== "off" && !useMe.getState().account) router.push("/onboarding?s=signin");
      else router.replace(lessonHref());
    } catch {
      setErr(true);
    } finally {
      setBusy(false); // the phone's back button from the sign-in step returns to this same screen
    }
  };

  // the sign-in step without a learner (a reload after "Boshidan boshlash", a deep link) or where Google is off → back on track
  useEffect(() => {
    if (step !== "signin" || !loaded || google === null) return;
    if (!user) router.replace("/onboarding");
    else if (google === "off" || account) router.replace(lessonHref());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, loaded, user, account, google]);

  if (step === "signin") {
    if (!loaded || !user || google === null || google === "off" || account) return <Main className="w5p" aria-busy="true" />;
    const next = lessonHref();
    return <GoogleSignIn tutor={v4Tutor(user.characterId)} intent="signup" next={next} back={back} progress={{ i: 3, n: 3 }} onLater={() => router.replace(next)} testId="onb-signin" />;
  }

  if (step === "subject")
    return (
      <SubjectPick
        back={back}
        steps={steps}
        choose={(s) => {
          writeSubject(s);
          router.push("/onboarding?s=tutor");
        }}
      />
    );

  return <TutorPick tutor={tutor} setTutor={choose} hello={hello} back={back} next={() => void finishTutor()} steps={steps} busy={busy} error={err ? sx.onb.error : null} />;
}

/** step 1's cards: the subject's island (as on Welcome and Dunyo) on its own colour */
const SUBJECT_ART: Record<StartSubject, { src: string; tone: "sand" | "cyan" | "mint" }> = {
  ingliz: { src: "/v5/islands/ingliz-tili.webp", tone: "mint" },
  matematika: { src: "/v5/islands/matematika.webp", tone: "cyan" },
  fizika: { src: "/v5/islands/fizika.webp", tone: "sand" },
};

/** the back circle + the step bar (none while the number of steps isn't known yet) */
function StepHead({ back, step, steps }: { back: () => void; step: number; steps: number | null }) {
  const p = wx.pick;
  return (
    <div className="w5p-head">
      <button type="button" className="w5p-back ui-ring" aria-label={p.back} title={p.back} onClick={back}>
        <V5Icon name="arrowLeft" size={20} />
      </button>
      {steps !== null && (
        <div className="w5p-bar" role="progressbar" aria-label={p.progress(step, steps)} aria-valuemin={0} aria-valuemax={steps} aria-valuenow={step}>
          {Array.from({ length: steps }, (_, i) => (
            <i key={i} className={i < step ? "on" : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Step 1 — "Nimadan boshlaymiz?": three big subject cards; a tap saves the subject and moves on. */
function SubjectPick({ choose, back, steps }: { choose: (s: StartSubject) => void; back: () => void; steps: number | null }) {
  const p = wx.subject;
  const [ready, setReady] = useState(false); // hydrated (e2e waits for it)
  useEffect(() => setReady(true), []);
  return (
    <Main className="w5p" data-testid="onb-subject" aria-label={p.label} data-ready={ready ? "1" : undefined}>
      <div className="w5p-col">
        <StepHead back={back} step={1} steps={steps} />
        <h1 className="w5p-q">{p.ask}</h1>
        <div className="w5p-list" role="group" aria-label={p.group}>
          {START_SUBJECTS.map((id) => (
            <button key={id} type="button" className="w5p-card w5s-card ui-ring" data-tone={SUBJECT_ART[id].tone} data-testid={`subject-${id}`} onClick={() => choose(id)}>
              <img className="w5s-isl" src={SUBJECT_ART[id].src} width={92} height={92} alt="" draggable={false} />
              <span className="w5p-tx">
                <b>{p[id].name}</b>
                <span>{p[id].how}</span>
              </span>
              <span className="w5s-go" aria-hidden>
                <Icon5 name="arrowRight" size={20} />
              </span>
            </button>
          ))}
        </div>
        <p className="w5p-note">
          <V5Icon name="info" size={16} />
          {p.note}
        </p>
      </div>
    </Main>
  );
}

/** v5 card colour per tutor (fixed, as in the mockup: Lola sand, Blokbek cyan, Ziyo mint) */
const PICK_TONE: Record<TripoTutor, "sand" | "cyan" | "mint"> = { lola: "sand", blokbek: "cyan", ziyo: "mint" };

/**
 * Step 2 — "Salom! Kim bilan o‘rganishni xohlaysan?" (Buddy-02-Ustoz-tanlash.html): back circle + step bar, the three
 * tutor cards (the whole card is a radio; the selected one gets a 3 px ink ring + a black tick; the speaker plays the
 * tutor's hello), the note, and the ONE black pill "Davom etish". Arrow keys move the choice (radio group pattern).
 */
function TutorPick({ tutor, setTutor, hello, back, next, steps, busy, error }: { tutor: TripoTutor; setTutor: (t: TripoTutor) => void; hello: (t: TripoTutor) => void; back: () => void; next: () => void; steps: number | null; busy: boolean; error: string | null }) {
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
        <StepHead back={back} step={2} steps={steps} />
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
          {error && (
            <p role="alert" className="w5p-err">
              {error}
            </p>
          )}
          <PrimaryButton onClick={next} disabled={busy} aria-busy={busy || undefined} data-testid="onb-next">
            {p.next}
          </PrimaryButton>
        </div>
      </div>
    </Main>
  );
}

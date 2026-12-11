"use client";
// "Profil yaratish" (/profil-yarat), Duolingo-style: age → name → "Google bilan davom etish" or email + password →
// (under 16) a parent's email → "Ota-onangga xat yubordik" / "Profil tayyor!". The guest on this device becomes the account,
// so nothing is lost. One main button per step; each step is a ?s= URL so the back button works.
// In the Android app there is no Google button (Google blocks its sign-in inside WebViews): email + password only.
// Google-only accounts (email "off", src/config/auth.ts): the steps are replaced by the one v5 Google screen
// (GoogleSignIn: «Google bilan davom etish» / «Keyinroq»); where Google is off too (the Android app, workers.dev, no
// client id) a short "tez orada" screen. The age / name / email / parent steps below come back with email.
// The parent's email failed to send (?mail=failed) → "Xat yuborilmadi" with «Qayta yuborish», never "we sent it".
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { StepFrame, StateScreen, TutorSays } from "@/components/screens/Frame";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { GhostButton, MainButton } from "@/components/ui/Button";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { authCall, authConfig, isNativeApp, startGoogle, type EmailMode, type GoogleMode } from "@/lib/client/auth";
import { ErrorLine, GoogleButton, OrLine, PasswordField, TextField } from "./Fields";
import GoogleSignIn from "./GoogleSignIn";
import { Main } from "@/components/ui/Landmark";
import { safeNext } from "@/lib/auth/next";
import { ax } from "@/i18n/uz-auth";

const AGES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const CONSENT_AGE = 16;
type Step = "age" | "name" | "how" | "parent" | "sent" | "done";
const ORDER: Step[] = ["age", "name", "how", "parent"];

/** ?e= codes from the server / the Google callback → Uzbek */
export function authError(code: string | null | undefined, fallback?: string): string | null {
  if (!code) return null;
  const e = ax.errors;
  const map: Record<string, string> = {
    google: e.googleFailed,
    "google-cancel": e.googleFailed,
    "google-email": e.googleEmailTaken,
    "google-none": e.googleNoAccount,
    "google-taken": e.googleTaken,
    "google-off": e.googleOff,
    "email-taken": e.emailTaken,
    "already-account": e.already,
    "parent-email-same": e.parentSame,
    "parent-email-needed": e.parentNeeded,
    "parent-email": e.parentEmail,
    "email-off": e.emailOff,
    "email-failed": e.emailFailed,
  };
  return map[code] ?? fallback ?? e.generic;
}

export default function CreateProfile() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, account, load } = useMe();
  const step = (sp.get("s") as Step | null) ?? "age";
  const next = safeNext(sp.get("next"));
  const [age, setAge] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [method, setMethod] = useState<"google" | "email">("email");
  const [error, setError] = useState<string | null>(authError(sp.get("e")));
  const [busy, setBusy] = useState(false);
  const [masked, setMasked] = useState<string | null>(null);
  const [google, setGoogle] = useState<GoogleMode>("off");
  const [inApp, setInApp] = useState(false);
  const [mailMode, setMailMode] = useState<EmailMode | null>(null);
  const mailFailed = sp.get("mail") === "failed";

  useEffect(() => {
    void load(true);
    const native = isNativeApp();
    setInApp(native);
    void authConfig().then((c) => {
      setGoogle(native ? "off" : c.google);
      setMailMode(c.email);
    });
  }, [load]);
  useEffect(() => {
    if (user && !name && user.nickname && user.nickname !== "Mehmon") setName(user.nickname);
  }, [user, name]);
  // a step that needs earlier answers (a reload, a deep link) goes back to the start
  useEffect(() => {
    if ((step === "name" && age == null) || ((step === "how" || step === "parent") && (age == null || !name.trim()))) go("age");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const tutor = v4Tutor(user?.characterId);
  const face = tutorArt(tutor, "idle_face");
  const ch = getCharacter(tutor);
  const under16 = age != null && age < CONSENT_AGE;
  const total = under16 ? 4 : 3;
  const idx = ORDER.indexOf(step) + 1;
  const pct = Math.round((100 * Math.max(1, idx)) / (total + 1));

  function go(s: Step, replace = false, failed = false) {
    const q = new URLSearchParams(sp.toString());
    q.set("s", s);
    q.delete("e");
    if (failed) q.set("mail", "failed");
    else q.delete("mail");
    setError(null);
    (replace ? router.replace : router.push)(`/profil-yarat?${q.toString()}`);
  }
  const back = () => (history.length > 1 ? router.back() : router.push(next));

  async function submit(how: "google" | "email") {
    if (busy) return;
    setError(null);
    setBusy(true);
    const profile = { age: age!, displayName: name.trim(), parentEmail: under16 ? parentEmail.trim() : null };
    if (how === "google") {
      const r = await startGoogle({ intent: "signup", ...profile });
      if (!r.ok) {
        setError(r.error || ax.errors.generic);
        setBusy(false);
      }
      return; // the browser is on its way to Google
    }
    const r = await authCall<{ consent: string; parentEmail: string | null; emailSent?: boolean }>("/api/auth/signup", { ...profile, email: email.trim(), password });
    setBusy(false);
    if (!r.ok) {
      setError(r.error || ax.errors.generic);
      // a problem with the parent email is fixed on the parent step, everything else on the login step
      if (r.code?.startsWith("parent") && step !== "parent") go("parent");
      if (r.code && !r.code.startsWith("parent") && step === "parent") router.back();
      return;
    }
    setMasked(r.parentEmail);
    await load(true);
    const pending = r.consent === "pending";
    go(pending ? "sent" : "done", true, pending && r.emailSent === false);
  }

  /** «Qayta yuborish» after a failed parent email (the account exists; same link endpoint as on /hisob) */
  async function retrySend() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await authCall<{ parentEmail: string }>("/api/auth/consent/resend", {});
    setBusy(false);
    if (!r.ok) return setError(r.error || ax.errors.emailFailed);
    if (r.parentEmail) setMasked(r.parentEmail);
    go("sent", true);
  }

  const ageOk = age != null;
  const nameOk = name.trim().length >= 1 && name.trim().length <= 40;

  // ── the parent's email didn't go out ────────────────────────────────────────
  if (step === "sent" && mailFailed) {
    return (
      <StateScreen
        testId="auth-mail-failed"
        art={<img src={tutorArt(tutor, "idle_face")} alt="" width={160} height={160} className="h-[160px] w-auto" />}
        title={ax.sent.failedTitle}
        text={ax.sent.failedText}
        primary={
          <>
            <ErrorLine text={error} />
            <MainButton disabled={busy} onClick={() => void retrySend()} data-testid="auth-retry">
              {ax.sent.retry}
            </MainButton>
          </>
        }
        secondary={
          <GhostButton tone="text" block onClick={() => router.replace(next)} data-testid="auth-retry-later">
            {ax.sent.later}
          </GhostButton>
        }
      />
    );
  }

  // ── finished ────────────────────────────────────────────────────────────────
  if (step === "sent" || step === "done") {
    const pending = step === "sent";
    const parentMasked = masked ?? account?.consent.parentEmail ?? "";
    return (
      <StateScreen
        testId={pending ? "auth-sent" : "auth-done"}
        art={<img src={tutorArt(tutor, "cheer_half")} alt="" width={220} height={220} className="h-[220px] w-auto" />}
        title={pending ? ax.sent.title : ax.done.title}
        text={pending ? ax.sent.text(maskForScreen(parentMasked)) : ax.done.text}
        primary={
          <MainButton onClick={() => router.replace(next)} data-testid="auth-continue">
            {pending ? ax.sent.cta : ax.done.cta}
          </MainButton>
        }
      />
    );
  }

  // ── Google-only (email off): the one Google screen, or "tez orada" where Google is off too ─────────────────
  if (mailMode === null) return <Main className="w5p" aria-busy="true" />;
  if (mailMode === "off") {
    if (google !== "off" && !inApp)
      return <GoogleSignIn tutor={tutor} intent="signup" next={next} back={back} onLater={() => router.replace(next)} error={error} testId="auth-google-only" />;
    return <SoonScreen face={face} onDone={() => router.replace(next)} />;
  }

  const footer = (label: string, ok: boolean, onClick: () => void, testId: string) => (
    <MainButton disabled={!ok || busy} onClick={onClick} data-testid={testId}>
      {label}
    </MainButton>
  );

  if (step === "name")
    return (
      <StepFrame value={pct} label={ax.create.step(2, total)} back={back} footer={footer(ax.create.next, nameOk, () => go("how"), "auth-next")} testId="auth-name">
        <TutorSays face={face} name={ch.name} heading>
          {ax.create.nameAsk}
        </TutorSays>
        <TextField label={ax.create.nameAsk} value={name} onChange={(v) => setName(v.slice(0, 40))} autoComplete="nickname" placeholder={ax.create.namePlaceholder} hint={ax.create.nameHint} testId="auth-name-input" maxLength={40} autoFocus />
      </StepFrame>
    );

  if (step === "how") {
    const emailNext = () => (under16 ? (setMethod("email"), go("parent")) : void submit("email"));
    const googleNext = () => (under16 ? (setMethod("google"), go("parent")) : void submit("google"));
    const emailOk = /.+@.+\..+/.test(email.trim()) && password.length >= 8;
    return (
      <StepFrame value={pct} label={ax.create.step(3, total)} back={back} footer={footer(under16 ? ax.create.next : ax.create.createCta, emailOk, emailNext, "auth-submit")} testId="auth-how">
        <TutorSays face={face} name={ch.name} heading>
          {ax.create.howAsk}
        </TutorSays>
        <div className="mt-6">
          {google !== "off" && !inApp ? (
            <>
              <GoogleButton onClick={googleNext} disabled={busy} />
              <OrLine />
            </>
          ) : inApp ? (
            <p className="m-0 mb-1 text-[13px] font-bold text-mut">{ax.create.appGoogleNote}</p>
          ) : null}
          <TextField label={ax.create.email} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder={ax.create.emailPlaceholder} testId="auth-email" />
          <PasswordField value={password} onChange={setPassword} autoComplete="new-password" hint={ax.create.passwordHint} testId="auth-password" />
          <ErrorLine text={error} />
          <Terms />
        </div>
      </StepFrame>
    );
  }

  if (step === "parent")
    return (
      <StepFrame value={pct} label={ax.create.step(4, total)} back={back} footer={footer(method === "google" ? ax.create.google : ax.create.sendCta, /.+@.+\..+/.test(parentEmail.trim()), () => void submit(method), "auth-parent-submit")} testId="auth-parent">
        <TutorSays face={face} name={ch.name} heading>
          {ax.create.parentAsk}
        </TutorSays>
        <p className="m-0 mt-4 text-[15px] leading-normal font-bold text-ink-2">{ax.create.parentWhy}</p>
        <TextField label={ax.create.parentEmail} type="email" value={parentEmail} onChange={setParentEmail} autoComplete="off" placeholder="ota-ona@misol.uz" testId="auth-parent-email" />
        <ErrorLine text={error} />
      </StepFrame>
    );

  // age
  return (
    <StepFrame value={pct} label={ax.create.step(1, total)} close={{ label: ax.account.cancel, onClick: () => router.replace(next) }} footer={footer(ax.create.next, ageOk, () => go("name"), "auth-next")} testId="auth-age">
      <TutorSays face={face} name={ch.name} heading>
        {ax.create.ageAsk}
      </TutorSays>
      <div role="radiogroup" aria-label={ax.create.ageAsk} className="mt-7 grid grid-cols-4 gap-2.5">
        {AGES.map((a) => (
          <button key={a} type="button" role="radio" aria-checked={age === a} onClick={() => setAge(a)} className="v4-option v4-press ui-ring min-h-[56px]! justify-center text-[20px] font-black" data-testid={`auth-age-${a}`}>
            {ax.create.age(a)}
          </button>
        ))}
      </div>
      <p className="m-0 mt-4 text-[13px] font-bold text-mut">{ax.create.ageHint}</p>
      <ErrorLine text={error} />
      <Link href={`/kirish?next=${encodeURIComponent(next)}`} className="ui-ring mt-2 inline-flex min-h-tap items-center text-[14px] font-extrabold text-brand underline" data-testid="auth-have-account">
        {ax.create.haveAccount}
      </Link>
    </StepFrame>
  );
}

/** "Profil yaratish tez orada" — /profil-yarat and /kirish while no email provider is set (production). */
export function SoonScreen({ face, onDone }: { face: string; onDone: () => void }) {
  return (
    <StateScreen
      testId="auth-soon"
      art={<img src={face} alt="" width={160} height={160} className="h-[160px] w-auto" />}
      title={ax.soon.title}
      text={ax.soon.text}
      primary={
        <MainButton onClick={onDone} data-testid="auth-soon-continue">
          {ax.soon.cta}
        </MainButton>
      }
    />
  );
}

function Terms() {
  return (
    <p className="m-0 mt-3 text-[13px] font-bold text-mut">
      {ax.create.termsBefore}
      <Link href="/maxfiylik" className="ui-ring font-extrabold text-brand underline">
        {ax.create.privacy}
      </Link>
      {ax.create.termsAfter}
    </p>
  );
}

export { safeNext }; // src/lib/auth/next.ts (same-site paths only)

/** "o•••@mail.uz" (the server already masks; a full address from the account view is masked here) */
export const maskForScreen = (m: string) => {
  if (!m) return "—";
  if (m.includes("•")) return m;
  const [u, d] = m.split("@");
  return d ? `${u.slice(0, 1)}•••@${d}` : "•••";
};

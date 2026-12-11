"use client";
// "Kirish" (/kirish, also "Menda hisob bor" on the welcome screen): Google, or email + password, "Parolni unutdim".
// Google-only accounts (email "off", src/config/auth.ts): /kirish is the one v5 Google screen; the embedded form shows only
// the Google button. The email + password form comes back with email.
// A guest on this device is merged into the account by the server; a toast says how much XP came along.
// `embedded`: the same form inside another page (/hisobni-ochirish), which stays where it is after logging in.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MainButton } from "@/components/ui/Button";
import { ScreenHeader } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import { useMe } from "@/lib/client/me";
import { accountsOn, authCall, emailOn, googleModeNow, isNativeApp, startGoogle, type GoogleMode, type LoginResult } from "@/lib/client/auth";
import GoogleSignIn from "./GoogleSignIn";
import { ErrorLine, GoogleButton, OrLine, PasswordField, TextField } from "./Fields";
import { authError, safeNext, SoonScreen } from "./CreateProfile";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { ax } from "@/i18n/uz-auth";

export function LoginForm({ onDone, showLinks = true, next }: { onDone: (r: Extract<LoginResult, { ok: true }>) => void; showLinks?: boolean; next?: string }) {
  const sp = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(authError(sp.get("e")));
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState<GoogleMode>("off");
  const [inApp, setInApp] = useState(false);
  const [email_, setEmailOn] = useState<boolean | null>(null);
  useEffect(() => {
    void googleModeNow().then(setGoogle);
    void emailOn().then(setEmailOn);
    setInApp(isNativeApp());
  }, []);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const r: LoginResult = await authCall("/api/auth/login", { email: email.trim(), password });
    setBusy(false);
    if (!r.ok) return setError(r.error || ax.errors.generic);
    onDone(r);
  }
  async function google_() {
    setBusy(true);
    const r = await startGoogle({ intent: "login", next });
    if (!r.ok) {
      setError(r.error || ax.errors.generic);
      setBusy(false);
    }
  }
  if (email_ === null) return null;
  // Google-only: just the Google button (or a line saying where signing in works)
  if (!email_)
    return google !== "off" && !inApp ? (
      <div>
        <GoogleButton onClick={() => void google_()} disabled={busy} />
        <ErrorLine text={error} />
      </div>
    ) : (
      <p className="m-0 text-[15px] font-bold text-ink-2" data-testid="login-web-only">
        {ax.google.webOnly}
      </p>
    );
  return (
    <form onSubmit={submit} noValidate>
      {google !== "off" && !inApp && (
        <>
          <GoogleButton onClick={() => void google_()} disabled={busy} />
          <OrLine />
        </>
      )}
      <TextField label={ax.create.email} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder={ax.create.emailPlaceholder} testId="login-email" />
      <PasswordField value={password} onChange={setPassword} autoComplete="current-password" testId="login-password" />
      <ErrorLine text={error} />
      <MainButton type="submit" className="mt-5" disabled={busy || !email.trim() || !password} data-testid="login-submit">
        {ax.login.cta}
      </MainButton>
      {showLinks && (
        <div className="mt-4 flex flex-col items-center gap-1">
          <Link href="/parolni-tiklash" className="ui-ring inline-flex min-h-tap items-center text-[14px] font-extrabold text-brand underline" data-testid="login-forgot">
            {ax.login.forgot}
          </Link>
          <Link href="/profil-yarat" className="ui-ring inline-flex min-h-tap items-center text-[14px] font-extrabold text-brand underline">
            {ax.login.noAccount}
          </Link>
        </div>
      )}
    </form>
  );
}

/** after a log-in: refresh the learner, say what was merged */
export async function afterLogin(name: string, xp: number) {
  await useMe.getState().load(true);
  toast(ax.login.welcome(name), "success", 2600, xp > 0 ? { sub: ax.login.merged(xp) } : {});
}

export default function Login() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const { user, load } = useMe();
  const [mode, setMode] = useState<"off" | "google" | "email" | null>(null);
  useEffect(() => {
    void load();
    void Promise.all([accountsOn(), emailOn()]).then(([on, mail]) => setMode(!on ? "off" : mail ? "email" : "google"));
  }, [load]);
  const back = () => (history.length > 1 ? router.back() : router.push("/"));
  if (mode === null) return <main className="v4s-screen" aria-busy="true" />;
  if (mode === "off") return <SoonScreen face={tutorArt(v4Tutor(user?.characterId), "idle_face")} onDone={() => router.replace(next)} />;
  if (mode === "google") return <GoogleSignIn tutor={v4Tutor(user?.characterId)} intent="login" next={next} back={back} error={authError(sp.get("e"))} testId="login" />;
  return (
    <div className="min-h-dvh bg-ground">
      <ScreenHeader title={ax.login.title} back={() => (history.length > 1 ? router.back() : router.push("/"))} />
      <main className="mx-auto w-full max-w-[460px] px-4 pt-5 pb-10" data-testid="login">
        <p className="m-0 mb-4 text-[16px] leading-normal font-bold text-ink-2">{ax.login.text}</p>
        <LoginForm
          onDone={async (r) => {
            await afterLogin(r.name, r.merged?.xp ?? 0);
            router.replace(next);
          }}
        />
      </main>
    </div>
  );
}

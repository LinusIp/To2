"use client";
// "Parolni unutdim" (/parolni-tiklash): without ?t= → ask for the email and send a link; with ?t= (the link) → set a new
// password. The answer never says whether the email has an account.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MainButton } from "@/components/ui/Button";
import { ScreenHeader } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import { ErrorLine, PasswordField, TextField } from "@/components/auth/Fields";
import { authCall } from "@/lib/client/auth";
import { ax } from "@/i18n/uz-auth";

export default function Page() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setToken(new URLSearchParams(window.location.search).get("t")), []);

  async function send() {
    setBusy(true);
    setError(null);
    const r = await authCall("/api/auth/forgot", { email: email.trim() });
    setBusy(false);
    if (!r.ok) return setError(r.error || ax.errors.generic);
    setSent(true);
  }
  async function save() {
    setBusy(true);
    setError(null);
    const r = await authCall("/api/auth/reset", { token, password });
    setBusy(false);
    if (!r.ok) return setError(r.error || ax.errors.generic);
    toast(ax.forgot.saved, "success");
    router.replace("/kirish");
  }

  return (
    <div className="min-h-dvh bg-ground">
      <ScreenHeader title={token ? ax.forgot.newTitle : ax.forgot.title} back={() => router.push("/kirish")} />
      <main className="mx-auto w-full max-w-[460px] px-4 pt-5 pb-10" data-testid="reset">
        {token ? (
          <>
            <PasswordField value={password} onChange={setPassword} autoComplete="new-password" hint={ax.create.passwordHint} testId="reset-password" />
            <ErrorLine text={error} />
            <MainButton className="mt-5" disabled={busy || password.length < 8} onClick={() => void save()} data-testid="reset-save">
              {ax.forgot.newCta}
            </MainButton>
          </>
        ) : sent ? (
          <p role="status" className="m-0 text-[16px] leading-normal font-bold text-ink-2" data-testid="reset-sent">
            {ax.forgot.sent}
          </p>
        ) : (
          <>
            <p className="m-0 text-[16px] leading-normal font-bold text-ink-2">{ax.forgot.text}</p>
            <TextField label={ax.create.email} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder={ax.create.emailPlaceholder} testId="reset-email" />
            <ErrorLine text={error} />
            <MainButton className="mt-5" disabled={busy || !email.trim()} onClick={() => void send()} data-testid="reset-send">
              {ax.forgot.cta}
            </MainButton>
          </>
        )}
      </main>
    </div>
  );
}

"use client";
// "Hisob" (/hisob, from Sozlamalar): the profile, how it logs in, email status, the parent-consent status (+ resend /
// another parent email while pending), log out, log out everywhere, delete the account. A guest sees "Profil yarat"
// (only while accounts are on).
// Google-only accounts (email "off", src/config/auth.ts): a Google account shows its name, its Google email, «Chiqish» and
// «Hisobni o‘chirish» (+ «Barcha qurilmalardan chiqish»); the email-verify row and the parent-consent group (consent
// "not_asked") are hidden until email is back. A guest gets one «Profil yarat» row (→ the Google screen).
// Delete is amber ("danger" tone, never red) behind a confirm sheet, like "Boshidan boshlash".
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ListGroup, ListRow, ScreenHeader } from "@/components/ui/v4";
import { BottomSheet } from "@/components/ui/Sheet";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { toast } from "@/components/ui/Toast";
import { ErrorLine, TextField } from "@/components/auth/Fields";
import { maskForScreen } from "@/components/auth/CreateProfile";
import { useMe } from "@/lib/client/me";
import { accountsOn, authCall, emailOn } from "@/lib/client/auth";
import { ax } from "@/i18n/uz-auth";

export default function AccountPage() {
  const router = useRouter();
  const { user, account, load, loaded } = useMe();
  const [del, setDel] = useState(false);
  const [parentOpen, setParentOpen] = useState(false);
  const [parentEmail, setParentEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // accounts switched off (production with no email provider): a guest gets no "Profil yarat" / "Kirish" rows
  const [accountsLive, setAccountsLive] = useState(false);
  const [mail, setMail] = useState(false);
  useEffect(() => {
    void load(true);
    void accountsOn().then(setAccountsLive);
    void emailOn().then(setMail);
  }, [load]);
  const a = ax.account;

  async function logout(everywhere = false) {
    const r = await authCall<{ ended?: number }>("/api/auth/logout", { everywhere });
    if (!r.ok) return toast(r.error || ax.errors.generic);
    if (everywhere) return toast(a.loggedOutAll(r.ended ?? 0), "success");
    await load(true);
    toast(a.loggedOut, "success");
    router.replace("/");
  }
  async function resend(to?: string) {
    setBusy(true);
    setError(null);
    const r = await authCall("/api/auth/consent/resend", to ? { parentEmail: to } : {});
    setBusy(false);
    if (!r.ok) return setError(r.error || ax.errors.generic), toast(r.error || ax.errors.generic);
    setParentOpen(false);
    toast(a.resent, "success");
    void load(true);
  }
  async function remove() {
    setBusy(true);
    const r = await authCall("/api/auth/account", { confirm: true, from: "app" }, "DELETE");
    setBusy(false);
    if (!r.ok) return toast(r.error || ax.errors.generic);
    await load(true);
    toast(a.deleted, "success");
    router.replace("/");
  }

  return (
    <div className="min-h-dvh bg-ground-2 pb-8">
      <ScreenHeader title={a.title} back={() => (history.length > 1 ? router.back() : router.push("/settings"))} className="sticky top-0 z-20 bg-ground" />
      <main className="px-4 [&_.v4-row]:min-h-[76px]!" data-testid="account">
        {loaded && !account ? (
          <ListGroup label={a.group}>
            <ListRow icon="user" title={a.guestTitle} subtitle={a.guestText} />
            {accountsLive && (
              <>
                <ListRow icon="plus" title={ax.save.cta} href="/profil-yarat?next=/hisob" />
                {mail && <ListRow icon="user" title={ax.login.title} href="/kirish?next=/hisob" />}
              </>
            )}
          </ListGroup>
        ) : account ? (
          <>
            <ListGroup label={a.group}>
              <ListRow icon="user" title={<span data-testid="account-name">{account.displayName}</span>} subtitle={a.method(account.method)} />
              {account.email && (
                <ListRow icon="globe" title={<span data-testid="account-email">{account.email}</span>} subtitle={account.method === "google" ? a.googleEmail : undefined} />
              )}
              {mail && account.method === "password" && account.email && <ListRow icon={account.emailVerified ? "check" : "clock"} title={account.emailVerified ? a.emailOk : a.emailWait} />}
            </ListGroup>
            {account.consent.status !== "not_asked" && (
            <ListGroup label={a.consentTitle.toUpperCase()}>
              <ListRow icon="shield" title={a.consentTitle} subtitle={account.consent.parentEmail ? maskForScreen(account.consent.parentEmail) : undefined} right={<span className="text-[14px] font-black" data-testid="consent-status">{a.consent[account.consent.status]}</span>} />
              {account.consent.status === "pending" && (
                <>
                  <div className="v4-row flex-col items-stretch! gap-1! py-3! text-[14px] leading-snug font-bold text-ink-2">
                    <span>{a.pendingText(maskForScreen(account.consent.parentEmail ?? ""), account.consent.daysLeft ?? 0)}</span>
                    <span>{a.pendingLimits}</span>
                  </div>
                  <ListRow icon="bell" title={a.resend} onClick={() => void resend()} />
                  <ListRow icon="user" title={a.changeParent} onClick={() => setParentOpen(true)} />
                </>
              )}
            </ListGroup>
            )}
            <ListGroup>
              <ListRow icon="back" title={a.logout} onClick={() => void logout(false)} />
              <ListRow icon="globe" title={a.logoutAll} onClick={() => void logout(true)} />
            </ListGroup>
            <ListGroup className="mt-6">
              <ListRow icon={<Icon name="x" size={22} strokeWidth={2.6} className="text-wrong-ink" />} title={<span className="text-wrong-ink">{a.delete}</span>} subtitle={a.deleteSub} onClick={() => setDel(true)} />
            </ListGroup>
          </>
        ) : null}
        {!user && loaded && <p className="mt-4 text-[14px] font-bold text-mut">{ax.errors.notLoggedIn}</p>}
      </main>

      <BottomSheet open={parentOpen} onClose={() => setParentOpen(false)} title={a.changeParent}>
        <TextField label={ax.create.parentEmail} type="email" value={parentEmail} onChange={setParentEmail} autoComplete="off" testId="account-parent-email" />
        <ErrorLine text={error} />
        <MainButton className="mt-2" disabled={busy || !parentEmail.trim()} onClick={() => void resend(parentEmail.trim())}>
          {ax.create.sendCta}
        </MainButton>
      </BottomSheet>

      <BottomSheet
        open={del}
        onClose={() => setDel(false)}
        title={a.deleteConfirm}
        description={a.deleteConfirmText}
        footer={
          <>
            <MainButton tone="blue" onClick={() => setDel(false)}>
              {a.cancel}
            </MainButton>
            <GhostButton tone="text" block className="text-wrong-ink!" disabled={busy} onClick={() => void remove()} data-testid="account-delete-confirm">
              {a.deleteCta}
            </GhostButton>
          </>
        }
      />
    </div>
  );
}

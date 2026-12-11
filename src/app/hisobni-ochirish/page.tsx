"use client";
// /hisobni-ochirish — the account-deletion web page Google Play asks for (it must work outside the app). Says what is
// deleted and what stays; a logged-in account deletes here (confirm sheet), anyone else logs in on this page first.
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { BottomSheet } from "@/components/ui/Sheet";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { LoginForm, afterLogin } from "@/components/auth/Login";
import { brand } from "@/config/brand";
import { useMe } from "@/lib/client/me";
import { authCall } from "@/lib/client/auth";
import { ax } from "@/i18n/uz-auth";

function DeletePage() {
  const { account, load, loaded } = useMe();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void load(true);
  }, [load]);
  const d = ax.deletePage;
  async function remove() {
    setBusy(true);
    const r = await authCall("/api/auth/account", { confirm: true, from: "web" }, "DELETE");
    setBusy(false);
    setOpen(false);
    if (!r.ok) return toast(r.error || ax.errors.generic);
    setDone(true);
    void load(true);
  }
  return (
    <main className="mx-auto min-h-dvh max-w-[620px] px-5 py-8 text-[16px] leading-[1.55] font-semibold text-ink" data-testid="delete-page">
      <Link href="/" className="text-[24px] font-black text-brand lowercase">
        {brand.name}
      </Link>
      <h1 className="m-0 mt-3 text-[26px] font-black">{d.title}</h1>
      <p className="mt-2">{d.intro}</p>
      <p className="mt-3">{d.what}</p>
      <p className="mt-3">{d.kept}</p>
      <p className="mt-3">{d.inApp}</p>
      <p className="mt-3">{d.guest}</p>
      {done ? (
        <p role="status" className="mt-6 text-[18px] font-extrabold" data-testid="delete-done">
          {ax.account.deleted}
        </p>
      ) : !loaded ? null : account ? (
        <div className="mt-6">
          <p className="font-extrabold">{d.loggedInAs(account.displayName)}</p>
          <MainButton tone="amber" className="mt-3" onClick={() => setOpen(true)} data-testid="delete-open">
            {ax.account.delete}
          </MainButton>
        </div>
      ) : (
        <div className="mt-6">
          <p className="font-extrabold">{d.step1}</p>
          <LoginForm showLinks={false} next="/hisobni-ochirish" onDone={async (r) => afterLogin(r.name, r.merged?.xp ?? 0)} />
        </div>
      )}
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={ax.account.deleteConfirm}
        description={ax.account.deleteConfirmText}
        footer={
          <>
            <MainButton tone="blue" onClick={() => setOpen(false)}>
              {ax.account.cancel}
            </MainButton>
            <GhostButton tone="text" block className="text-wrong-ink!" disabled={busy} onClick={() => void remove()} data-testid="delete-confirm">
              {ax.account.deleteCta}
            </GhostButton>
          </>
        }
      />
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main className="v4s-screen" />}>
      <DeletePage />
    </Suspense>
  );
}

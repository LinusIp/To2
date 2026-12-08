"use client";
// The parent's consent page (/ota-ona/rozilik?t=…), opened from the email. Written for the adult: what the child's account
// stores and what it doesn't, then "Roziman" (green) or "Rad etaman" (deletes the account). No login needed: the single-use
// link is the proof. The token is sent in a POST body, never in an API URL.
import { useEffect, useState } from "react";
import Link from "next/link";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { brand } from "@/config/brand";
import { authCall } from "@/lib/client/auth";
import { ax } from "@/i18n/uz-auth";

type State = "loading" | "ok" | "used" | "expired" | "missing" | "granted" | "denied";

export default function Page() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<State>("loading");
  const [child, setChild] = useState<{ name: string; age: number } | null>(null);
  const [confirmNo, setConfirmNo] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    setToken(t);
    if (!t) return setState("missing");
    void authCall<{ state: State; child?: { name: string; age: number } }>("/api/auth/consent/info", { token: t }).then((r) => {
      if (!r.ok) return setState("missing");
      setState(r.state);
      if (r.child) setChild(r.child);
    });
  }, []);
  async function decide(decision: "granted" | "denied") {
    setBusy(true);
    const r = await authCall<{ state: State }>("/api/auth/consent/decide", { token, decision });
    setBusy(false);
    setState(r.ok ? r.state : "missing");
  }
  const c = ax.consent;
  const end: Partial<Record<State, string>> = { granted: c.granted, denied: c.denied, used: c.used, expired: c.expired, missing: c.missing };
  return (
    <main className="mx-auto min-h-dvh max-w-[620px] px-5 py-8 text-[16px] leading-[1.55] font-semibold text-ink" data-testid="consent">
      <div className="text-[28px] font-black text-brand lowercase">{brand.name}</div>
      <h1 className="m-0 mt-3 text-[26px] font-black">{c.title}</h1>
      {state === "loading" && <p aria-busy="true">…</p>}
      {state === "ok" && child && (
        <>
          <p className="mt-3 text-[18px] font-extrabold">{c.intro(child.name, child.age)}</p>
          <h2 className="mt-5 text-[18px] font-black">{c.what}</h2>
          <ul className="mt-2 list-disc pl-5">
            {c.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <p className="mt-3">{c.not}</p>
          <p className="mt-3">
            <Link href="/maxfiylik" className="font-extrabold text-brand underline">
              {ax.create.privacy}
            </Link>
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <MainButton onClick={() => void decide("granted")} disabled={busy} data-testid="consent-yes">
              {c.yes}
            </MainButton>
            {confirmNo ? (
              <div className="rounded-tile bg-ground-2 p-4" role="alert">
                <p className="m-0 font-extrabold">{c.noWarn}</p>
                <GhostButton block className="mt-3 text-wrong-ink!" onClick={() => void decide("denied")} disabled={busy} data-testid="consent-no-confirm">
                  {c.no}
                </GhostButton>
              </div>
            ) : (
              <GhostButton block onClick={() => setConfirmNo(true)} data-testid="consent-no">
                {c.no}
              </GhostButton>
            )}
          </div>
        </>
      )}
      {end[state] && (
        <p role="status" className="mt-5 text-[18px] font-extrabold" data-testid={`consent-${state}`}>
          {end[state]}
        </p>
      )}
      {(state === "granted" || state === "ok") && (
        <p className="mt-6 text-[14px] text-mut">
          {c.withdraw}{" "}
          <Link href="/hisobni-ochirish" className="font-extrabold text-brand underline">
            /hisobni-ochirish
          </Link>
        </p>
      )}
    </main>
  );
}

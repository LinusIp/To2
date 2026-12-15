"use client";
// The one v5 sign-in screen (owner decisions 10–11 Dec 2026): the chosen tutor in its colour, one question, one line on
// why (progress is saved and opens on any device), the big black «Google bilan davom etish» pill and a small «Keyinroq»
// that goes on as a guest. Look: docs/design/buddy-v5/Buddy-02-Ustoz-tanlash.html (the .w5p frame, back circle + step
// bar), CSS in src/components/screens/welcome-v5.css (.w5g-*).
// Used by the onboarding (after the tutor step), /profil-yarat (the Profil and lesson-end save cards) and /kirish
// («Menda hisob bor»). Inside Instagram's built-in browser the button is replaced by <OpenInBrowser>. Google is web-only: callers never show it in the Android app or while Google is "off".
import { useState } from "react";
import Link from "next/link";
import { V5Icon } from "@/components/screens/v5icons";
import { V5_TUTOR_TONE, v5Stand } from "@/components/v5-tutor/art";
import type { TripoTutor } from "@/components/screens/art";
import { Main } from "@/components/ui/Landmark";
import { startGoogle } from "@/lib/client/auth";
import { inAppBrowserNow } from "@/lib/client/inAppBrowser";
import { useMe } from "@/lib/client/me";
import OpenInBrowser from "./OpenInBrowser";
import { GoogleMark } from "./Fields";
import { ax } from "@/i18n/uz-auth";
import "@/components/screens/welcome-v5.css";

export interface GoogleSignInProps {
  tutor: TripoTutor;
  intent: "signup" | "login";
  /** where to land after Google (a same-site path) */
  next: string;
  /** «Keyinroq»: go on as a guest (omitted → no link, e.g. /kirish) */
  onLater?: () => void;
  back?: () => void;
  /** the step bar (onboarding: 2 of 2) */
  progress?: { i: number; n: number };
  /** an error to show first (?e= from the callback, already in Uzbek) */
  error?: string | null;
  testId?: string;
}

export default function GoogleSignIn({ tutor, intent, next, onLater, back, progress, error: initialError = null, testId = "google-signin" }: GoogleSignInProps) {
  const g = ax.google;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  // every caller renders this after its own client-side checks, never on the server: no hydration mismatch
  const [inside] = useState(inAppBrowserNow);
  const xp = useMe((s) => s.user?.xp ?? 0);
  async function go() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await startGoogle({ intent, next });
    if (!r.ok) {
      setError(r.error || ax.errors.googleFailed);
      setBusy(false);
    } // ok: the browser is on its way to Google
  }
  return (
    <Main className="w5p w5g" data-testid={testId} aria-labelledby="w5g-title">
      <div className="w5p-col">
        <div className="w5p-head">
          {back && (
            <button type="button" className="w5p-back ui-ring" aria-label={g.back} title={g.back} onClick={back}>
              <V5Icon name="arrowLeft" size={20} />
            </button>
          )}
          {progress && (
            <div className="w5p-bar" role="progressbar" aria-label={g.progress(progress.i, progress.n)} aria-valuemin={0} aria-valuemax={progress.n} aria-valuenow={progress.i} style={back ? undefined : { left: 4 }}>
              {Array.from({ length: progress.n }, (_, i) => (
                <i key={i} className={i < progress.i ? "on" : undefined} />
              ))}
            </div>
          )}
        </div>
        <div className="w5g-hero" data-tone={V5_TUTOR_TONE[tutor]} aria-hidden>
          <img src={v5Stand(tutor)} height={572} alt="" draggable={false} />
        </div>
        <h1 id="w5g-title" className="w5p-q w5g-q">
          {inside ? g.inApp.title : intent === "login" ? g.loginTitle : g.title}
        </h1>
        <p className="w5g-why">
          <V5Icon name="info" size={16} />
          {inside ? g.inApp.why : g.why}
        </p>
        <div className="w5p-foot w5g-foot">
          {error && (
            <p role="alert" className="w5p-err" data-testid="auth-error">
              {error}
            </p>
          )}
          {inside ? (
            <OpenInBrowser browser={inside} xp={xp} />
          ) : (
            <button type="button" className="v5-btn block ui-ring w5g-google" onClick={() => void go()} disabled={busy} aria-busy={busy || undefined} data-testid="auth-google">
              <span className="w5g-mark" aria-hidden>
                <GoogleMark />
              </span>
              <span className="min-w-0 truncate">{ax.create.google}</span>
            </button>
          )}
          {onLater && (
            <button type="button" className="w5g-later ui-ring" onClick={onLater} disabled={busy} data-testid="auth-later">
              {inside ? g.inApp.later : g.later}
            </button>
          )}
          <p className="w5g-terms">
            {ax.create.termsBefore}
            <Link href="/maxfiylik" className="ui-ring">
              {ax.create.privacy}
            </Link>
            {ax.create.termsAfter}
          </p>
        </div>
      </div>
    </Main>
  );
}

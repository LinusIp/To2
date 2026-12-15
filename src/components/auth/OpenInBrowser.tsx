"use client";
// Inside Instagram's (or another app's) built-in browser Google sign-in is refused. This replaces the Google button there:
// Android + Instagram/Facebook: «Brauzerda ochish» hands /kirish to the phone's own browser; everywhere: «Havolani nusxalash».
// The new browser is a new guest, so a learner who already has XP here is told that it stays in this one.
import { useEffect, useState } from "react";
import { androidBrowserLink, type InAppBrowser } from "@/lib/client/inAppBrowser";
import { ax } from "@/i18n/uz-auth";

export default function OpenInBrowser({ browser, xp }: { browser: NonNullable<InAppBrowser>; xp: number }) {
  const t = ax.google.inApp;
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  const [url, setUrl] = useState("https://buddyapp.uz/kirish");
  useEffect(() => setUrl(`${window.location.origin}/kirish`), []);
  const direct = browser.app === "meta" && !browser.ios;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      setCopied("failed"); // no clipboard here: the address is shown, to be typed or long-pressed
    }
  }
  return (
    <div data-testid="open-in-browser">
      <p className="w5g-steps">{t.steps(browser.ios)}</p>
      {xp > 0 && (
        <p className="w5g-steps" data-testid="open-in-browser-xp">
          {t.progressStays}
        </p>
      )}
      {direct && (
        <a className="v5-btn block ui-ring w5g-open" href={androidBrowserLink(url)} data-testid="open-in-browser-go">
          {t.open}
        </a>
      )}
      <button type="button" className={direct ? "w5g-later ui-ring" : "v5-btn block ui-ring w5g-open"} onClick={() => void copy()} data-testid="open-in-browser-copy">
        {copied === "ok" ? t.copied : t.copy}
      </button>
      <p className="w5g-link" role="status">
        {copied === "ok" ? t.paste(browser.ios) : copied === "failed" ? url : ""}
      </p>
    </div>
  );
}

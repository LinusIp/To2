// "Install Buddy" (the web app on the home screen, owner request 11 Dec 2026).
// Chrome / Edge / Samsung fire `beforeinstallprompt` when the manifest makes the site installable; an inline script in
// app/layout.tsx catches it before React loads (it can fire right away) and keeps it on window.__buddyInstall.
// iPhone / iPad Safari has no such event: there the card explains Ulashish → «Bosh ekranga qo'shish».
// Never in the Android app (it is already an app) or when Buddy already runs installed (display-mode standalone).

export type InstallMode = "prompt" | "ios" | "none";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type W = Window & { __buddyInstall?: PromptEvent | null; Capacitor?: { isNativePlatform?: () => boolean } };

export const INSTALL_EVENT = "buddy-install";
const SNOOZE_KEY = "buddy.install.snoozeUntil";
export const SNOOZE_DAYS = 7;

/** pure: which card to show */
export function installMode(o: { native: boolean; standalone: boolean; hasPrompt: boolean; ios: boolean; snoozed: boolean }): InstallMode {
  if (o.native || o.standalone || o.snoozed) return "none";
  if (o.hasPrompt) return "prompt";
  return o.ios ? "ios" : "none";
}

/** pure: iPhone / iPad (iPadOS reports a Mac with touch) */
export function isIosUA(ua: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

export function currentInstallMode(): InstallMode {
  if (typeof window === "undefined") return "none";
  const w = window as W;
  let snoozed = false;
  try {
    snoozed = Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now();
  } catch {
    /* storage off: show it */
  }
  return installMode({
    native: !!w.Capacitor?.isNativePlatform?.(),
    standalone: window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    hasPrompt: !!w.__buddyInstall,
    ios: isIosUA(navigator.userAgent, navigator.maxTouchPoints ?? 0),
    snoozed,
  });
}

export function snoozeInstall(days = SNOOZE_DAYS): void {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + days * 86_400_000));
  } catch {
    /* ignore */
  }
}

/** opens the browser's own install dialog; true when the learner accepted */
export async function promptInstall(): Promise<boolean> {
  const w = window as W;
  const e = w.__buddyInstall;
  if (!e) return false;
  w.__buddyInstall = null; // a prompt event works once
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome !== "accepted") snoozeInstall();
  return outcome === "accepted";
}

/** the inline <head> script: keeps the event for later and tells mounted cards */
export const INSTALL_CAPTURE_JS =
  `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__buddyInstall=e;dispatchEvent(new Event("${INSTALL_EVENT}"))});` +
  `addEventListener("appinstalled",function(){window.__buddyInstall=null;dispatchEvent(new Event("${INSTALL_EVENT}"))});`;

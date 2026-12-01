"use client";
// O'yinlar haptics: the web Vibration API only (Capacitor Haptics is not installed; no native deps without asking).
// Android Chrome / the Capacitor WebView vibrate; iOS Safari and desktops ignore it silently.
export type Buzz = "tap" | "boost" | "super" | "spin" | "win";
export const BUZZ: Record<Buzz, number | number[]> = { tap: 10, boost: 25, super: [30, 40, 30, 40, 60], spin: [70, 50, 70], win: [40, 60, 40, 60, 120] };

/** vibrate once; `off` (calm mode) does nothing */
export function buzz(kind: Buzz, off = false) {
  if (off || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(BUZZ[kind]);
  } catch {
    /* blocked (no user gesture yet) */
  }
}

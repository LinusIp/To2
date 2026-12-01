"use client";
// The previous in-app screen (TabShell notes every route change). Flows that "leave" (practice ✕ → Chiqish) replace
// themselves with it, so the browser's back button never lands in a finished flow and never leaves the app.
// Kept in sessionStorage too, so a full page load (a WebView reload, a typed URL) still knows where it came from.
const KEY = "to2:nav";

function read(): { prev: string | null; cur: string | null } {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as { prev: string | null; cur: string | null };
  } catch {
    return { prev: null, cur: null };
  }
}

export function notePath(path: string) {
  const s = read();
  if (path === s.cur) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ prev: s.cur ?? null, cur: path }));
  } catch {
    /* storage blocked: leaving falls back to Dunyo */
  }
}
/** the screen before the current one (path + query), or null on a cold start */
export const previousPath = (): string | null => read().prev ?? null;

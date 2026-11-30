// In-app navigation from plain (non-React) code, e.g. src/lib/games/quest.ts. TabShell (root layout) registers Next's
// router.push here, so these navigations are client-side (no full page load, the tab bar stays mounted).
// Before hydration (no router yet) it falls back to a normal page load.
type Push = (href: string) => void;
let push: Push | null = null;

/** called by TabShell; returns an unregister function */
export function setAppNavigator(fn: Push): () => void {
  push = fn;
  return () => {
    if (push === fn) push = null;
  };
}

export function navigateInApp(href: string): void {
  if (push) push(href);
  else if (typeof window !== "undefined") window.location.assign(href);
}

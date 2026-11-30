// Which app chrome a route gets (pure; used by TabShell in the root layout, tested in shellRoutes.test.ts).
//   "tabs" — sidebar on tablet/desktop + the floating 5-tab bar on phones (main tab screens)
//   "bare" — sidebar on tablet/desktop, no tab bar (lesson, topic tower: full-screen flows that still sit in the app)
//   "none" — no chrome: the page draws its own (landing, onboarding, diagnostic, games, practice, qulaylik, legal, dev)
// Unknown routes get "none", so a new page never shows a tab bar by surprise.

export type ShellMode = "none" | "bare" | "tabs";
export interface ShellSpec {
  mode: ShellMode;
  /** content spans the full width (no 760 px column) */
  wide: boolean;
  /** navy tab bar (games hub, mockup 7) */
  navy: boolean;
}

/** route prefixes with the tab bar (a prefix matches itself and anything under it) */
export const TAB_ROUTES = ["/home", "/fan", "/towns", "/town", "/map", "/roadmap", "/profile", "/progress", "/rewards", "/settings", "/tutors"] as const;

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
const clean = (rawPath: string | null | undefined) => (rawPath ?? "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";

/** is a tab active for this path? Whole segments only: "/town/3" lights Darslar, "/townhall" doesn't */
export function tabActive(rawPath: string | null | undefined, match: readonly string[]): boolean {
  const path = clean(rawPath);
  return match.some((b) => under(path, b));
}

export function shellFor(rawPath: string | null | undefined): ShellSpec {
  const path = clean(rawPath);
  // the games hub has tabs (navy); each game (/games/<game>) is full-screen with its own ✕
  if (path === "/games") return { mode: "tabs", wide: false, navy: true };
  if (TAB_ROUTES.some((b) => under(path, b))) return { mode: "tabs", wide: false, navy: false };
  // a lesson (/lesson/<skill>) is full-width; /lesson alone only redirects (no chrome)
  if (path.startsWith("/lesson/")) return { mode: "bare", wide: true, navy: false };
  if (under(path, "/tower")) return { mode: "bare", wide: false, navy: false };
  return { mode: "none", wide: false, navy: false };
}

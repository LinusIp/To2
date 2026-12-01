// Which app chrome a route gets (pure; used by TabShell in the root layout, tested in shellRoutes.test.ts).
//   "tabs" — sidebar on tablet/desktop + the floating 5-tab bar on phones (main tab screens)
//   "bare" — sidebar on tablet/desktop, no tab bar (lesson, topic tower: full-screen flows that still sit in the app)
//   "none" — no chrome: the page draws its own (landing, onboarding, diagnostic, games, practice, qulaylik, legal, dev)
// Unknown routes get "none", so a new page never shows a tab bar by surprise.

export type ShellMode = "none" | "bare" | "tabs";
/** the colour behind the page (html/body) and of the status bar: no white flash, overscroll matches the screen */
export type Ground = "white" | "soft" | "navy" | "brand";
export interface ShellSpec {
  mode: ShellMode;
  /** content spans the full width (no 760 px column) */
  wide: boolean;
  /** navy tab bar (games hub, mockup 7) */
  navy: boolean;
}

/** route prefixes with the tab bar (a prefix matches itself and anything under it). Design v4: the unit path
 *  (/tower) has the tab bar too; Settings, Yutuqlar, Ustozdan so'rash, Takrorlash and the parent panel are
 *  full-screen with a back button (sidebar on tablet/desktop). */
export const TAB_ROUTES = ["/home", "/fan", "/towns", "/town", "/map", "/roadmap", "/profile", "/tower"] as const;
/** exact routes with the tab bar (their sub-routes are full-screen, e.g. /tutors/ask) */
const TAB_EXACT: readonly string[] = ["/tutors"];
/** sidebar only, no tab bar */
const BARE_ROUTES = ["/settings", "/rewards", "/progress", "/tutors", "/review", "/parent"] as const;
/** routes on the grey ground (grouped settings lists) */
const SOFT_ROUTES = ["/settings"] as const;

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
const clean = (rawPath: string | null | undefined) => (rawPath ?? "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";

/** is a tab active for this path? Whole segments only: "/town/3" lights Darslar, "/townhall" doesn't */
export function tabActive(rawPath: string | null | undefined, match: readonly string[]): boolean {
  const path = clean(rawPath);
  return match.some((b) => under(path, b));
}

export function shellFor(rawPath: string | null | undefined): ShellSpec {
  const path = clean(rawPath);
  // the games hub has tabs (white, like the games-v4 mockup — PR #7); each game (/games/<game>) is full-screen with its ✕
  if (path === "/games") return { mode: "tabs", wide: false, navy: false };
  if (TAB_ROUTES.some((b) => under(path, b)) || TAB_EXACT.includes(path)) return { mode: "tabs", wide: false, navy: false };
  // a lesson (/lesson/<skill>) is full-width; /lesson alone only redirects (no chrome)
  if (path.startsWith("/lesson/")) return { mode: "bare", wide: true, navy: false };
  if (BARE_ROUTES.some((b) => under(path, b))) return { mode: "bare", wide: false, navy: false };
  return { mode: "none", wide: false, navy: false };
}

/** the route's ground (html/body + the status bar). The splash paints itself brand while it shows. */
export function groundFor(rawPath: string | null | undefined): Ground {
  const path = clean(rawPath);
  // the race (Tezkor hisob) is a navy screen; the hub and the other games are light
  if (under(path, "/games/speed")) return "navy";
  if (SOFT_ROUTES.some((b) => under(path, b))) return "soft";
  return "white";
}

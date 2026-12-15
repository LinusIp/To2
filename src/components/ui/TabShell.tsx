"use client";
// App chrome, mounted ONCE in the root layout (src/app/layout.tsx) so switching tabs never remounts or flashes it.
// Design v5 (docs/design/buddy-v5/Buddy-DESIGN.md): on phones a floating ink dock — Dunyo · Darslar · Ustoz · Profil —
// 16 px from the sides, 24 px above the bottom (+ safe area), 66 px tall; 48 px icon circles in paper at 62 %, the
// active tab a teal pill with its icon + label (globals.css .dock). On tablet/desktop a paper side rail whose current
// link is a teal pill. Which routes get which chrome: shellRoutes.ts (pure, tested). Pages render only their content.
// No white flash: html/body carry the route's ground colour (html[data-ground], set here before paint) — paper, or
// sand-soft on Settings — so overscroll and the gap under a short page always match the screen.
// Bottom padding: ONE rule for every page — the dock's real footprint (measured from its top to the screen bottom, so
// the 24 px inset, safe-area insets and Android text zoom are included) + 20 px clear (--spacing-dock-clear), exposed
// as --tabbar-h (pb-dock-safe). Pages add no padding of their own for it.
// Also: the one <Toaster/>.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { useMe } from "@/lib/client/me";
import { readPref } from "@/lib/client/prefs";
import { Icon, Logo } from "./icons";
import { Icon5, type Icon5Name } from "./icons5";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { Toaster } from "./sonner";
import { Main } from "./Landmark";
import SystemOverlay from "@/components/screens/SystemOverlay";
import { brand } from "@/config/brand";
import { groundFor, shellFor, tabActive, type ShellSpec } from "./shellRoutes";
import { applyGround } from "@/lib/client/ground";
import { notePath } from "@/lib/client/history";
import { useStreak } from "@/components/screens/useStreak";

// the mockups' dock: an inactive tab shows the bold glyph (23 px), the active pill the filled one (22 px)
const tabIcon = (bold: Icon5Name, fill: Icon5Name) => {
  const TabIcon = ({ size = 23, active = false }: { size?: number; active?: boolean }) => <Icon5 name={active ? fill : bold} size={size} />;
  TabIcon.displayName = `TabIcon(${bold})`;
  return TabIcon;
};

export const TABS = [
  { href: "/home", label: t.tabs.world, Icon: tabIcon("islandBold", "island"), match: ["/home"] },
  // a subject's topics (/fan/*) and its topic towers (/tower/*) are lessons
  // Darslar opens the current subject's units (v4 Subject); its towns, unit paths, lessons and practice light it too
  { href: "/fan/matematika", label: t.tabs.lessons, Icon: tabIcon("book", "bookFill"), match: ["/towns", "/town", "/tower", "/fan", "/map", "/roadmap", "/lesson", "/practice", "/review"] },
  { href: "/tutors", label: t.tabs.tutor, Icon: tabIcon("board", "boardFill"), match: ["/tutors"] },
  { href: "/profile", label: t.tabs.profile, Icon: tabIcon("userCircle", "userCircleFill"), match: ["/profile", "/settings", "/progress", "/rewards", "/qulaylik", "/parent"] },
];

// useLayoutEffect on the client (sets the ground before paint), a no-op on the server
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function TabShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const spec = shellFor(path);
  // the route's ground on <html> (globals.css html[data-ground]) + the status-bar colour:
  // sand-soft on Settings, paper everywhere else (shellRoutes.groundFor)
  // remember the previous screen (with its query) for flows that leave by replacing themselves
  useEffect(() => notePath(window.location.pathname + window.location.search), [path]);
  const ground = groundFor(path);
  useIsoLayoutEffect(() => applyGround(ground), [ground]);
  return (
    <>
      {spec.mode === "none" ? children : <Chrome spec={spec} path={path}>{children}</Chrome>}
      <SystemOverlay />
      <Toaster />
    </>
  );
}

function Chrome({ spec, path, children }: { spec: ShellSpec; path: string; children: React.ReactNode }) {
  const hideTabs = spec.mode !== "tabs";
  const { user, load } = useMe();
  const streak = useStreak(); // the progress streak, like every v4 HUD (QA #7)
  useEffect(() => {
    void load();
  }, [load]);
  // Darslar opens the learner's own subject (src/lib/client/subject.ts; read as a pref so the curricula stay out of the shell)
  const [subject, setSubject] = useState("matematika");
  useEffect(() => setSubject(readPref("subject", "matematika")), [path]);
  const tabs = TABS.map((x) => (x.href === "/fan/matematika" ? { ...x, href: `/fan/${subject}` } : x));
  const on = (m: string[]) => tabActive(path, m); // whole segments: /townhall does not light Darslar
  const bar = useRef<HTMLElement>(null);
  // publish the tab bar's real height (incl. safe area / text zoom) as --tabbar-h for the shared padding
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--tabbar-h", `${Math.ceil(window.innerHeight - el.getBoundingClientRect().top)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el, { box: "border-box" });
    return () => {
      ro.disconnect();
      root.style.removeProperty("--tabbar-h");
    };
  }, [hideTabs]);

  return (
    <div className="min-h-dvh bg-ground md:flex">
      <aside className="app-sidebar sticky top-0 hidden h-dvh w-[232px] flex-none flex-col gap-2 px-4 py-6 shadow-sidebar md:flex">
        {/* a 44 px tap target (it was 35 px tall: UI audit, tablet) */}
        <Link href="/home" className="ui-ring mb-4 flex min-h-tap items-center rounded-sm px-2 no-underline" aria-label={brand.name}>
          <Logo size={34} />
        </Link>
        <nav aria-label={t.nav.main} className="flex flex-col gap-1">
          {tabs.map(({ href, label, Icon: TabIcon, match }) => (
            <Link key={label} href={href} aria-current={on(match) ? "page" : undefined} className="side-link ui-ring flex h-12 items-center gap-3 px-4 text-nav no-underline">
              <TabIcon size={22} active={on(match)} />
              {label}
            </Link>
          ))}
        </nav>
        {user && (
          <div className="mt-auto flex flex-col gap-3">
            <div className="v4-stat" data-kind="streak">
              <Icon name="flame" size={22} /> {t.profile.streakDays(streak)}
            </div>
            <Link href="/profile" className="ui-ring flex items-center gap-3 rounded-sm px-2 py-2 no-underline">
              <span className="h-11 w-11 flex-none overflow-hidden rounded-full bg-cyan">
                <TutorPortrait id={user.characterId} pose="idle" frame="face" className="h-11 w-11" alt="" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-head text-nav font-semibold">{user.nickname}</span>
                <span className="block text-caption font-bold text-mut">{t.common.grade(user.grade)}</span>
              </span>
            </Link>
          </div>
        )}
      </aside>

      <Main className={`page-clip min-w-0 flex-1 ${hideTabs ? "" : "pb-dock-safe md:pb-0"}`}>
        <div key={path} className={`page-in ${spec.wide ? "w-full" : "mx-auto w-full max-w-[760px]"}`}>
          {children}
        </div>
      </Main>

      {!hideTabs && (
        <nav ref={bar} aria-label={t.nav.main} className="dock select-none md:hidden" data-testid="tabbar">
          {tabs.map(({ href, label, Icon: TabIcon, match }) => {
            const active = on(match);
            return (
              <Link key={label} href={href} aria-current={active ? "page" : undefined} title={active ? undefined : label} className="ui-ring">
                <TabIcon size={active ? 22 : 23} active={active} />
                {/* the label shows in the active pill; inactive circles keep it for screen readers */}
                <span className={active ? undefined : "sr-only"}>{label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

"use client";
// App chrome, mounted ONCE in the root layout (src/app/layout.tsx) so switching tabs never remounts or flashes it.
// Design v4 (v3ds.py tabs()): a full-width 5-tab bar on phones — Dunyo · Darslar · O'yinlar · Ustoz · Profil — white with a
// 2 px top line, the active tab a brand-soft pill with a brand-ring border; navy on the games hub. A sidebar on
// tablet/desktop. Which routes get which chrome: shellRoutes.ts (pure, tested). Pages render only their content.
// Safe areas: the bar pads itself by env(safe-area-inset-bottom/left/right) (globals.css .tabbar).
// No white flash: html/body carry the route's ground colour (html[data-ground], set here before paint) — white, or navy
// on the games hub — so overscroll and the gap under a short page always match the screen.
// Bottom padding: ONE rule for every page — the tab bar's real height (measured, so safe-area insets and Android text
// zoom are included) + 16 px, exposed as --tabbar-h (pb-tabbar). Pages add no padding of their own for it.
// Also: the one <Toaster/>, and the in-app navigator for plain code (src/lib/client/navigate.ts).
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { t } from "@/i18n/uz";
import { useMe } from "@/lib/client/me";
import { setAppNavigator } from "@/lib/client/navigate";
import { Icon, Logo, type IconName } from "./icons";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { Toaster } from "./Toast";
import SystemOverlay from "@/components/screens/SystemOverlay";
import { brand } from "@/config/brand";
import { groundFor, shellFor, tabActive, type ShellSpec } from "./shellRoutes";
import { applyGround } from "@/lib/client/ground";
import { notePath } from "@/lib/client/history";
import { useStreak } from "@/components/screens/useStreak";

const tabIcon = (name: IconName) => {
  const TabIcon = ({ size = 24 }: { size?: number }) => <Icon name={name} size={size} strokeWidth={2.6} />;
  TabIcon.displayName = `TabIcon(${name})`;
  return TabIcon;
};

export const TABS = [
  { href: "/home", label: t.tabs.world, Icon: tabIcon("home"), match: ["/home"] },
  // a subject's topics (/fan/*) and its topic towers (/tower/*) are lessons
  // Darslar opens the current subject's units (v4 Subject); its towns, unit paths, lessons and practice light it too
  { href: "/fan/matematika", label: t.tabs.lessons, Icon: tabIcon("map"), match: ["/towns", "/town", "/tower", "/fan", "/map", "/roadmap", "/lesson", "/practice", "/review"] },
  { href: "/games", label: t.games.tab, Icon: tabIcon("game"), match: ["/games"] },
  { href: "/tutors", label: t.tabs.tutor, Icon: tabIcon("hero"), match: ["/tutors"] },
  { href: "/profile", label: t.tabs.profile, Icon: tabIcon("user"), match: ["/profile", "/settings", "/progress", "/rewards", "/qulaylik", "/parent"] },
];

// useLayoutEffect on the client (sets the ground before paint), a no-op on the server
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function TabShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const router = useRouter();
  useEffect(() => setAppNavigator((href) => router.push(href)), [router]);
  const spec = shellFor(path);
  // the route's ground on <html> (globals.css html[data-ground]) + the status-bar colour: navy on the games hub,
  // grey on Settings, white everywhere else (shellRoutes.groundFor)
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
    <div className={`min-h-dvh md:flex ${spec.navy ? "bg-navy md:bg-ground-2" : "bg-ground md:bg-ground-2"}`}>
      <aside className="sticky top-0 hidden h-dvh w-[232px] flex-none flex-col gap-2 bg-card px-4 py-6 shadow-sidebar md:flex">
        <Link href="/home" className="mb-4 px-2 no-underline" aria-label={brand.name}>
          <Logo size={34} />
        </Link>
        <nav aria-label={t.nav.main} className="flex flex-col gap-1">
          {TABS.map(({ href, label, Icon: TabIcon, match }) => (
            <Link key={href} href={href} aria-current={on(match) ? "page" : undefined} className="side-link ui-ring flex h-12 items-center gap-3 rounded-sm px-3 text-nav font-black no-underline">
              <TabIcon size={22} />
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
              <span className="h-11 w-11 flex-none overflow-hidden rounded-full bg-ground-2">
                <TutorPortrait id={user.characterId} pose="idle" frame="face" className="h-11 w-11" alt="" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-nav font-black">{user.nickname}</span>
                <span className="block text-caption font-bold text-mut">{t.common.grade(user.grade)}</span>
              </span>
            </Link>
          </div>
        )}
      </aside>

      <main className={`min-w-0 flex-1 ${hideTabs ? "" : "pb-tabbar md:pb-0"}`}>
        <div key={path} className={`page-in ${spec.wide ? "w-full" : "mx-auto w-full max-w-[760px]"}`}>
          {children}
        </div>
      </main>

      {!hideTabs && (
        <nav ref={bar} aria-label={t.nav.main} className={`tabbar ${spec.navy ? "navy" : ""} fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 gap-1 select-none md:hidden`} data-testid="tabbar">
          {TABS.map(({ href, label, Icon: TabIcon, match }) => (
            <Link key={href} href={href} aria-current={on(match) ? "page" : undefined} className="group ui-ring flex min-w-0 rounded-tabbar no-underline">
              <span className="tab-pill flex h-tab w-full min-w-0 flex-col items-center justify-center gap-px leading-tight whitespace-nowrap transition-transform duration-100">
                <TabIcon size={24} />
                {label}
              </span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

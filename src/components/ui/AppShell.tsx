// The app chrome (sidebar, tab bar, Toaster) now lives in <TabShell>, mounted ONCE in the root layout and chosen per
// route by shellRoutes.ts — so pages no longer wrap themselves. `AppShell` stays as a no-op wrapper only so branches that
// still write <AppShell wide hideTabs> compile; new code should not use it.
import Link from "next/link";
import { t } from "@/i18n/uz";

/** @deprecated no-op: the chrome comes from TabShell (root layout). `wide` / `hideTabs` are decided by the route. */
export default function AppShell({ children }: { children: React.ReactNode; wide?: boolean; hideTabs?: boolean }) {
  return <>{children}</>;
}

/** Screen header used on inner pages (v2): a round white back button · the title, left-aligned · right slot. */
export function ScreenTop({ title, back = "/home", right }: { title: string; back?: string | null; right?: React.ReactNode }) {
  return (
    <div className="flex min-h-[64px] items-center gap-3 px-4 pt-4 md:px-2 md:pt-6">
      {back && (
        <Link href={back} aria-label={t.nav.back} title={t.nav.back} className="icon-btn flex-none rounded-full bg-white shadow-[var(--shadow-1)]">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      )}
      <h1 className="m-0 min-w-0 flex-1 text-[28px] leading-tight font-extrabold">{title}</h1>
      {right && <div className="flex flex-none justify-end">{right}</div>}
    </div>
  );
}

// The app chrome (sidebar, tab bar, Toaster) now lives in <TabShell>, mounted ONCE in the root layout and chosen per
// route by shellRoutes.ts — so pages no longer wrap themselves. `AppShell` stays as a no-op wrapper only so branches that
// still write <AppShell wide hideTabs> compile; new code should not use it.
import Link from "next/link";
import { t } from "@/i18n/uz";

/** @deprecated no-op: the chrome comes from TabShell (root layout). `wide` / `hideTabs` are decided by the route. */
export default function AppShell({ children }: { children: React.ReactNode; wide?: boolean; hideTabs?: boolean }) {
  return <>{children}</>;
}

/** Screen header used on inner pages (v4 Settings / Subject): a plain back icon · the title, left-aligned · right slot,
 *  2 px bottom line. New screens can use ui/v4 ScreenHeader (same look, plus a subtitle). */
export function ScreenTop({ title, back = "/home", right }: { title: string; back?: string | null; right?: React.ReactNode }) {
  return (
    <div className="v4-header">
      {back && (
        <Link href={back} aria-label={t.nav.back} title={t.nav.back} className="v2-exit plain ui-ring flex-none no-underline">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      )}
      <h1 className={`m-0 min-w-0 flex-1 text-[20px] leading-tight font-black ${back ? "" : "pl-1.5"}`}>{title}</h1>
      {right && <div className="flex flex-none justify-end">{right}</div>}
    </div>
  );
}

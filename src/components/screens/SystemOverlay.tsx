"use client";
// Global system states, mounted once in TabShell: the Offline screen when the device goes offline (dismissable —
// cached lessons still work), and the Update screen when checkForUpdate() (a To2-native stub) reports a
// newer build. Both are full-screen overlays above the route; neither shows on dev pages.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { checkForUpdate } from "@/lib/client/device";
import { useMe } from "@/lib/client/me";
import { toast } from "@/components/ui/Toast";
import { OfflineScreen, UpdateScreen } from "./System";
import { sx } from "@/i18n/uz-screens";

export default function SystemOverlay() {
  const path = usePathname() ?? "";
  const tutor = useMe((s) => s.user?.characterId);
  const [offline, setOffline] = useState(false);
  const [update, setUpdate] = useState<{ version: string; url?: string } | null>(null);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    if (typeof navigator !== "undefined" && navigator.onLine === false) setOffline(true);
    void checkForUpdate().then(setUpdate, () => {});
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (path.startsWith("/dev/")) return null;
  const layer = "fixed inset-0 z-[60] overflow-auto scroll-contain bg-ground";
  if (update)
    return (
      <div className={layer} role="dialog" aria-modal="true" aria-label={sx.system.updateTitle}>
        <UpdateScreen tutorId={tutor} update={{ label: sx.system.update, onClick: () => (update.url ? window.open(update.url, "_blank", "noopener") : window.location.reload()) }} />
      </div>
    );
  if (offline)
    return (
      <div className={layer} role="dialog" aria-modal="true" aria-label={sx.system.offlineTitle}>
        <OfflineScreen
          lessons={{ label: sx.system.offlineLessons, onClick: () => setOffline(false), href: undefined }}
          retry={{ label: sx.system.retry, onClick: () => (navigator.onLine ? setOffline(false) : toast(sx.system.offlineTitle)) }}
        />
      </div>
    );
  return null;
}

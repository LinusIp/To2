"use client";
import { useEffect } from "react";
import { useMe } from "@/lib/client/me";
import { MainButton } from "@/components/ui/Button";
import { ArrowIcon } from "@/components/ui/icons";
import { ui } from "@/i18n/uz-ui";

/** The welcome screen's ONE green button: "Boshlash" (new → onboarding) / "Davom etish" (returning → home).
 *  No "Hisobim bor — kirish" link: the app is guest-only (user decision, 30 Nov). */
export default function SplashCta() {
  const { user, load } = useMe();
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <MainButton href={user ? "/home" : "/onboarding"} icon={<ArrowIcon size={22} />} data-testid="splash-cta">
      {user ? ui.home.cont : ui.home.start}
    </MainButton>
  );
}

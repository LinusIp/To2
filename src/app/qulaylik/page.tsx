"use client";
// "Qulaylik" (Buddy UI v2, docs/mockups/v2/13-qulaylik.png): back · title, the quick settings card, the 4 profile
// cards, the device-only note — one screen. "Alohida sozlamalar" opens below (disclosure); the Namuna card appears
// once a profile is on. Offered once right after onboarding (?next=/diagnostic|/home) and reachable any time from
// Profil → Sozlamalar → Qulaylik (?next=/settings). Settings logic: src/lib/a11y/* (presentation only here).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { useA11y } from "@/lib/a11y/settings";
import { DeviceOnlyNote, OptionsDisclosure, PresetCards, QuickSettings } from "@/components/a11y/QulaylikPanel";
import { ScreenTop } from "@/components/ui/AppShell";
import { MainButton } from "@/components/ui/Button";
import { ui } from "@/i18n/uz-ui";

const SAFE_NEXT = new Set(["/diagnostic", "/home", "/settings"]);

export default function QulaylikPage() {
  const router = useRouter();
  const [next, setNext] = useState("/home");
  const any = useA11y((s) => s.presets.length > 0);
  useEffect(() => {
    useA11y.getState().hydrate();
    const n = new URLSearchParams(window.location.search).get("next") ?? "/home";
    setNext(SAFE_NEXT.has(n) || /^\/lesson\/[\w-]+$/.test(n) ? n : "/home");
  }, []);
  const go = () => {
    useA11y.getState().set({ asked: true });
    router.push(next);
  };
  const fromSettings = next === "/settings";
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col bg-paper pb-safe">
      <ScreenTop title={ui.v2.qulaylik} back={fromSettings ? "/settings" : "/home"} />
      <div className="flex flex-1 flex-col gap-stack px-gutter pb-gutter">
        <QuickSettings />
        <PresetCards sample="when-on" />
        <DeviceOnlyNote />
        <OptionsDisclosure />
        {/* the one main button: back into the onboarding flow (from Sozlamalar, the back button is enough) */}
        {!fromSettings && (
          <div className="mt-auto">
            <MainButton onClick={go} data-testid="a11y-continue">
              {any ? t.a11y.done : t.a11y.allGood}
            </MainButton>
          </div>
        )}
      </div>
    </main>
  );
}

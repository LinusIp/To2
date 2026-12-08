"use client";
// "/" (design v4 Splash + Welcome). The blue splash shows while the learner loads (at least SPLASH_MS, so it never
// blinks): a returning learner goes straight to /home, a new visitor gets Welcome — the world of subject islands, the
// wordmark, one line, and the ONE green "Boshlash". The splash paints html/body + the status bar brand blue while it
// shows (no white flash), then hands the ground back to white. ?splash=hold keeps it (screenshots).
// Under it a quiet "Menda hisob bor" link → /kirish (accounts, docs/plan/registration/plan.md); new learners still start
// as guests, so the main button stays "Boshlash". Hidden while accounts are off (production without an email provider).
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GhostButton, MainButton } from "@/components/ui/Button";
import { ax } from "@/i18n/uz-auth";
import { accountsOn } from "@/lib/client/auth";
import { applyGround } from "@/lib/client/ground";
import { useMe } from "@/lib/client/me";
import { brand } from "@/config/brand";
import { sx } from "@/i18n/uz-screens";
import { t } from "@/i18n/uz";
import { WORLD_MAP } from "./art";
import { waveFull } from "./Frame";
import { Main } from "@/components/ui/Landmark";

const SPLASH_MS = 900;

export default function Start() {
  const router = useRouter();
  const load = useMe((s) => s.load);
  const [phase, setPhase] = useState<"splash" | "welcome">("splash");
  const [canLogIn, setCanLogIn] = useState(false);

  useEffect(() => {
    const hold = new URLSearchParams(window.location.search).get("splash") === "hold";
    applyGround("brand");
    let alive = true;
    const min = new Promise((r) => setTimeout(r, SPLASH_MS));
    // the account config is read during the splash, so «Menda hisob bor» doesn't pop in after Welcome shows
    void Promise.all([load(), min, accountsOn()]).then(([u, , on]) => {
      if (!alive || hold) return;
      if (u) router.replace("/home");
      else {
        setCanLogIn(on);
        applyGround("white");
        setPhase("welcome");
      }
    });
    return () => {
      alive = false;
      applyGround("white");
    };
  }, [load, router]);

  if (phase === "splash") return <Splash />;
  return <Welcome canLogIn={canLogIn} />;
}

export function Splash() {
  return (
    <Main className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-brand px-8 text-center text-white" data-testid="splash" aria-busy="true">
      {/* the mockup's full-body wave, 190 px wide (600×800 art → 253 px tall) */}
      <img src={waveFull("ziyo")} alt="" width={190} height={253} className="v4s-float h-auto w-[190px]" />
      {/* the screen's one h1 (Splash replaces Welcome, never shows with it) */}
      <h1 className="m-0 mt-[18px] text-[56px] leading-none font-black tracking-tight lowercase">{brand.name}</h1>
      <p className="m-0 mt-4 text-[17px] font-extrabold text-white">{sx.splash.tagline}</p>
      <div className="absolute bottom-[calc(72px+env(safe-area-inset-bottom))] h-1.5 w-[90px] overflow-hidden rounded-pill bg-white/30" role="progressbar" aria-label={sx.splash.loading}>
        <span className="block h-full w-1/2 rounded-pill bg-white" />
      </div>
    </Main>
  );
}

function Welcome({ canLogIn }: { canLogIn: boolean }) {
  return (
    <Main className="flex min-h-dvh flex-col bg-sky md:flex-row" data-testid="welcome">
      <div className="relative h-[56dvh] min-h-[340px] overflow-hidden md:h-auto md:min-h-dvh md:flex-1">
        <img src={WORLD_MAP} alt={sx.welcome.art(brand.name)} width={780} height={1170} className="absolute inset-x-0 top-0 h-auto w-full md:h-full md:object-cover" />
        {/* the mockup's small full-body Lola standing on the islands: a box the size of the map (390×585 on a phone), the
            tutor 132 px tall at (208, 214) of the mockup's map, which sits 40 px higher → (53 %, 43 %) of the map */}
        <div className="absolute inset-x-0 top-0 aspect-[2/3] md:inset-0 md:aspect-auto" aria-hidden>
          <img src={waveFull("lola")} alt="" width={99} height={132} className="v4s-float absolute top-[43.4%] left-[53.3%] h-[22.6%] max-h-[200px] w-auto" />
        </div>
      </div>
      <section className="relative z-10 -mt-7 flex flex-1 flex-col rounded-t-[28px] bg-ground px-6 pt-7 pb-[max(28px,calc(12px+env(safe-area-inset-bottom)))] md:mt-0 md:max-w-md md:justify-center md:rounded-none md:px-10">
        <div className="text-[40px] leading-none font-black tracking-tight text-brand lowercase">{brand.name}</div>
        <h1 className="m-0 mt-4 text-[24px] leading-tight font-black">{sx.welcome.title}</h1>
        <p className="m-0 mt-2.5 text-[16px] leading-normal font-bold text-mut">{sx.welcome.text}</p>
        <div className="mt-auto flex flex-col gap-3 pt-6 md:mt-8">
          <MainButton href="/onboarding" data-testid="splash-cta">
            {sx.welcome.start}
          </MainButton>
          {canLogIn && (
            <GhostButton href="/kirish?next=/home" data-testid="splash-login">
              {ax.welcomeLogin}
            </GhostButton>
          )}
          <Link href="/maxfiylik" className="ui-ring mx-auto inline-flex min-h-tap items-center px-2 text-[13px] font-extrabold text-mut underline">
            {t.landing.privacy}
          </Link>
        </div>
      </section>
    </Main>
  );
}

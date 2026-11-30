import Link from "next/link";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { brand } from "@/config/brand";
import { CHARACTERS } from "@/config/characters";
import TutorPortrait from "@/components/characters/TutorPortrait";
import SplashCta from "@/components/landing/SplashCta";
import LandingBoard from "@/components/landing/LandingBoard";
import WelcomeArt from "@/components/landing/WelcomeArt";
import { Card, CardHeader, IconTile } from "@/components/ui/Card";
import { GhostButton } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Chip";

// subject accent tokens (globals.css): math blue · biology green · physics orange · chemistry purple
const PILLAR_COLORS = ["var(--color-subj-math)", "var(--color-subj-biology)", "var(--color-subj-physics)", "var(--color-subj-chemistry)"];

export default function Landing() {
  return (
    <main className="bg-paper">
      {/* 1 · welcome (Buddy UI v2, docs/mockups/v2/1-xush-kelibsiz.png): flat SVG illustration, title, ONE green CTA.
          Qulaylik is reached from Profil; no "Hisobim bor" link (guest-only app) — user decisions, 30 Nov. */}
      <section className="flex min-h-dvh flex-col bg-paper md:flex-row md:items-stretch">
        <div className="h-[56dvh] min-h-80 md:h-auto md:min-h-dvh md:flex-1">
          <WelcomeArt />
        </div>
        {/* bottom room = where the mockup's (dropped) account link sat, so the CTA keeps its mockup height */}
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-6 pb-[calc(var(--spacing-tile)+env(safe-area-inset-bottom))] md:justify-center md:px-10">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2 w-6 rounded-pill bg-ink" />
            <span className="h-2 w-2 rounded-pill bg-edge" />
            <span className="h-2 w-2 rounded-pill bg-edge" />
          </div>
          <h1 className="m-0 mt-4 font-head text-display leading-none font-black tracking-tight">
            {ui.home.welcomeTitle1}
            <br />
            {ui.home.welcomeTitle2}
          </h1>
          <p className="t-body m-0 mt-4 text-mut">{ui.home.welcomeText}</p>
          <div className="mt-auto pt-section md:mt-0">
            <SplashCta />
          </div>
        </div>
      </section>

      {/* 2 · what it does (task #3 in its own words) */}
      <section className="mx-auto max-w-5xl px-5 py-12">
        {/* the kicker is a long sentence: let the pill wrap (Pill is nowrap + 40 px by default) so the page never scrolls sideways */}
        <Pill className="mb-3 h-auto max-w-full py-2 leading-snug whitespace-normal">{t.landing.kicker}</Pill>
        <h2 className="t-h1 m-0 mb-6 md:t-display">{t.landing.title}</h2>
        <div className="grid gap-4 md:grid-cols-[1.1fr_1fr] md:items-center">
          <div className="stagger grid gap-4 sm:grid-cols-2">
            {t.landing.pillars.map((p, i) => (
              <Card key={p.title} className="p-4">
                <IconTile color={PILLAR_COLORS[i]} className="mb-3 t-h3">
                  {i + 1}
                </IconTile>
                <h3 className="t-h3 m-0">{p.title}</h3>
                <p className="t-small mt-1 mb-0 text-mut">{p.body}</p>
              </Card>
            ))}
          </div>
          <Card tone="line" className="overflow-hidden p-2">
            <div className="aspect-[1000/625] overflow-hidden rounded-sm bg-chalkboard">
              <LandingBoard />
            </div>
          </Card>
        </div>
      </section>

      {/* 3 · tutors */}
      <section className="bg-paper-2 py-12">
        <div className="mx-auto max-w-5xl px-5">
          <h2 className="t-h1 m-0 mb-5">{t.landing.charactersTitle}</h2>
          <div className="no-scrollbar stagger -mx-5 flex gap-4 overflow-x-auto px-5 pt-1 pb-3" tabIndex={0} role="region" aria-label={t.landing.charactersTitle}>
            {CHARACTERS.map((c) => (
              <Card key={c.id} className="relative flex h-52 w-40 flex-none flex-col items-center justify-end overflow-hidden bg-soft!">
                <TutorPortrait id={c.id} pose="sig" frame="half" alt={c.name} className="absolute top-0 left-1/2 h-40 w-40 -translate-x-1/2" style={c.status === "soon" ? { opacity: 0.5 } : undefined} />
                <div className="relative w-full bg-linear-to-t from-card from-60% to-transparent px-2 pt-6 pb-3 text-center">
                  <b className="block font-head text-body font-black">{c.name}</b>
                  <span className="t-caption text-mut">{c.status === "soon" ? t.tutors.soon : c.tag}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 4 · parents & schools */}
      <section className="mx-auto max-w-5xl px-5 py-12">
        <h2 className="t-h1 m-0 mb-5">{t.landing.forWhoTitle}</h2>
        <div className="stagger grid gap-4 md:grid-cols-2">
          {t.landing.forWho.map((f, i) => (
            <Card key={f.title} className="overflow-hidden">
              <CardHeader color={i === 0 ? "var(--color-subj-math)" : "var(--color-subj-chemistry)"} className="px-5 py-4">
                <h3 className="t-h2 m-0">{f.title}</h3>
              </CardHeader>
              <div className="px-5 pt-3 pb-5">
                <p className="t-body mt-0 mb-3 text-mut">{f.body}</p>
                {i === 1 && <GhostButton href="/teacher">{t.teacher.title} →</GhostButton>}
              </div>
            </Card>
          ))}
        </div>
      </section>

      <footer className="bg-ink text-white">
        <div className="t-small mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-6">
          <span>
            {brand.name} · {t.landing.footer}
          </span>
          <Link href="/maxfiylik" className="ui-ring inline-flex min-h-tap items-center px-1 text-white underline">
            {t.landing.privacy}
          </Link>
        </div>
      </footer>
    </main>
  );
}

import Link from "next/link";
import { t } from "@/i18n/uz";
import { brand } from "@/config/brand";
import { CHARACTERS } from "@/config/characters";
import TutorPortrait from "@/components/characters/TutorPortrait";
import SplashCta from "@/components/landing/SplashCta";
import LandingBoard from "@/components/landing/LandingBoard";
import WelcomeArt from "@/components/landing/WelcomeArt";
import { ui } from "@/i18n/uz-ui";

// subject accent tokens (globals.css): math blue · biology green · physics orange · chemistry purple
const PILLAR_COLORS = ["var(--color-subj-math)", "var(--color-subj-biology)", "var(--color-subj-physics)", "var(--color-subj-chemistry)"];

export default function Landing() {
  return (
    <main className="bg-ph">
      {/* 1 · welcome (Buddy UI v2, docs/mockups/v2/1-xush-kelibsiz.png): flat SVG illustration + one green CTA */}
      <section className="flex min-h-dvh flex-col bg-paper md:flex-row md:items-stretch">
        <div className="h-[56dvh] min-h-[340px] md:h-auto md:min-h-dvh md:flex-1">
          <WelcomeArt />
        </div>
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col px-6 pt-6 pb-8 md:justify-center md:px-10">
          <div className="flex gap-1.5" aria-hidden>
            <span className="h-2 w-6 rounded-full bg-ink" />
            <span className="h-2 w-2 rounded-full bg-[#ddd3c4]" />
            <span className="h-2 w-2 rounded-full bg-[#ddd3c4]" />
          </div>
          <h1 className="m-0 mt-4 text-[32px] leading-[1.1] font-extrabold md:text-[44px]">
            {ui.v2.welcomeTitle1}
            <br />
            {ui.v2.welcomeTitle2}
          </h1>
          <p className="m-0 mt-3 text-[16px] leading-relaxed font-bold text-mut">{ui.v2.welcomeText}</p>
          <Link href="/qulaylik?next=/home" className="mt-4 inline-flex items-start gap-2 self-start rounded-2xl bg-white px-3.5 py-2 text-left text-[13px] leading-snug font-extrabold text-ink no-underline shadow-[var(--shadow-1)]" data-testid="a11y-badge">
            <span className="flex-none rounded-full bg-ink px-2 py-0.5 text-[11px] font-black text-white">{t.a11y.badge}</span>
            <span>{t.a11y.splash}</span>
          </Link>
          <div className="mt-auto pt-6">
            <SplashCta />
          </div>
        </div>
      </section>

      {/* 2 · what it does (task #3 in its own words) */}
      <section className="mx-auto max-w-[1100px] px-5 py-12">
        <div className="chip chip-soft mb-3">{t.landing.kicker}</div>
        <h2 className="t-h1 m-0 mb-6 md:text-[38px] md:leading-[44px]">{t.landing.title}</h2>
        <div className="grid gap-4 md:grid-cols-[1.1fr_1fr] md:items-center">
          <div className="stagger grid gap-4 sm:grid-cols-2">
            {t.landing.pillars.map((p, i) => (
              <div key={p.title} className="card card-press p-4">
                <span className="icon-tile mb-3 text-[20px]" style={{ ["--tile" as string]: PILLAR_COLORS[i] }} aria-hidden>
                  {i + 1}
                </span>
                <h3 className="t-h3 m-0">{p.title}</h3>
                <p className="t-small mt-1 mb-0 text-mut">{p.body}</p>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-[22px] border-[10px] border-[#7a4f2c] shadow-[0_12px_30px_rgba(31,54,120,.2)]">
            <div className="aspect-[1000/625] bg-chalkboard">
              <LandingBoard />
            </div>
          </div>
        </div>
      </section>

      {/* 3 · tutors */}
      <section className="bg-bg py-12">
        <div className="mx-auto max-w-[1100px] px-5">
          <h2 className="t-h1 m-0 mb-5">{t.landing.charactersTitle}</h2>
          <div className="no-scrollbar stagger -mx-5 flex gap-4 overflow-x-auto px-5 pt-1 pb-3" tabIndex={0} role="region" aria-label={t.landing.charactersTitle}>
            {CHARACTERS.map((c) => (
              <div key={c.id} className="card card-press relative flex h-[210px] w-[160px] flex-none flex-col items-center justify-end overflow-hidden" style={{ background: "#eef3ff" }}>
                <TutorPortrait id={c.id} pose="sig" frame="half" alt={c.name} className="absolute top-0 left-1/2 h-[160px] w-[160px] -translate-x-1/2" style={c.status === "soon" ? { opacity: 0.5 } : undefined} />
                <div className="relative w-full px-2 pt-6 pb-3 text-center" style={{ background: "linear-gradient(to top,#fff 62%,rgba(255,255,255,0))" }}>
                  <b className="block text-[16px] font-black">{c.name}</b>
                  <span className="t-caption text-mut">{c.status === "soon" ? t.tutors.soon : c.tag}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 · parents & schools */}
      <section className="mx-auto max-w-[1100px] px-5 py-12">
        <h2 className="t-h1 m-0 mb-5">{t.landing.forWhoTitle}</h2>
        <div className="stagger grid gap-4 md:grid-cols-2">
          {t.landing.forWho.map((f, i) => (
            <div key={f.title} className="card overflow-hidden">
              <div className="card-head px-5 py-4" style={{ ["--hd" as string]: i === 0 ? "var(--color-subj-math)" : "var(--color-subj-chemistry)" }}>
                <h3 className="t-h2 m-0">{f.title}</h3>
              </div>
              <div className="px-5 pt-3 pb-5">
                <p className="t-body mt-0 mb-3 text-mut">{f.body}</p>
                {i === 1 && (
                  <Link href="/teacher" className="btn btn-secondary">
                    {t.teacher.title} →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-ink text-white">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[14px] font-bold">
          <span>
            {brand.name} · {t.landing.footer}
          </span>
          <Link href="/maxfiylik" className="text-white underline">
            {t.landing.privacy}
          </Link>
        </div>
      </footer>
    </main>
  );
}

"use client";
// The two specimen frames for /dev/ui-v5/match. Copy is the mockup's, inline on purpose (a dev specimen, not a screen).
// Screen-specific layout (absolute positions, the hero label, the "Salom" block) is inline style taken from the mockup's
// stylesheet; every shared part is the real component. Two listed deviations show in the diff on purpose (contrast ≥ 4.5:1):
// the hero meta at 82 % ink (mockup 75 % = 4.43:1 on teal) and the topic meta on cyan / mint at 72 % (mockup 66 %).
import type { CSSProperties } from "react";
import { PrimaryButton } from "@/components/ui/Button";
import { BentoCard, IconChip, Stars } from "@/components/ui/Bento";
import { FilterPill, InfoPill } from "@/components/ui/Chip";
import { LetterAvatar, ScreenTitle, SectionHeader } from "@/components/ui/Header5";
import { ProgressTrack } from "@/components/ui/Progress";
import { Icon5, type Icon5Name } from "@/components/ui/icons5";

const FRAME: CSSProperties = { position: "relative", width: 390, height: 844, overflow: "hidden", isolation: "isolate", background: "var(--color-paper)", color: "var(--color-ink)" };
const abs = (s: CSSProperties): CSSProperties => ({ position: "absolute", ...s });

function Dock({ on }: { on: 0 | 1 }) {
  const tabs: { label: string; icon: Icon5Name; fill: Icon5Name }[] = [
    { label: "Dunyo", icon: "island", fill: "islandFill" },
    { label: "Darslar", icon: "book", fill: "bookFill" },
    { label: "Ustoz", icon: "board", fill: "boardFill" },
    { label: "Profil", icon: "userCircle", fill: "userCircleFill" },
  ];
  return (
    <nav className="dock" aria-label="Asosiy" data-match="dock" style={{ position: "absolute", left: 16, right: 16, bottom: 24, zIndex: 80 }}>
      {tabs.map((d, i) => (
        <a key={d.label} href="#" aria-current={i === on ? "page" : undefined} aria-label={i === on ? undefined : d.label}>
          <Icon5 name={i === on ? d.fill : d.icon} size={i === on ? 22 : 23} />
          {i === on && <span>{d.label}</span>}
        </a>
      ))}
    </nav>
  );
}

function Dunyo() {
  const isl = (src: string) => <img src={src} alt="" width={500} height={240} />;
  return (
    <section style={FRAME} aria-label="Dunyo" data-frame="dunyo">
      <header data-match="hi" style={abs({ top: 54, left: 16, right: 16, height: 52, display: "flex", alignItems: "center", gap: 12 })}>
        <LetterAvatar name="Mehmon" />
        <span>
          <b style={{ display: "block", fontFamily: "var(--font-head)", fontWeight: 600, fontSize: 19, lineHeight: 1.15, whiteSpace: "nowrap" }}>Salom, Mehmon!</b>
          <span style={{ fontSize: 13, fontWeight: 800, color: "var(--color-ink-2)" }}>
            <Icon5 name="flame" size={13} className="text-flame" style={{ display: "inline", verticalAlign: -1 }} /> 12 kunlik seriya
          </span>
        </span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <InfoPill data-match="xp" icon={<Icon5 name="bolt" size={18} className="text-gold" />}>1&#8239;031</InfoPill>
        </span>
      </header>
      <BentoCard tone="teal" aria-label="Bugungi dars" style={abs({ top: 122, left: 16, right: 16, height: 206, padding: "18px 20px" })} data-testid="hero">
        <span style={abs({ right: 18, top: 26, width: 150, height: 150, borderRadius: 75, background: "rgba(255, 255, 255, .22)" })} />
        <span style={{ display: "inline-flex", height: 28, alignItems: "center", gap: 6, padding: "0 11px", borderRadius: 14, background: "rgba(255, 255, 255, .45)", fontSize: 13, fontWeight: 900 }}>
          <Icon5 name="sparkle" size={13} />
          Bugungi dars · 6&nbsp;daqiqa
        </span>
        <h3 style={{ position: "relative", zIndex: 3, maxWidth: 196, margin: "12px 0 0", fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 29, lineHeight: 1.02, letterSpacing: "-.025em" }}>
          Uchburchak
          <br />
          yuzi
        </h3>
        <p style={{ position: "relative", zIndex: 3, maxWidth: 196, margin: "6px 0 0", fontSize: 13, fontWeight: 800, color: "rgba(22, 26, 25, .82)" }}>Geometriya · 3-dars</p>
        <PrimaryButton size="md" block={false} end="play" href="#" data-match="hero-btn" style={abs({ zIndex: 3, left: 16, bottom: 16 })}>
          Davom etish
        </PrimaryButton>
        <img src="/ui/v5/blokbek-wave.webp" width={418} height={407} alt="" style={abs({ right: -6, bottom: 0, height: 186, width: "auto", zIndex: 2 })} />
      </BentoCard>
      <section style={abs({ top: 346, left: 16, right: 16 })}>
        <SectionHeader title="Dunyolar" link="3 / 7 ochiq" href="#" />
        <div data-match="grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
          <BentoCard variant="subject" tone="cyan" icon="½" title="Matematika" meta="14% · Geometriya" href="#" art={isl("/ui/v5/island-math-card.webp")} />
          <BentoCard variant="subject" tone="sand" icon={<Icon5 name="atom" size={19} />} title="Fizika" meta="0% · Harakat" href="#" art={isl("/ui/v5/island-physics.webp")} />
          <BentoCard variant="subject" tone="mint" icon="Aa" title="Ingliz tili" meta="3% · Beta" href="#" art={isl("/ui/v5/island-english.webp")} />
          <BentoCard variant="subject" locked icon={<Icon5 name="flask" size={18} />} title="Kimyo" meta="Tez orada" art={isl("/ui/v5/island-chemistry.webp")} />
        </div>
      </section>
      <Dock on={0} />
    </section>
  );
}

function Darslar() {
  const topics: { tone: "mint" | "cyan" | "sand" | "teal-soft" | "sand-soft" | "mint-soft"; icon: React.ReactNode; name: string; stars: number; meta: string }[] = [
    { tone: "mint", icon: "123", name: "Natural sonlar", stars: 3, meta: "3/3" },
    { tone: "cyan", icon: <Icon5 name="divide" size={18} />, name: "Bo‘linish va EKUK/EKUB", stars: 2, meta: "2/3" },
    { tone: "sand", icon: <Icon5 name="pie" size={18} />, name: "Kasrlar", stars: 1, meta: "1/3" },
    { tone: "teal-soft", icon: "0,5", name: "O‘nli kasrlar", stars: 0, meta: "Yangi" },
    { tone: "sand-soft", icon: "%", name: "Foizlar", stars: 0, meta: "Yangi" },
    { tone: "mint-soft", icon: "−5", name: "Manfiy sonlar", stars: 0, meta: "Yangi" },
  ];
  return (
    <section style={FRAME} aria-label="Darslar" data-frame="darslar">
      <ScreenTitle
        className="absolute top-[54px] right-0 left-0"
        action={
          <button type="button" className="v5-pill" aria-label="Fan: Matematika. Almashtirish">
            <IconChip style={{ width: 26, height: 26, background: "var(--color-cyan)", fontSize: 12 }}>½</IconChip>
            Matematika
            <Icon5 name="caretDown" size={14} />
          </button>
        }
      >
        Darslar
      </ScreenTitle>
      <BentoCard tone="sand" aria-label="Joriy bo‘lim: Geometriya" style={abs({ top: 116, left: 16, right: 16, height: 158, padding: "18px 20px" })} data-testid="prog">
        <span style={{ fontSize: 13, fontWeight: 900, color: "rgba(22, 26, 25, .7)" }}>Joriy bo‘lim</span>
        <h3 style={{ margin: "2px 0 0", fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 24, letterSpacing: "-.02em", lineHeight: 1.35 }}>Geometriya</h3>
        <div className="t-big" style={{ marginTop: 4 }}>
          25<small style={{ fontSize: 22 }}>%</small>
        </div>
        <img src="/ui/v5/island-math-big.webp" width={846} height={730} alt="Matematika oroli" style={abs({ right: -6, top: 4, width: 152 })} />
        <ProgressTrack value={3} max={12} label="Geometriya" valueText="12 darsdan 3 tasi" count="3/12 dars" style={abs({ left: 20, right: 156, bottom: 20 })} />
      </BentoCard>
      <div data-match="filters" style={abs({ top: 290, left: 16, right: 0, display: "flex", gap: 8 })}>
        <FilterPill active count={10}>
          Hammasi
        </FilterPill>
        <FilterPill count={3}>Boshlangan</FilterPill>
        <FilterPill count={1}>Tugagan</FilterPill>
      </div>
      <div data-match="topics" style={abs({ top: 334, left: 16, right: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 })}>
        {topics.map((t) => (
          <BentoCard key={t.name} variant="topic" tone={t.tone} icon={t.icon} title={t.name} href="#" stars={<Stars value={t.stars} label={`${t.stars} / 3 yulduz`} />} meta={t.meta} />
        ))}
      </div>
      <Dock on={1} />
    </section>
  );
}

export default function Match({ frame }: { frame: "dunyo" | "darslar" }) {
  return frame === "darslar" ? <Darslar /> : <Dunyo />;
}

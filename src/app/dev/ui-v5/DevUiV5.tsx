"use client";
// The v5 gallery (see page.tsx). Sample copy is inline on purpose: this page is a dev-only specimen, not a screen.
import { useState } from "react";
import { color, text } from "@/config/tokens";
import { PrimaryButton, SmallButton } from "@/components/ui/Button";
import { ArrowCircle, BentoCard, IconChip, bentoTones } from "@/components/ui/Bento";
import { FilterPill, FilterRow, InfoPill } from "@/components/ui/Chip";
import { ProgressTrack } from "@/components/ui/Progress";
import { RoundButton } from "@/components/ui/RoundButton";
import { Icon5, ICON5_NAMES } from "@/components/ui/icons5";
import { MicIcon, SearchIcon, SpeakerIcon } from "@/components/ui/icons";
import { t } from "@/i18n/uz";

const SAMPLE = {
  subjects: [
    { glyph: "½", name: "Matematika", meta: "14% · Geometriya" },
    { glyph: "⚛", name: "Fizika", meta: "0% · Harakat" },
    { glyph: "Aa", name: "Ingliz tili", meta: "3% · Beta" },
    { glyph: "123", name: "Natural sonlar", meta: "3/3" },
    { glyph: "÷", name: "Bo‘linish va EKUK/EKUB", meta: "2/3" },
    { glyph: "%", name: "Foizlar", meta: "Yangi" },
  ],
  filters: [
    { label: "Hammasi", count: 10 },
    { label: "Boshlangan", count: 3 },
    { label: "Tugagan", count: 1 },
  ],
};

const SWATCHES = ["paper", "card", "ink", "ink-2", "mut", "line", "cyan", "teal", "mint", "sand", "cyan-soft", "teal-soft", "mint-soft", "sand-soft", "teal-ink", "flame", "gold"] as const;
const DARK = new Set(["ink", "ink-2", "mut", "teal-ink"]);
const TYPE = ["screen-title", "hero", "big", "section", "card-title", "body", "meta"] as const;

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex flex-col gap-3">
      <div className="v5-sec">
        <h2 id={`${id}-h`} className="v5-sec-title">
          {title}
        </h2>
      </div>
      {note && <p className="t-meta m-0 px-1 text-ink-2">{note}</p>}
      {children}
    </section>
  );
}

export default function DevUiV5() {
  const [filter, setFilter] = useState(0);
  const tones = bentoTones(SAMPLE.subjects.length, 2);
  return (
    <main className="mx-auto flex max-w-[420px] flex-col gap-8 bg-paper px-gutter pt-8 pb-40 text-ink">
      <header className="flex items-center justify-between">
        <h1 className="t-screen-title m-0">UI v5</h1>
        <RoundButton tone="line" icon={<SearchIcon size={20} />} label="Qidirish" onClick={() => undefined} />
      </header>

      <Section id="colors" title="Colours" note="Four card colours + soft tints. Text on colour is ink; white only on ink. No navy, no blue.">
        <div className="grid grid-cols-3 gap-2">
          {SWATCHES.map((k) => (
            <div key={k} className="flex h-20 flex-col justify-end rounded-[18px] p-2.5" style={{ background: color[k], boxShadow: "inset 0 0 0 1px var(--color-line)", color: DARK.has(k) ? color.white : color.ink }}>
              <b className="font-head text-[14px] font-semibold">{k}</b>
              <span className="text-[12px] font-extrabold">{color[k]}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="type" title="Type" note="Outfit (display) for titles, numbers, buttons, tabs · Nunito (text) for body and meta.">
        {TYPE.map((k) => (
          <div key={k} className="flex items-baseline justify-between gap-3">
            <span className={`t-${k}`}>{k === "big" ? "1 031" : k === "meta" ? "12 kunlik seriya" : "Uchburchak yuzi"}</span>
            <span className="t-meta text-mut">
              {k} {text[k]}
            </span>
          </div>
        ))}
      </Section>

      <Section id="buttons" title="Buttons" note="One black primary pill per view (56 px, teal end circle). Small pill 44 px. Press = scale 0.97.">
        <PrimaryButton onClick={() => undefined}>Boshlash</PrimaryButton>
        <PrimaryButton end="play" onClick={() => undefined}>
          Davom etish
        </PrimaryButton>
        <PrimaryButton end="none" onClick={() => undefined}>
          Saqlash
        </PrimaryButton>
        <div className="flex flex-wrap gap-2">
          <PrimaryButton block={false} end="play" onClick={() => undefined}>
            Davom etish
          </PrimaryButton>
          <PrimaryButton block={false} onClick={() => undefined} data-force="pressed">
            pressed
          </PrimaryButton>
          <PrimaryButton block={false} disabled>
            disabled
          </PrimaryButton>
        </div>
        <div className="force-ring flex flex-wrap gap-2">
          <PrimaryButton block={false} onClick={() => undefined} className="ui-ring" data-force="focus">
            focus
          </PrimaryButton>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SmallButton onClick={() => undefined}>Kirish</SmallButton>
          <SmallButton icon={<SpeakerIcon size={18} />} onClick={() => undefined}>
            Ovozini eshit
          </SmallButton>
          <SmallButton disabled>disabled</SmallButton>
        </div>
      </Section>

      <Section id="circles" title="Circles + chips" note="↗ 38 px ink (light on dark art) · icon chip 38 px white 78 % · header circles 44 px (line / ink).">
        <div className="flex flex-wrap items-center gap-3 rounded-card bg-mint p-4">
          <IconChip>½</IconChip>
          <IconChip>Aa</IconChip>
          <IconChip>
            <Icon5 name="sparkle" size={18} />
          </IconChip>
          <ArrowCircle />
          <ArrowCircle light />
          <ArrowCircle href="/home" label="Dunyo" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <IconChip size="sm">%</IconChip>
          <RoundButton tone="line" icon={<SearchIcon size={20} />} label="Qidirish" onClick={() => undefined} />
          <RoundButton tone="ink" icon={<MicIcon size={20} />} label="Gapirish" onClick={() => undefined} />
          <InfoPill icon={<Icon5 name="bolt" size={18} className="text-gold" />}>1&#8239;031</InfoPill>
        </div>
      </Section>

      <Section id="pills" title="Filter pills" note="40 px (44 px hit area); the active one is ink with white text. aria-pressed.">
        <FilterRow label="Darslar filtri">
          {SAMPLE.filters.map((f, i) => (
            <FilterPill key={f.label} active={filter === i} count={f.count} onClick={() => setFilter(i)}>
              {f.label}
            </FilterPill>
          ))}
        </FilterRow>
      </Section>

      <Section id="bento" title="Bento cards" note="r28, 14 px padding, icon chip + ↗. bentoTones(n, 2): cyan → mint → sand → teal-soft, neighbours never repeat.">
        <div className="grid grid-cols-2 gap-3">
          {SAMPLE.subjects.map((s, i) => (
            <BentoCard key={s.name} tone={tones[i]} icon={s.glyph} title={s.name} meta={s.meta} href="/fan/matematika" className="min-h-[150px]" />
          ))}
          <BentoCard tone="mint" icon="Aa" title="Ingliz tili" meta="3% · Beta" href="/home" className="min-h-[188px]" art={<img src="/ui/v5/island-english.webp" alt="" width={495} height={297} className="mt-2 -mb-6 ml-auto h-auto w-[86%]" />} />
          <BentoCard locked icon={<Icon5 name="sparkle" size={16} />} title="Kimyo" meta="Tez orada" className="min-h-[188px]" art={<img src="/ui/v5/island-chemistry.webp" alt="" width={445} height={227} className="mt-2 -mb-6 ml-auto h-auto w-[86%]" />} />
        </div>
        <BentoCard tone="teal" titleAs="h3" className="min-h-[200px]" aria-label="Bugungi dars">
          <InfoPill className="h-[30px] min-h-0 bg-white/70 px-2.5 text-[13px] shadow-none" icon={<Icon5 name="sparkle" size={13} />}>
            Bugungi dars · 6&nbsp;daqiqa
          </InfoPill>
          <p className="t-hero mt-3 mb-0">
            Uchburchak
            <br />
            yuzi
          </p>
          <p className="mt-1.5 mb-3 text-[13px] font-extrabold text-ink/75">Geometriya · 3-dars</p>
          <PrimaryButton block={false} end="play" href="/home">
            Davom etish
          </PrimaryButton>
        </BentoCard>
      </Section>

      <Section id="progress" title="Progress track" note="12 px, mint → teal fill (the only gradient), white knob ringed in teal; the count above its end.">
        <div className="rounded-card bg-sand p-5">
          <span className="t-meta text-ink/70">Joriy bo‘lim</span>
          <p className="t-h1 m-0">Geometriya</p>
          <div className="mt-1 flex items-end gap-4">
            <span className="t-big">
              25<small className="text-[22px]">%</small>
            </span>
            <ProgressTrack value={3} max={12} label="Geometriya" valueText="12 darsdan 3 tasi" count="3/12 dars" className="flex-1" />
          </div>
        </div>
        <ProgressTrack value={0} max={12} label="0" count="0/12" surface="paper" />
        <ProgressTrack value={12} max={12} label="12" count="12/12" surface="paper" />
      </Section>

      <Section id="icons" title="Icons (v5)" note="Filled Phosphor glyphs (MIT) from the mockups: <Icon5 name=… />.">
        <div className="flex flex-wrap gap-3">
          {ICON5_NAMES.map((n) => (
            <span key={n} className="flex w-[72px] flex-col items-center gap-1 rounded-[18px] bg-card p-2 shadow-[inset_0_0_0_1px_var(--color-line)]">
              <Icon5 name={n} size={22} />
              <span className="text-[11px] font-extrabold text-mut">{n}</span>
            </span>
          ))}
        </div>
      </Section>

      <Section id="dock" title="Dock" note="The real one is TabShell (fixed, phones only). This copy is static so it can be seen here.">
        <nav aria-label="Dock preview" className="dock" style={{ position: "relative", left: 0, right: 0, bottom: 0 }}>
          {[
            { label: t.tabs.world, icon: "islandFill" as const, on: true },
            { label: t.tabs.lessons, icon: "book" as const },
            { label: t.tabs.tutor, icon: "board" as const },
            { label: t.tabs.profile, icon: "userCircle" as const },
          ].map((d) => (
            <a key={d.label} href="#dock" aria-current={d.on ? "page" : undefined} className="ui-ring" title={d.on ? undefined : d.label}>
              <Icon5 name={d.icon} size={d.on ? 22 : 23} />
              <span className={d.on ? undefined : "sr-only"}>{d.label}</span>
            </a>
          ))}
        </nav>
      </Section>
    </main>
  );
}

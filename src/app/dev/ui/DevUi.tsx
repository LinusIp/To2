"use client";
// The /dev/ui gallery. States that need a pointer (hover / pressed / focus) are shown with data-force, which the
// primitives' CSS treats like the real pseudo-class. `?sheet=1` opens the bottom sheet (for screenshots).
import { useEffect, useState, type ReactNode } from "react";
import { color, legacyColor, font, text, typeScale, weight, space, radius, press, shadow, motion, answerBlocks } from "@/config/tokens";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { ChoiceTile, ChoiceTiles, type ChoiceState } from "@/components/ui/ChoiceTile";
import { Card, LinkCard } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Chip";
import { Hint } from "@/components/ui/Hint";
import { ExitButton } from "@/components/ui/ExitButton";
import { RoundButton } from "@/components/ui/RoundButton";
import { Switch } from "@/components/ui/Switch";
import { SegmentedControl } from "@/components/ui/Segmented";
import { ProgressBar } from "@/components/ui/Progress";
import { BottomSheet } from "@/components/ui/Sheet";
import * as Icons from "@/components/ui/icons";
import { BackIcon, BackspaceIcon, BusIcon, CheckLineIcon, FlameLineIcon, PlayIcon, ReplayIcon, SearchIcon, SoundIcon, TrophyLineIcon } from "@/components/ui/icons";

// sorted: SSR and the client enumerate a module namespace in different orders
const ICONS = Object.entries(Icons).filter(([n]) => n.endsWith("Icon")).sort(([a], [b]) => a.localeCompare(b)) as [string, (p: { size?: number }) => ReactNode][];

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-section scroll-mt-4" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="t-h2 m-0">
        {title}
      </h2>
      {note && <p className="t-small m-0 mt-1 text-mut">{note}</p>}
      <div className="mt-stack flex flex-col gap-stack">{children}</div>
    </section>
  );
}

function Row({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="v2-label mb-1.5">{label}</div>
      {children}
    </div>
  );
}

function Swatch({ name, value, cssVar }: { name: string; value: string; cssVar: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="h-10 w-10 flex-none rounded-[12px] border-2 border-line" style={{ background: `var(${cssVar})` }} aria-hidden />
      <span className="min-w-0">
        <span className="block truncate text-small font-black">{name}</span>
        <span className="block truncate text-caption text-mut">{value}</span>
      </span>
    </div>
  );
}

const STATES: { label: string; state?: ChoiceState; force?: string; disabled?: boolean }[] = [
  { label: "idle" },
  { label: "hover", force: "hover" },
  { label: "pressed", force: "pressed" },
  { label: "focus", force: "focus" },
  { label: "selected", state: "selected" },
  { label: "right", state: "right" },
  { label: "wrong (soft tan, 5.3:1)", state: "wrong" },
  { label: "disabled", disabled: true },
];

export default function DevUi() {
  const [sheet, setSheet] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [sw, setSw] = useState({ a: false, b: true });
  const [seg, setSeg] = useState("hand");
  const [seg3, setSeg3] = useState("125");
  const [sound, setSound] = useState(true);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("sheet") === "1") setSheet(true);
  }, []);
  const choices = ["3/8", "5/8", "1/2", "7/8"];
  const correct = 1;

  return (
    <main className="mx-auto min-h-dvh max-w-[390px] bg-paper px-gutter pt-gutter pb-safe">
      <h1 className="t-h1 m-0">Buddy v2 · UI kit</h1>
      <p className="t-small m-0 mt-1 text-mut">
        Tokens: <code>src/config/tokens.ts</code> = <code>@theme</code> in globals.css. Primitives: <code>src/components/ui</code>. Screens use only these.
      </p>
      <nav aria-label="Bo'limlar" className="mt-3 flex flex-wrap gap-2 text-label font-extrabold">
        {["colors", "type", "space", "radius", "shadow", "buttons", "choices", "cards", "pills", "hints", "exit", "round", "switch", "segmented", "progress", "sheet", "icons", "motion"].map((s) => (
          <a key={s} href={`#${s}`} className="ui-ring inline-flex min-h-tap items-center rounded-pill bg-card px-3 no-underline shadow-pill">
            {s}
          </a>
        ))}
      </nav>

      {/* ───────── tokens ───────── */}
      <Section id="colors" title="Colours" note="v2 palette (bg-*, text-*, border-* or var(--color-*)). No red error colour: wrong = soft tan.">
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          {Object.entries(color).map(([k, v]) => (
            <Swatch key={k} name={k} value={v} cssVar={`--color-${k}`} />
          ))}
        </div>
        <Row label="Answer blocks (index 0–3, fill + edge)">
          <div className="grid grid-cols-4 gap-2">
            {answerBlocks.map((b, i) => (
              <div key={b.name} className="text-center">
                {/* white on the lighter blocks only passes as LARGE text (≥ 3:1): 26 px / 900, like the real tiles */}
                <div className="grid h-14 place-items-center rounded-tile font-head text-choice font-black text-white" style={{ background: b.fill, boxShadow: `0 var(--press-lg) 0 ${b.edge}` }}>
                  {i}
                </div>
                <div className="mt-2 text-caption text-mut">{b.name}</div>
              </div>
            ))}
          </div>
        </Row>
        <details className="rounded-sm bg-card p-3">
          <summary className="cursor-pointer text-small font-black">v1 names kept as aliases ({Object.keys(legacyColor).length})</summary>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
            {Object.entries(legacyColor).map(([k, v]) => (
              <Swatch key={k} name={k} value={v} cssVar={`--color-${k}`} />
            ))}
          </div>
        </details>
      </Section>

      <Section id="type" title="Type" note="Outfit headings, Nunito body. Every size grows with the inclusive text scale.">
        {Object.entries(typeScale).map(([k, t]) => (
          <div key={k} className="flex items-baseline gap-3">
            <span className="w-16 flex-none text-caption text-mut">t-{k}</span>
            <span className={`t-${k} min-w-0`}>Kasrlarni qo&apos;shish</span>
          </div>
        ))}
        <Row label="Size tokens (text-*)">
          <div className="flex flex-col gap-1.5">
            {Object.entries(text).map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-3">
                <span className="w-24 flex-none text-caption text-mut">
                  {k} · {v}
                </span>
                <span className="min-w-0 truncate font-black" style={{ fontSize: `var(--text-${k})` }}>
                  1/8 + 4/8
                </span>
              </div>
            ))}
          </div>
        </Row>
        <Row label="Families + weights">
          {Object.entries(font).map(([k, v]) => (
            <div key={k} className="text-[20px]" style={{ fontFamily: v }}>
              {k}: Bugungi dars · 0123456789
            </div>
          ))}
          <div className="mt-1 flex gap-4 text-[18px]">
            {Object.entries(weight).map(([k, v]) => (
              <span key={k} style={{ fontWeight: Number(v) }}>
                {k} {v}
              </span>
            ))}
          </div>
        </Row>
      </Section>

      <Section id="space" title="Spacing" note="Named (p-gutter, gap-stack, min-h-tap…) + the Tailwind 4-px scale.">
        {Object.entries(space).map(([k, v]) => (
          <div key={k} className="flex items-center gap-3">
            <span className="w-24 flex-none text-caption text-mut">
              {k} · {v}
            </span>
            <span className="h-4 rounded-[4px] bg-tan" style={{ width: `var(--spacing-${k})` }} />
          </div>
        ))}
        <Row label="Press depth (the 3D bottom edge)">
          <div className="flex gap-4">
            {Object.entries(press).map(([k, v]) => (
              <span key={k} className="grid h-12 w-20 place-items-center rounded-tile bg-card text-label" style={{ boxShadow: `0 var(--press-${k}) 0 var(--color-edge)` }}>
                {k} · {v}
              </span>
            ))}
          </div>
        </Row>
      </Section>

      <Section id="radius" title="Radii">
        <div className="grid grid-cols-4 gap-3">
          {Object.entries(radius).map(([k, v]) => (
            <div key={k} className="text-center">
              <div className="h-16 border-2 border-tan bg-card" style={{ borderRadius: `var(--radius-${k})` }} />
              <div className="mt-1 text-caption text-mut">
                {k} · {v}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="shadow" title="Shadows" note="shadow-1/2 = cards; press-* = chunky 4–5 px edges; tabbar = the floating bar.">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5">
          {Object.keys(shadow).map((k) => (
            <div key={k} className="grid h-16 place-items-center rounded-sm bg-card text-label font-extrabold" style={{ boxShadow: `var(--shadow-${k})` }}>
              shadow-{k}
            </div>
          ))}
        </div>
        <div className="rounded-sm bg-navy p-3">
          <div className="grid h-14 place-items-center rounded-sm bg-navy-2 text-label font-extrabold text-white" style={{ boxShadow: "var(--shadow-tabbar-navy)" }}>
            shadow-tabbar-navy (on navy)
          </div>
        </div>
        <div className="text-caption text-mut">
          motion: {Object.entries(motion).map(([k, v]) => `${k} ${v}`).join(" · ")}
        </div>
      </Section>

      {/* ───────── primitives ───────── */}
      <Section id="buttons" title="MainButton · GhostButton" note="ONE green MainButton per screen. All ≥ 44 px, ink focus ring, press in.">
        {STATES.filter((s) => !s.state).map((s) => (
          <Row key={s.label} label={`MainButton · ${s.label}`}>
            <MainButton icon={<CheckLineIcon />} disabled={s.disabled} data-force={s.force}>
              Javobni tekshirish
            </MainButton>
          </Row>
        ))}
        <Row label="MainButton · tone red (Qizil avtobus only) · as a link · content width">
          <div className="flex flex-col gap-stack">
            <MainButton tone="red">Avtobusga chiqarish</MainButton>
            <MainButton href="/games" icon={<PlayIcon />}>
              O&apos;yinlarga (link)
            </MainButton>
            <MainButton block={false}>Boshlash</MainButton>
          </div>
        </Row>
        <Row label="GhostButton · idle · hover · pressed · focus · disabled · block">
          <div className="flex flex-wrap gap-3">
            {STATES.filter((s) => !s.state).map((s) => (
              <GhostButton key={s.label} disabled={s.disabled} data-force={s.force}>
                {s.label}
              </GhostButton>
            ))}
            <GhostButton block icon={<TrophyLineIcon />}>
              Yana o&apos;ynash
            </GhostButton>
          </div>
        </Row>
      </Section>

      <Section id="choices" title="ChoiceTile" note="variant block (×4 colours, ≥ 64 px) or card (white). Keys 1–4 (not while typing or while a sheet is open). Wrong is a soft tan tile with readable text, never red.">
        <Row label="block · the 4 colours (idle)">
          <div className="grid grid-cols-2 gap-stack">
            {choices.map((c, i) => (
              <ChoiceTile key={c} index={i}>
                {c}
              </ChoiceTile>
            ))}
          </div>
        </Row>
        <Row label="block · every state">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6">
            {STATES.map((s, i) => (
              <div key={s.label}>
                <ChoiceTile index={i % 4} state={s.state} disabled={s.disabled} data-force={s.force} selectable={s.state === "selected"} className="w-full">
                  {choices[i % 4]}
                </ChoiceTile>
                <div className="mt-1.5 text-center text-caption text-mut">{s.label}</div>
              </div>
            ))}
          </div>
        </Row>
        <Row label="card · every state">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6">
            {STATES.map((s, i) => (
              <div key={s.label}>
                <ChoiceTile variant="card" index={i % 4} state={s.state} disabled={s.disabled} data-force={s.force} selectable className="w-full">
                  {[16, 18, 20, 45][i % 4]}
                </ChoiceTile>
                <div className="mt-1.5 text-center text-caption text-mut">{s.label}</div>
              </div>
            ))}
          </div>
        </Row>
        <Row label="live: tap or press 1–4 (blocks answer at once)">
          <ChoiceTiles count={4} onPick={setPicked} disabled={picked != null}>
            {choices.map((c, i) => (
              <ChoiceTile key={c} index={i} disabled={picked != null} state={picked == null ? "idle" : i === correct ? "right" : i === picked ? "wrong" : "idle"} onClick={() => setPicked(i)}>
                {c}
              </ChoiceTile>
            ))}
          </ChoiceTiles>
          {picked != null && (
            <Hint tone={picked === correct ? "tip" : "soft"} live className="mt-3">
              {picked === correct ? "Zo'r! To'g'ri blok." : "Bu blok emas — maxrajlar bir xil, suratlarni qo'shamiz."}{" "}
              <button type="button" className="ui-ring underline" onClick={() => setPicked(null)}>
                Qayta
              </button>
            </Hint>
          )}
        </Row>
        <Row label="live: cards — select, then check">
          <ChoiceTiles count={4} onPick={setSel}>
            {[16, 18, 20, 45].map((n, i) => (
              <ChoiceTile key={n} variant="card" index={i} selectable state={sel === i ? "selected" : "idle"} onClick={() => setSel(i)}>
                {n}
              </ChoiceTile>
            ))}
          </ChoiceTiles>
        </Row>
      </Section>

      <Section id="cards" title="Card" note="tone white (default) · line · navy; LinkCard = a whole tappable card.">
        <Card className="p-4">white card · shadow-1 · r24</Card>
        <Card tone="line" className="p-4">
          line card · 2 px line + 5 px edge
        </Card>
        <Card tone="navy" className="p-4">
          navy card (games hub)
        </Card>
        <LinkCard href="/games" className="block p-4">
          LinkCard → /games (hover lifts, press sinks)
        </LinkCard>
      </Section>

      <Section id="pills" title="Pill" note="Information, not a button (40 px). tone warm = streak / timer.">
        <div className="flex flex-wrap gap-2 rounded-sm bg-navy p-3">
          <Pill icon={<TrophyLineIcon />}>6-qavat</Pill>
          <Pill tone="warm" icon={<FlameLineIcon />} srLabel="3 ta ketma-ket">
            x3
          </Pill>
          <Pill>3 / 8</Pill>
          <Pill tone="red" icon={<BusIcon />}>
            4 / 8
          </Pill>
          <Pill tone="green" icon={<CheckLineIcon />}>
            3 juft
          </Pill>
        </div>
      </Section>

      <Section id="hints" title="Hint" note="tip = goal / praise · soft = after a miss · plain = quiet line. `live` reads it out.">
        <Hint tone="tip">5 qadamdan keyin sport zali quriladi!</Hint>
        <Hint tone="soft">Maxrajlar bir xil — faqat suratlarni qo&apos;sh.</Hint>
        <Hint tone="plain">Xato bo&apos;lsa, blok qulaydi — qayta urinib ko&apos;r.</Hint>
      </Section>

      <Section id="exit" title="ExitButton" note="Round ✕, 48 px, top-left of games / full-screen flows. ring=gold on dark panels.">
        <div className="flex flex-wrap items-center gap-4 rounded-sm bg-tan-soft p-4">
          {STATES.filter((s) => !s.state && !s.disabled).map((s) => (
            <div key={s.label} className="text-center">
              <ExitButton onClick={() => undefined} data-force={s.force} />
              <div className="mt-1.5 text-caption text-mut">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 rounded-sm bg-navy p-4">
          <ExitButton onClick={() => undefined} ring="gold" />
          <ExitButton onClick={() => undefined} ring="gold" data-force="focus" />
          <span className="text-label font-extrabold text-navy-ink">on navy · idle / focus (gold ring)</span>
        </div>
      </Section>

      <Section id="round" title="RoundButton" note="48 px round white button with any icon (back, search, replay, sound). pressed = a toggle (aria-pressed).">
        <div className="flex flex-wrap items-center gap-4 rounded-sm bg-tan-soft p-4">
          <RoundButton icon={<BackIcon />} label="Orqaga" href="/dev/ui" />
          <RoundButton icon={<SearchIcon />} label="Qidirish" onClick={() => undefined} data-force="hover" />
          <RoundButton icon={<ReplayIcon size={22} />} label="Qayta tinglash" onClick={() => undefined} data-force="pressed" />
          <RoundButton icon={<SoundIcon size={22} />} label="Ovoz" pressed={sound} onClick={() => setSound((v) => !v)} />
          <RoundButton icon={<SoundIcon size={22} />} label="Ovoz o'chiq" pressed={false} onClick={() => undefined} data-force="focus" />
          <RoundButton icon={<BackspaceIcon />} label="O'chirish" onClick={() => undefined} />
        </div>
        <div className="text-caption text-mut">link · hover · pressed · toggle on (tap it) · toggle off + focus · backspace</div>
        <div className="flex items-center gap-4 rounded-sm bg-navy p-4">
          <RoundButton icon={<BackIcon />} label="Orqaga" onClick={() => undefined} ring="gold" data-force="focus" />
          <span className="text-label font-extrabold text-navy-ink">on navy · focus (gold ring)</span>
        </div>
      </Section>

      <Section id="switch" title="Switch" note="The whole row is the switch (≥ 56 px). Off = light tan track, on = cta green; the knob slides (still in calm mode).">
        <Card className="flex flex-col px-3 py-1">
          <Switch label="Ovozli boshqaruv" description="Javobni ovoz bilan ayting" checked={sw.a} onChange={(v) => setSw((s) => ({ ...s, a: v }))} />
          <Switch label="Katta tugmalar" checked={sw.b} onChange={(v) => setSw((s) => ({ ...s, b: v }))} />
          <Switch label="Tebranish (o'chirilgan)" checked={false} onChange={() => undefined} disabled />
          <Switch label="Subtitrlar (yoqilgan, o'chirilgan)" checked onChange={() => undefined} disabled />
          <div className="force-ring">
            <Switch label="Fokusda (klaviatura)" checked onChange={() => undefined} />
          </div>
        </Card>
        <div className="text-caption text-mut">off + description · on · disabled off · disabled on · focus (tap the first two)</div>
      </Section>

      <Section id="segmented" title="SegmentedControl" note="radiogroup on a pill track; arrows / Home / End move and select.">
        <SegmentedControl label="Doska yozuvi" options={[{ value: "hand", label: "Qo'lyozma" }, { value: "print", label: "Bosma" }]} value={seg} onChange={setSeg} />
        <SegmentedControl label="Yozuv o'lchami" options={[{ value: "100", label: "100%" }, { value: "125", label: "125%" }, { value: "150", label: "150%" }]} value={seg3} onChange={setSeg3} />
        <div className="force-ring">
          <SegmentedControl label="Fokus" options={[{ value: "a", label: "Fokusda" }, { value: "b", label: "Boshqa" }]} value="a" onChange={() => undefined} />
        </div>
        <div className="text-caption text-mut">2 options · 3 options · focus on the selected segment</div>
      </Section>

      <Section id="progress" title="ProgressBar" note="continuous (cta / gold / navy / ink) or segments (done green · current gold · to do line).">
        <ProgressBar value={40} label="Dars" />
        <ProgressBar value={70} tone="gold" label="XP" />
        <ProgressBar value={55} tone="ink" label="Profil XP" />
        <ProgressBar value={2} segments={5} label="Quruvchi" />
        <ProgressBar value={4} segments={8} height={8} label="Minora" />
      </Section>

      <Section id="sheet" title="BottomSheet" note="Esc / backdrop / ✕ close; focus stays inside; returns to the opener.">
        <GhostButton onClick={() => setSheet(true)}>Sheetni ochish</GhostButton>
      </Section>
      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Darsni tugatasanmi?"
        description="Progressing saqlanadi, keyin shu joydan davom etasan."
        footer={
          <>
            <MainButton onClick={() => setSheet(false)}>Davom etish</MainButton>
            <GhostButton block onClick={() => setSheet(false)}>
              Chiqish
            </GhostButton>
          </>
        }
      />

      <Section id="icons" title="Icons" note="src/components/ui/icons.tsx — inline SVG, currentColor, aria-hidden.">
        <div className="grid grid-cols-4 gap-2">
          {ICONS.map(([n, I]) => (
            <div key={n} className="flex flex-col items-center gap-1 rounded-tile bg-card p-2 text-center">
              <I size={24} />
              <span className="w-full truncate text-[10px] text-mut">{n.replace(/Icon$/, "")}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="motion" title="Reduced motion" note="Left moves; right is inside .motion-off — what prefers-reduced-motion and calm mode (html[data-calm]) do everywhere.">
        <div className="grid grid-cols-2 gap-3">
          {[false, true].map((off) => (
            <div key={String(off)} className={`flex flex-col items-center gap-3 rounded-sm bg-card p-3 ${off ? "motion-off" : ""}`}>
              <div className="v2-label">{off ? "calm / reduced" : "motion"}</div>
              <span className="pulse-current grid h-12 w-12 place-items-center rounded-full bg-cta text-white">
                <PlayIcon />
              </span>
              <span className="float-img grid h-10 w-16 place-items-center rounded-tile bg-tan text-caption">float</span>
              <ChoiceTile index={0} showKey={false} className="w-full" data-force="pressed">
                press
              </ChoiceTile>
            </div>
          ))}
        </div>
      </Section>
    </main>
  );
}

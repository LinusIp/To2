"use client";
// The /dev/ui gallery — design v4 (docs/design/buddy-design-v4): every token, every primitive and every shared v4
// component in every state, at phone width. States that need a pointer (hover / pressed / focus) are shown with
// data-force, which the primitives' CSS treats like the real pseudo-class. `?sheet=1` / `?sheet=hero` opens a sheet
// (for screenshots); `#<section>` jumps to a section.
import { useEffect, useState, type ReactNode } from "react";
import { color, v2Alias, legacyColor, worldColor, font, text, typeScale, weight, space, radius, press, shadow, motion, answerBlocks } from "@/config/tokens";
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
import { BackIcon, BackspaceIcon, BusIcon, CheckLineIcon, Icon, ICON_NAMES, PlayIcon, ReplayIcon, SearchIcon, SoundIcon, TrophyLineIcon } from "@/components/ui/icons";
import { Avatar, ChestNode, Eyebrow, FeedbackSheet, HudStat, LessonHeader, ListGroup, ListRow, Medal, OptionRow, PathNode, ProgressRing, ScreenHeader, SpeechBubble, StatTile, Stepper, SubjectFlag, SwitchRow, TopHud, TopicGlyph, TrailStone, VoxelBlock } from "@/components/ui/v4";

// sorted: SSR and the client enumerate a module namespace in different orders
const ICONS = Object.entries(Icons)
  .filter(([n]) => n.endsWith("Icon"))
  .sort(([a], [b]) => a.localeCompare(b)) as [string, (p: { size?: number }) => ReactNode][];
const FACE = "/ui/ziyo_idle_face.webp";

const SECTIONS = ["colors", "type", "space", "radius", "shadow", "buttons", "choices", "cards", "pills", "hints", "round", "switch", "segmented", "progress", "sheet", "hud", "lesson-head", "feedback", "voxel", "bits", "stats", "tabbar", "icons", "motion"];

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
      <span className="h-10 w-10 flex-none rounded-sm border-2 border-line" style={{ background: `var(${cssVar})` }} aria-hidden />
      <span className="min-w-0">
        <span className="block truncate text-small font-black">{name}</span>
        <span className="block truncate text-caption text-mut">{value}</span>
      </span>
    </div>
  );
}

function Swatches({ entries }: { entries: [string, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      {entries.map(([k, v]) => (
        <Swatch key={k} name={k} value={v} cssVar={`--color-${k}`} />
      ))}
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
  { label: "wrong (amber)", state: "wrong" },
  { label: "disabled / dim", disabled: true },
];
const BTN_STATES = STATES.filter((s) => !s.state);
const aliasNames = new Set(Object.keys(v2Alias));

export default function DevUi() {
  const [sheet, setSheet] = useState<false | "plain" | "hero">(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [sw, setSw] = useState({ a: false, b: true });
  const [seg, setSeg] = useState("hand");
  const [seg3, setSeg3] = useState("125");
  const [sound, setSound] = useState(true);
  const [grade, setGrade] = useState(7);
  const [size, setSize] = useState(120);
  const [calmDemo, setCalmDemo] = useState(false);
  const [reason, setReason] = useState(0);
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("sheet");
    if (q) setSheet(q === "hero" ? "hero" : "plain");
  }, []);
  const choices = ["2/7", "5/7", "5/14", "3/7"];
  const correct = 1;

  return (
    <main className="mx-auto min-h-dvh max-w-[390px] bg-ground px-gutter pt-gutter pb-safe">
      <h1 className="t-h1 m-0">Buddy v4 · UI kit</h1>
      <p className="t-small m-0 mt-1 text-mut">
        Tokens: <code>src/config/tokens.ts</code> = <code>@theme</code> in globals.css. Primitives: <code>src/components/ui</code>, shared v4 components:{" "}
        <code>src/components/ui/v4</code>. Screens use only these.
      </p>
      <nav aria-label="Bo'limlar" className="mt-3 flex flex-wrap gap-2 text-label font-extrabold">
        {SECTIONS.map((s) => (
          <a key={s} href={`#${s}`} className="ui-ring inline-flex min-h-tap items-center rounded-pill border-2 border-line bg-card px-3 no-underline shadow-pill">
            {s}
          </a>
        ))}
      </nav>

      {/* ───────── tokens ───────── */}
      <Section id="colors" title="Colours" note="green = continue / correct · blue = brand / selection · amber = wrong (never red) · orange = streak · gold = XP. *-ink = the text-safe twin.">
        <Swatches entries={Object.entries(color).filter(([k]) => !aliasNames.has(k))} />
        <Row label="Answer blocks (index 0–3, fill + edge)">
          <div className="grid grid-cols-4 gap-2">
            {answerBlocks.map((b, i) => (
              <div key={b.name} className="text-center">
                {/* white on the blocks only passes as LARGE text (≥ 3:1): 26 px / 900, like the real tiles */}
                <div className="grid h-14 place-items-center rounded-tile text-choice font-black text-white" style={{ background: b.fill, boxShadow: `0 var(--press-md) 0 ${b.edge}` }}>
                  {i}
                </div>
                <div className="mt-2 text-caption text-mut">{b.name}</div>
              </div>
            ))}
          </div>
        </Row>
        <details className="rounded-md border-2 border-line bg-card p-3">
          <summary className="cursor-pointer text-small font-black">v2 names = aliases of a v4 token ({aliasNames.size})</summary>
          <div className="mt-3 flex flex-col gap-1.5">
            {Object.entries(v2Alias).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2 text-small">
                <span className="h-5 w-5 flex-none rounded-[6px] border-2 border-line" style={{ background: `var(--color-${k})` }} aria-hidden />
                <code className="font-black">{k}</code> → <code>{v}</code>
              </div>
            ))}
          </div>
        </details>
        <details className="rounded-md border-2 border-line bg-card p-3">
          <summary className="cursor-pointer text-small font-black">worlds: path nodes, chest, meadow ({Object.keys(worldColor).length})</summary>
          <div className="mt-3">
            <Swatches entries={Object.entries(worldColor)} />
          </div>
        </details>
        <details className="rounded-md border-2 border-line bg-card p-3">
          <summary className="cursor-pointer text-small font-black">v1 names ({Object.keys(legacyColor).length})</summary>
          <div className="mt-3">
            <Swatches entries={Object.entries(legacyColor)} />
          </div>
        </details>
      </Section>

      <Section id="type" title="Type" note="Nunito 700–900 only. Every size grows with the inclusive text scale.">
        {Object.entries(typeScale).map(([k, t]) => (
          <div key={k} className="flex items-baseline gap-3">
            <span className="w-16 flex-none text-caption text-mut">t-{k}</span>
            <span className={`t-${k} min-w-0`}>{t.head ? "2/7 + 3/7 = ?" : "Kasrlarni qo‘shish"}</span>
          </div>
        ))}
        <Row label="Size tokens (text-*)">
          <div className="flex flex-col gap-1.5">
            {Object.entries(text).map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-3">
                <span className="w-28 flex-none text-caption text-mut">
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

      <Section id="space" title="Spacing" note="Named (p-gutter, gap-stack, min-h-tap, h-cta…) + the Tailwind 4-px scale.">
        {Object.entries(space).map(([k, v]) => (
          <div key={k} className="flex items-center gap-3">
            <span className="w-24 flex-none text-caption text-mut">
              {k} · {v}
            </span>
            <span className="h-4 rounded-[4px] bg-brand-line" style={{ width: `var(--spacing-${k})` }} />
          </div>
        ))}
        <Row label="Press depth (the tactile bottom edge)">
          <div className="flex gap-4">
            {Object.entries(press).map(([k, v]) => (
              <span key={k} className="grid h-12 w-20 place-items-center rounded-tile border-2 border-edge bg-card text-label" style={{ boxShadow: `0 var(--press-${k}) 0 var(--color-edge)` }}>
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
              <div className="h-16 border-2 border-brand-line bg-card" style={{ borderRadius: `var(--radius-${k})` }} />
              <div className="mt-1 text-caption text-mut">
                {k} · {v}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="shadow" title="Shadows" note="Flat: solid edges only, no blur or glow (float = the panel over a painted scene).">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5">
          {Object.keys(shadow)
            .filter((k) => k !== "tabbar-navy")
            .map((k) => (
              <div key={k} className="grid h-16 place-items-center rounded-md bg-card text-label font-extrabold" style={{ boxShadow: `var(--shadow-${k})` }}>
                shadow-{k}
              </div>
            ))}
        </div>
        <div className="rounded-md bg-navy p-3 pt-5">
          <div className="grid h-14 place-items-center rounded-md bg-navy text-label font-extrabold text-white" style={{ boxShadow: "var(--shadow-tabbar-navy)" }}>
            shadow-tabbar-navy (on navy)
          </div>
        </div>
        <div className="text-caption text-mut">
          motion: {Object.entries(motion).map(([k, v]) => `${k} ${v}`).join(" · ")}
        </div>
      </Section>

      {/* ───────── primitives ───────── */}
      <Section id="buttons" title="MainButton · GhostButton" note="52 px, UPPERCASE 16/900. ONE MainButton per screen: green (continue) · blue (brand) · amber (after a wrong answer) · red (bus only).">
        {BTN_STATES.map((s) => (
          <Row key={s.label} label={`MainButton · ${s.label}`}>
            <MainButton icon={<CheckLineIcon />} disabled={s.disabled} data-force={s.force}>
              Tekshirish
            </MainButton>
          </Row>
        ))}
        <Row label="MainButton · tones blue / amber / red · as a link · content width">
          <div className="flex flex-col gap-stack">
            <MainButton tone="blue">Davom etish</MainButton>
            <MainButton tone="amber">Tushundim</MainButton>
            <MainButton tone="red">Qayta urinish</MainButton>
            <MainButton href="/review" icon={<PlayIcon />}>
              Takrorlashga (link)
            </MainButton>
            <MainButton block={false}>Boshlash</MainButton>
          </div>
        </Row>
        <Row label="GhostButton secondary · idle · hover · pressed · focus · disabled · block">
          <div className="flex flex-wrap gap-3">
            {BTN_STATES.map((s) => (
              <GhostButton key={s.label} disabled={s.disabled} data-force={s.force}>
                {s.label.split(" ")[0]}
              </GhostButton>
            ))}
            <GhostButton block icon={<Icon name="target" size={20} strokeWidth={2.6} />}>
              Menda hisob bor
            </GhostButton>
          </div>
        </Row>
        <Row label="GhostButton text · idle · focus">
          <div className="flex flex-wrap gap-3">
            <GhostButton tone="text" icon={<Icon name="bell" size={20} strokeWidth={2.6} />}>
              Eslatmani sozlash
            </GhostButton>
            <GhostButton tone="text" data-force="focus">
              Bilmayman
            </GhostButton>
          </div>
        </Row>
      </Section>

      <Section id="choices" title="ChoiceTile" note="card (white tile: selected blue · right green · wrong amber · dim) or block (blue / orange / green / purple, selected = 4 px ink border). Keys 1–4.">
        <Row label="card · every state">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6">
            {STATES.map((s, i) => (
              <div key={s.label}>
                <ChoiceTile variant="card" index={i % 4} state={s.state} disabled={s.disabled} data-force={s.force} selectable showKey={false} className="w-full min-h-tile-lg">
                  {choices[i % 4]}
                </ChoiceTile>
                <div className="mt-1.5 text-center text-caption text-mut">{s.label}</div>
              </div>
            ))}
          </div>
        </Row>
        <Row label="block · the 4 colours + every state">
          <div className="grid grid-cols-2 gap-x-3 gap-y-6">
            {STATES.map((s, i) => (
              <div key={s.label}>
                <ChoiceTile index={i % 4} state={s.state} disabled={s.disabled} data-force={s.force} selectable={s.state === "selected"} className="w-full">
                  {["3/8", "5/8", "1/2", "7/8"][i % 4]}
                </ChoiceTile>
                <div className="mt-1.5 text-center text-caption text-mut">{s.label}</div>
              </div>
            ))}
          </div>
        </Row>
        <Row label="live: cards — select, then check (Q → QSel → QRight / QWrong)">
          <ChoiceTiles count={4} onPick={(i) => picked == null && setSel(i)} disabled={picked != null}>
            {choices.map((c, i) => (
              <ChoiceTile
                key={c}
                variant="card"
                index={i}
                selectable
                showKey={false}
                className="min-h-tile-lg"
                disabled={picked != null && i !== correct && i !== picked}
                state={picked == null ? (sel === i ? "selected" : "idle") : i === correct ? "right" : i === picked ? "wrong" : "idle"}
                onClick={() => picked == null && setSel(i)}
              >
                {c}
              </ChoiceTile>
            ))}
          </ChoiceTiles>
          <div className="mt-4 flex gap-3">
            <MainButton disabled={sel == null || picked != null} onClick={() => setPicked(sel)}>
              Tekshirish
            </MainButton>
            <GhostButton
              onClick={() => {
                setPicked(null);
                setSel(null);
              }}
            >
              Qayta
            </GhostButton>
          </div>
        </Row>
      </Section>

      <Section id="cards" title="Card" note="v4 card: white, r18, 2 px line + 3 px edge. navy = dark tone (unused since the games were removed). LinkCard = a whole tappable card (sinks on press).">
        <Card className="p-4">white card</Card>
        <Card tone="navy" className="p-4">
          navy card (unused)
        </Card>
        <LinkCard href="/review" className="block p-4">
          LinkCard → /review
        </LinkCard>
      </Section>

      <Section id="pills" title="Pill" note="Information, not a button. surface card (white ground) or scene (over art). tone warm / xp / green / brand / red.">
        <div className="flex flex-wrap gap-2">
          <Pill icon={<TrophyLineIcon />}>6-qavat</Pill>
          <Pill tone="warm" icon={<Icon name="flame" size={20} />} srLabel="3 ta ketma-ket">
            x3
          </Pill>
          <Pill tone="xp" icon={<Icon name="bolt" size={20} />}>
            320
          </Pill>
          <Pill tone="green" icon={<CheckLineIcon />}>
            3 juft
          </Pill>
          <Pill tone="brand">3 / 8</Pill>
          <Pill tone="red" icon={<BusIcon />}>
            4 / 8
          </Pill>
        </div>
        <div className="flex flex-wrap gap-2 rounded-md bg-sky p-3">
          <Pill surface="scene" icon={<span className="v4-flag-glyph h-[30px]! w-[30px]! rounded-full!">½</span>}>
            Matematika
          </Pill>
          <Pill surface="scene" tone="warm" icon={<Icon name="flame" size={20} />}>
            5
          </Pill>
        </div>
      </Section>

      <Section id="hints" title="Hint" note="tip = goal / praise · soft = after a miss (amber) · note = quiet info · plain = a muted line. `live` reads it out.">
        <Hint tone="tip">5 qadamdan keyin sport zali quriladi!</Hint>
        <Hint tone="soft">Maxrajlar bir xil — faqat suratlarni qo‘sh.</Hint>
        <Hint tone="note">Har kuni shu vaqtda eslatamiz. Ota-onang buni o‘chirib qo‘yishi mumkin.</Hint>
        <Hint tone="plain">Xato bo‘lsa, blok qulaydi — qayta urinib ko‘r.</Hint>
      </Section>

      <Section id="round" title="RoundButton · ExitButton" note="44 px. scene = white circle over art · plain = header icon · boxed = edge square (hear the voice). pressed = toggle.">
        <div className="flex flex-wrap items-center gap-4 rounded-md bg-sky p-4">
          {BTN_STATES.filter((s) => !s.disabled).map((s) => (
            <div key={s.label} className="text-center">
              <ExitButton onClick={() => undefined} data-force={s.force} />
              <div className="mt-1.5 text-caption text-ink-2">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-md border-2 border-line p-3">
          <ExitButton tone="plain" onClick={() => undefined} />
          <RoundButton tone="plain" icon={<BackIcon size={26} />} label="Orqaga" href="/dev/ui" />
          <RoundButton tone="plain" icon={<Icon name="gear" size={26} strokeWidth={2.6} />} label="Sozlamalar" onClick={() => undefined} data-force="focus" />
          <RoundButton tone="boxed" icon={<SoundIcon size={22} />} label="Ovozini eshitish" onClick={() => undefined} />
          <RoundButton tone="boxed" icon={<SoundIcon size={22} />} label="Ovoz" pressed={sound} onClick={() => setSound((v) => !v)} />
        </div>
        <div className="text-caption text-mut">plain ✕ · plain back (link) · plain + focus · boxed · boxed toggle (tap it)</div>
        <div className="flex flex-wrap items-center gap-4 rounded-md bg-sky p-4">
          <RoundButton icon={<SearchIcon />} label="Qidirish" onClick={() => undefined} data-force="hover" />
          <RoundButton icon={<ReplayIcon size={22} />} label="Qayta tinglash" onClick={() => undefined} data-force="pressed" />
          <RoundButton icon={<Icon name="more" size={22} strokeWidth={2.8} />} label="Dars sozlamalari" onClick={() => undefined} />
          <RoundButton icon={<BackspaceIcon />} label="O‘chirish" onClick={() => undefined} />
        </div>
        <div className="flex items-center gap-4 rounded-md bg-navy p-4">
          <ExitButton onClick={() => undefined} ring="gold" data-force="focus" />
          <span className="text-label font-extrabold text-navy-ink">on navy · focus (gold ring)</span>
        </div>
      </Section>

      <Section id="switch" title="Switch" note="The whole row is the switch (≥ 56 px). Off = grey track with a 3:1 ring, on = brand blue (v4 Settings).">
        <Card className="flex flex-col px-3 py-1">
          <Switch label="Yuqori kontrast" checked={sw.a} onChange={(v) => setSw((s) => ({ ...s, a: v }))} />
          <Switch label="Vaqtsiz mashqlar" description="Taymer o‘chadi" checked={sw.b} onChange={(v) => setSw((s) => ({ ...s, b: v }))} />
          <Switch label="Tebranish (o‘chirilgan)" checked={false} onChange={() => undefined} disabled />
          <div className="force-ring">
            <Switch label="Fokusda (klaviatura)" checked onChange={() => undefined} />
          </div>
        </Card>
      </Section>

      <Section id="segmented" title="SegmentedControl" note="radiogroup on a ground-2 track; selected = brand-soft. Arrows / Home / End move and select.">
        <SegmentedControl label="Doska yozuvi" options={[{ value: "hand", label: "Qo‘lyozma" }, { value: "print", label: "Bosma" }]} value={seg} onChange={setSeg} />
        <SegmentedControl label="Yozuv o‘lchami" options={[{ value: "100", label: "100%" }, { value: "125", label: "125%" }, { value: "150", label: "150%" }]} value={seg3} onChange={setSeg3} />
        <div className="force-ring">
          <SegmentedControl label="Fokus" options={[{ value: "a", label: "Fokusda" }, { value: "b", label: "Boshqa" }]} value="a" onChange={() => undefined} />
        </div>
      </Section>

      <Section id="progress" title="ProgressBar" note="16 px pill, flat fill + stripe. track line / scene / dark; tones cta / brand / gold / navy / ink; or segments.">
        <ProgressBar value={40} label="Mashq" />
        <ProgressBar value={62} tone="gold" height={12} label="Kasrlar" />
        <ProgressBar value={55} tone="brand" label="Profil XP" />
        <div className="rounded-md bg-brand p-3">
          <ProgressBar value={38} tone="gold" track="dark" height={10} label="Bo‘lim" />
        </div>
        <div className="rounded-md bg-sky p-3">
          <ProgressBar value={70} track="scene" height={14} label="Dars" />
        </div>
        <ProgressBar value={2} segments={5} label="Quruvchi" />
      </Section>

      <Section id="sheet" title="BottomSheet" note="r28 top, handle, scrim. `hero` = the centred confirm layout (Exit). Esc / backdrop / ✕ close; focus stays inside.">
        <div className="flex flex-wrap gap-3">
          <GhostButton onClick={() => setSheet("plain")}>Sheet</GhostButton>
          <GhostButton onClick={() => setSheet("hero")}>Hero sheet</GhostButton>
        </div>
      </Section>
      <BottomSheet
        open={sheet === "plain"}
        onClose={() => setSheet(false)}
        title="Nima noto‘g‘ri?"
        footer={
          <MainButton tone="blue" onClick={() => setSheet(false)}>
            Yuborish
          </MainButton>
        }
      >
        <div className="grid grid-cols-2 gap-stack">
          {(
            [
              ["x", "Noto‘g‘ri"],
              ["brain", "Tushunarsiz"],
              ["shield", "Bolalarga emas"],
              ["more", "Boshqa"],
            ] as const
          ).map(([ic, l], i) => (
            <OptionRow key={l} layout="tile" icon={ic} label={l} selected={reason === i} onClick={() => setReason(i)} />
          ))}
        </div>
      </BottomSheet>
      <BottomSheet
        open={sheet === "hero"}
        onClose={() => setSheet(false)}
        hero={<Avatar src={FACE} size={80} />}
        title="Hozir chiqib ketasanmi?"
        description="Javoblaring saqlanadi. Keyin shu joydan davom ettirasan."
        footer={
          <>
            <MainButton tone="blue" onClick={() => setSheet(false)}>
              Davom etish
            </MainButton>
            <GhostButton block tone="text" onClick={() => setSheet(false)}>
              Chiqish
            </GhostButton>
          </>
        }
      />

      {/* ───────── v4 shared components ───────── */}
      <Section id="hud" title="TopHud · HudStat · SubjectFlag · ScreenHeader" note="Main: subject flag + streak + XP. scene = chips over art; navy = dark tone (unused).">
        <div className="-mx-gutter border-y-2 border-line">
          <TopHud left={<SubjectFlag label="Matematika" href="/fan/matematika" />} streak={5} xp={320} streakHref="/profile" />
        </div>
        <div className="-mx-gutter">
          <TopHud surface="navy" title="Navy" xp={320} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HudStat kind="streak" value={5} />
          <HudStat kind="xp" value={320} href="/profile" />
          <HudStat kind="hearts" value={3} />
          <SubjectFlag label="Fizika" color="var(--color-subj-physics-dark)" glyph="v" onClick={() => undefined} />
        </div>
        <div className="-mx-gutter bg-ground-2">
          <ScreenHeader title="Sozlamalar" back="/dev/ui" />
        </div>
        <div className="-mx-gutter">
          <ScreenHeader title="Matematika" subtitle="7-sinf · Ziyo bilan" back={() => undefined} right={<HudStat kind="xp" value={320} />} />
        </div>
        <div className="-mx-gutter">
          <ScreenHeader title="Profil" right={<RoundButton tone="plain" icon={<Icon name="gear" size={26} strokeWidth={2.6} />} label="Sozlamalar" href="/settings" />} />
        </div>
      </Section>

      <Section id="lesson-head" title="LessonHeader" note="✕ + progress (+ combo from 2 in a row). ground = practice / onboarding; scene = over the classroom.">
        <div className="-mx-gutter pb-2">
          <LessonHeader value={40} label="Mashq" onExit={() => undefined} exitLabel="Mashqni yopish" />
        </div>
        <div className="-mx-gutter pb-2">
          <LessonHeader value={60} label="Mashq" exitHref="/dev/ui" combo={3} />
        </div>
        <div className="-mx-gutter rounded-md bg-[url(/ui/classroom.webp)] bg-cover bg-top pb-16">
          <LessonHeader surface="scene" value={30} label="Dars" onExit={() => undefined} exitLabel="Darsni yopish" right={<RoundButton icon={<Icon name="more" size={22} strokeWidth={2.8} />} label="Dars sozlamalari" onClick={() => undefined} />} />
        </div>
      </Section>

      <Section id="feedback" title="FeedbackSheet" note="right = green · wrong = amber with the tutor’s face · hint = amber with a brain. A polite live region.">
        <div className="-mx-gutter overflow-hidden">
          <FeedbackSheet kind="right" title="Barakalla!" detail="3 ta ketma-ket to‘g‘ri · +10 XP" action={{ label: "Davom etish", onClick: () => undefined }} onReport={() => undefined} />
        </div>
        <div className="-mx-gutter overflow-hidden">
          <FeedbackSheet
            kind="wrong"
            title="To‘g‘ri javob: 5/7"
            detail="Maxraj o‘zgarmaydi — faqat suratlarni qo‘sh: 2 + 3 = 5. Bu savol dars oxirida yana chiqadi."
            avatar={<Avatar src={FACE} size={44} />}
            action={{ label: "Tushundim", onClick: () => undefined }}
            onReport={() => undefined}
          />
        </div>
        <div className="-mx-gutter overflow-hidden">
          <FeedbackSheet kind="hint" title="Yana bir urinib ko‘r" detail="15 — bu uchta beshlik. Bizda to‘rtta beshlik bor." action={{ label: "Qayta urinish", onClick: () => undefined }} />
        </div>
      </Section>

      <Section id="voxel" title="PathNode · ChestNode · VoxelBlock" note="Voxel blocks: a flat top, a thick edge, a grass lip; they sink on press. aria-label says the lesson and its state. v5 unit path (w2-island): the FIRST locked lesson is orange (locked = next-locked), the ones after it brown stone (later); the unit test is slate + lock until every lesson is done, then green + ring (boss open).">
        <div className="relative -mx-gutter h-[300px] overflow-hidden bg-world-grass">
          {[
            [70, 250],
            [100, 205],
            [200, 170],
            [255, 125],
            [300, 85],
          ].map(([x, y]) => (
            <TrailStone key={`${x}-${y}`} x={x} y={y} />
          ))}
          <div className="absolute" style={{ left: 40, top: 230 }}>
            <PathNode state="done" index={1} href="/dev/ui#voxel" />
          </div>
          <div className="absolute" style={{ left: 130, top: 150 }}>
            <PathNode state="now" index={2} onClick={() => undefined} />
          </div>
          <div className="absolute" style={{ left: 240, top: 165 }}>
            <PathNode state="chest" index={3} onClick={() => undefined} />
          </div>
          <div className="absolute" style={{ left: 40, top: 70 }}>
            <PathNode state="next" index={4} onClick={() => undefined} />
          </div>
          <div className="absolute" style={{ left: 150, top: 40 }}>
            <PathNode state="locked" index={5} />
          </div>
          <div className="absolute" style={{ left: 270, top: 30 }}>
            <PathNode state="later" index={6} />
          </div>
        </div>
        {/* every v5 state once, with its name (tower.ts lockTier: "next" → locked, "later" → later) */}
        <ul className="m-0 flex list-none flex-wrap items-end gap-x-4 gap-y-5 rounded-md bg-sky p-4" data-testid="pathnode-states">
          {(
            [
              ["done", "done"],
              ["now", "now"],
              ["next", "next (open)"],
              ["locked", "locked · next-locked"],
              ["later", "later"],
              ["boss", "boss (locked)"],
              ["boss-open", "boss open"],
              ["chest", "chest"],
              ["chest-open", "chest open"],
            ] as const
          ).map(([k, name], i) => (
            <li key={k} className="flex flex-col items-center gap-2">
              {k === "boss-open" ? <PathNode state="boss" open index={i + 1} onClick={() => undefined} /> : k === "chest-open" ? <ChestNode open /> : <PathNode state={k} index={i + 1} onClick={k === "locked" || k === "later" ? undefined : () => undefined} />}
              <span className="text-caption font-bold text-ink-2">{name}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-5 rounded-md bg-sky px-4 pt-4 pb-6">
          <PathNode state="done" index={1} onClick={() => undefined} className="" />
          <VoxelBlock size={60} top="var(--color-node-lock)" side="var(--color-node-lock-edge)" icon="lock" iconColor="var(--color-node-lock-icon)" label="Yopiq blok" />
          <ChestNode open />
          <VoxelBlock size={72} top="var(--color-brand)" side="var(--color-brand-pressed)" icon={<TopicGlyph kind="kasr" color="var(--color-brand-pressed)" size={44} />} label="Kasrlar" href="/fan/matematika" />
        </div>
        <div className="text-caption text-mut">done · a plain (non-interactive) block · chest (open) · a subject block with a topic glyph</div>
      </Section>

      <Section id="bits" title="Eyebrow · SpeechBubble · ListGroup · SwitchRow · OptionRow · Stepper">
        <div className="flex flex-col gap-1">
          <Eyebrow>Kasrlar · 3-dars</Eyebrow>
          <Eyebrow tone="purple">Yangi mashq</Eyebrow>
          <Eyebrow tone="mut">1-bo‘lim · 1-qism</Eyebrow>
        </div>
        <SpeechBubble avatar={<Avatar src={FACE} size={72} alt="Ziyo" />}>Salom! Kim bilan o‘rganishni xohlaysan?</SpeechBubble>
        <div className="-mx-gutter bg-ground-2 px-gutter pb-4">
          <ListGroup label="Qulaylik">
            <ListRow icon="eye" title="Yozuv o‘lchami" right={<Stepper label="Yozuv o‘lchami" value={`${size}%`} onDecrease={() => setSize((v) => v - 10)} onIncrease={() => setSize((v) => v + 10)} canDecrease={size > 100} canIncrease={size < 150} />} />
            <SwitchRow icon="brain" title="Sokin rejim" subtitle="Animatsiya va tebranishsiz" checked={calmDemo} onChange={setCalmDemo} />
            <SwitchRow icon="speaker" title="Ovoz effektlari" checked onChange={() => undefined} />
          </ListGroup>
          <ListGroup label="Ovoz va eslatma">
            <ListRow icon="ear" title="Ustoz ovozi" subtitle="Tezlik: odatiy" href="/dev/ui#bits" />
            <ListRow icon="bell" title="Kunlik eslatma" subtitle="Har kuni 19:00 da" onClick={() => undefined} />
          </ListGroup>
        </div>
        <div className="flex flex-col gap-2.5">
          {[5, 6, 7].map((g) => (
            <OptionRow key={g} selected={grade === g} onClick={() => setGrade(g)} label={`${g}-sinf`} meta={`${g + 5}–${g + 6} yosh`} />
          ))}
        </div>
      </Section>

      <Section id="stats" title="StatTile · ProgressRing · Medal · TopicGlyph">
        <div className="flex gap-2.5">
          <StatTile tone="xp" label="Jami XP" value="+40" icon="bolt" />
          <StatTile tone="success" label="Aniqlik" value="80%" icon="target" />
          <StatTile tone="brand" label="Vaqt" value="5:42" icon="clock" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <StatTile variant="card" tone="streak" label="Kunlik seriya" value="5" icon="flame" />
          <StatTile variant="card" tone="xp" label="Jami XP" value="320" icon="bolt" />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ProgressRing value={12} total={20} />
          <ProgressRing value={20} total={20} size={64} tone="var(--color-success)" />
          <Medal color="var(--color-streak)" icon="flame" label="Olovli" />
          <Medal color="var(--color-brand)" icon="star" size={56} />
          <TopicGlyph kind="kasr" color="var(--color-subj-math)" />
          <TopicGlyph kind="foiz" color="var(--color-block-green)" size={52} />
          <TopicGlyph kind="tenglama" color="var(--color-purple)" size={52} />
          <TopicGlyph kind="geo" color="var(--color-node-lock-edge)" size={52} />
        </div>
      </Section>

      <Section id="tabbar" title="Tab bar (TabShell)" note="Mounted once in the root layout; full width, 2 px top line, safe-area padding. White, 4 tabs. (The copy below is static.)">
        {[0].map((k) => (
          <div key={k} className="tabbar -mx-gutter grid grid-cols-4 gap-1" role="group" aria-label="Tab bar (oq)">
            {(
              [
                ["home", "Dunyo"],
                ["map", "Darslar"],
                ["hero", "Ustoz"],
                ["user", "Profil"],
              ] as const
            ).map(([ic, l], i) => (
              <a key={l} href="#tabbar" aria-current={i === 0 ? "page" : undefined} className="ui-ring flex min-w-0 rounded-tabbar no-underline">
                <span className="tab-pill flex h-tab w-full flex-col items-center justify-center gap-px leading-tight">
                  <Icon name={ic} size={24} strokeWidth={2.6} />
                  {l}
                </span>
              </a>
            ))}
          </div>
        ))}
      </Section>

      <Section id="icons" title="Icons" note="<Icon name> = the v4 set (v3ds.py IC), 24-px grid, 2.5 stroke. Named icons below keep their v1/v2 names.">
        <div className="grid grid-cols-5 gap-2">
          {ICON_NAMES.map((n) => (
            <div key={n} className="flex flex-col items-center gap-1 rounded-sm border-2 border-line bg-card p-2 text-center">
              <Icon name={n} size={24} />
              <span className="w-full truncate text-caption text-mut">{n}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {ICONS.map(([n, I]) => (
            <div key={n} className="flex flex-col items-center gap-1 rounded-sm bg-ground-2 p-2 text-center">
              <I size={24} />
              <span className="w-full truncate text-caption text-mut">{n.replace(/Icon$/, "")}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="motion" title="Reduced motion" note="Left moves; right is inside .motion-off — what prefers-reduced-motion and calm mode (html[data-calm]) do everywhere.">
        <div className="grid grid-cols-2 gap-3">
          {[false, true].map((off) => (
            <div key={String(off)} className={`card flex flex-col items-center gap-3 p-3 ${off ? "motion-off" : ""}`}>
              <div className="v2-label">{off ? "calm / reduced" : "motion"}</div>
              <span className="pulse-current grid h-12 w-12 place-items-center rounded-full bg-cta text-white">
                <PlayIcon />
              </span>
              <span className="float-img grid h-10 w-16 place-items-center rounded-tile bg-brand-soft text-caption text-brand">float</span>
              <span className="pop-in grid h-10 w-16 place-items-center rounded-tile bg-success-soft text-caption text-success-ink">pop</span>
              <MainButton data-force="pressed">press</MainButton>
            </div>
          ))}
        </div>
      </Section>
    </main>
  );
}

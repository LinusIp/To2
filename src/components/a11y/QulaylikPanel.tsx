"use client";
// "Qulaylik": the quick settings card, the 4 profile cards and every option on its own. Used on /qulaylik (the
// "Sizga qanday qulay?" step after onboarding, reachable from Profil → Sozlamalar) and in /settings.
// Look: Buddy UI v2, docs/mockups/v2/13-qulaylik.png (To2-ui-ux/profile). Behaviour and settings: #11's (src/lib/a11y/*).
// Tokens only — no raw hex / px font sizes in this file.
import { t } from "@/i18n/uz";
import { useEffect, useId, useRef, useState } from "react";
import { PRESETS, RATE_MAX, RATE_MIN, clampRate, useA11y, type A11ySettings, type PresetId } from "@/lib/a11y/settings";
import { parseVoiceCommand } from "@/lib/a11y/commands";
import { listenForCommands, recognitionSupported } from "@/lib/a11y/recognition";
import { sayAloud } from "@/lib/a11y/speech";
import { Card } from "@/components/ui/Card";
import { GhostButton } from "@/components/ui/Button";
import { Hint } from "@/components/ui/Hint";
import { ChevronIcon } from "@/components/ui/icons";
import { ui } from "@/i18n/uz-ui";

const PRESET_ICONS: Record<PresetId, string> = {
  // eye · ear · hand · brain (a circle split down the middle) — line icons, aria-hidden: the title says it
  vision: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  hearing: "M6 8.5a6 6 0 0 1 12 0c0 3-2 4-3 5.5s-1 4.5-4 4.5a3 3 0 0 1-3-3M9.5 9a2.5 2.5 0 0 1 5 0",
  motor: "M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-2a1.5 1.5 0 0 1 3 0V12M14 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3 15a1.6 1.6 0 0 1 2.6-1.8L8 15",
  focus: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 3.5c-1.6 2.2 1.6 4.4 0 6.6s1.6 4.4 0 6.6 0 3.8 0 3.8M8 9.5c1 .6 1 2 0 2.6M16 12c-1 .6-1 2 0 2.6",
};
const ORDER: PresetId[] = ["vision", "hearing", "motor", "focus"];

/* ───────────── temporary primitives (one copy each; the orchestrator swaps them for src/components/ui) ───────────── */

/** The switch track alone (decorative, aria-hidden): on = CTA green, off = light tan with a white knob.
 *  The knob carries a faint outline so the "off" state stays ≥ 3:1 against white (non-text AA). */
function Track({ on }: { on: boolean }) {
  return (
    <span className={`relative inline-block h-7 w-12 flex-none rounded-pill transition-colors ${on ? "bg-cta" : "bg-edge"}`} aria-hidden>
      <span className={`absolute top-1 left-1 size-5 rounded-pill border-2 bg-card shadow-pill transition-transform ${on ? "translate-x-5 border-card" : "border-faint"}`} />
    </span>
  );
}

// TODO(primitive): replace with ui/Switch
/** A full-width labelled switch row (role="switch"). */
export function Switch({ checked, onChange, label, description, disabled, id }: { checked: boolean; onChange: (checked: boolean) => void; label: string; description?: string; disabled?: boolean; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="ui-ring flex min-h-14 w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-4 py-2 text-left font-[inherit] text-body font-extrabold text-ink disabled:cursor-not-allowed disabled:opacity-55 [&+&]:border-t-2 [&+&]:border-line"
    >
      <span className="min-w-0 flex-1">
        <span className="block">{label}</span>
        {description && <span className="block text-small font-bold text-mut">{description}</span>}
      </span>
      <Track on={checked} />
    </button>
  );
}

// TODO(primitive): replace with ui/Segmented
/** A compact segmented pill (radios): the chosen option is ink on a soft track. */
export function SegmentedControl({ options, value, onChange, label }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-pill bg-soft p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`ui-ring min-h-tap rounded-pill px-4 font-head text-small font-black transition-colors ${on ? "bg-ink text-white" : "bg-transparent text-ink"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────── profile cards ───────────── */

/** What a profile switched on, in words: "ovozli o'qish, katta yozuv (150%)…" */
export function enabledList(id: PresetId): string {
  return (Object.keys(PRESETS[id]) as (keyof A11ySettings)[])
    .map((k) => (t.a11y.short as Record<string, string>)[k])
    .filter(Boolean)
    .join(", ");
}

/**
 * The 4 profile cards (several can be on). One short line each, as in the mockup; the full description stays for
 * screen readers (aria-describedby). `sample`: "always" shows the Namuna card under the cards, "when-on" only once a
 * profile is on (so /qulaylik fits one screen until there is something to try).
 */
export function PresetCards({ sample = "always" }: { sample?: "always" | "when-on" }) {
  const presets = useA11y((s) => s.presets);
  const toggle = useA11y((s) => s.toggle);
  const [noRec, setNoRec] = useState(false);
  const uid = useId();
  useEffect(() => setNoRec(!recognitionSupported()), []);
  return (
    <>
      <h2 className="v2-label m-0 mt-1">{ui.v2.presetsLabel}</h2>
      <div className="grid gap-stack sm:grid-cols-2" role="group" aria-label={t.a11y.ask}>
        {ORDER.map((id) => {
          const on = presets.includes(id);
          const p = ui.profile.presets[id];
          return (
            <button
              key={id}
              type="button"
              role="switch"
              aria-checked={on}
              aria-describedby={`${uid}-${id}`}
              onClick={() => toggle(id)}
              data-testid={`preset-${id}`}
              className={`ui-ring flex min-h-17 cursor-pointer items-center gap-3 rounded-md border-2 bg-card px-3.5 py-2.5 text-left font-[inherit] ${on ? "border-ink" : "border-line"}`}
            >
              <span className="grid size-11 flex-none place-items-center rounded-xl bg-soft text-ink" aria-hidden>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={PRESET_ICONS[id]} />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-body leading-tight font-black text-ink">{p.title}</span>
                {on ? (
                  <span className="mt-0.5 block text-caption leading-snug font-extrabold text-cta" data-testid={`preset-${id}-enabled`}>
                    {t.a11y.enabled} {enabledList(id)}
                  </span>
                ) : (
                  <span className="mt-0.5 block text-caption leading-snug font-bold text-mut">{p.short}</span>
                )}
                <span id={`${uid}-${id}`} className="sr-only">
                  {t.a11y.presets[id].body}
                </span>
                {on && id === "motor" && noRec && (
                  // the Hint look on a <span>: a <div> may not sit inside this <button>
                  <span className="v2-hint soft mt-2">{t.a11y.noRecognition}</span>
                )}
              </span>
              {/* a switch, not a radio: several profiles can be on together */}
              <Track on={on} />
            </button>
          );
        })}
      </div>
      {(sample === "always" || presets.length > 0) && <SampleTest />}
    </>
  );
}

/** "Sozlamalar faqat shu qurilmada saqlanadi." — the closing line of the Qulaylik block. */
export function DeviceOnlyNote() {
  return (
    <p className="m-0 text-small leading-snug font-bold text-mut" data-testid="a11y-device-only">
      {ui.profile.deviceOnly}
    </p>
  );
}

/** "Namuna": hear a sample (device voice — 0 VoiceLab credits) and try one voice command. */
export function SampleTest() {
  const [state, setState] = useState<"idle" | "listening" | "heard" | "none">("idle");
  const [msg, setMsg] = useState("");
  const [noRec, setNoRec] = useState(false);
  useEffect(() => setNoRec(!recognitionSupported()), []);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => stopRef.current(), []);
  const tryCommand = () => {
    if (noRec) return setMsg(t.a11y.noRecognition);
    setState("listening");
    setMsg(t.a11y.sampleListening);
    const timer = window.setTimeout(() => {
      stopRef.current();
      setState((s) => (s === "listening" ? "none" : s));
      setMsg((m) => (m === t.a11y.sampleListening ? t.a11y.sampleNone : m));
    }, 8000);
    const stop = listenForCommands((text) => {
      const c = parseVoiceCommand(text);
      window.clearTimeout(timer);
      stop();
      setState("heard");
      setMsg(c ? t.a11y.sampleOk(text) : `${t.a11y.heard(text)} — ${t.a11y.notCommand}`);
    });
    stopRef.current = () => {
      window.clearTimeout(timer);
      stop();
    };
  };
  return (
    <Card tone="line" className="flex flex-col gap-stack px-4 py-3.5" data-testid="a11y-sample">
      <div className="font-head text-h3 font-black">{t.a11y.sampleTitle}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <GhostButton block onClick={() => void sayAloud(t.a11y.sampleLine)}>
          {t.a11y.sampleHear}
        </GhostButton>
        <GhostButton block onClick={tryCommand} aria-pressed={state === "listening"}>
          {t.a11y.sampleTry}
        </GhostButton>
      </div>
      {(msg || noRec) && (
        <Hint tone={noRec ? "soft" : "plain"} icon={false} role="status">
          {msg || t.a11y.noRecognition}
        </Hint>
      )}
    </Card>
  );
}

/* ───────────── every option on its own ("Alohida sozlamalar") ───────────── */

function OptionSwitch({ k, label }: { k: keyof A11ySettings; label: string }) {
  const on = useA11y((s) => !!s[k]);
  const set = useA11y((s) => s.set);
  return <Switch checked={on} onChange={(v) => set({ [k]: v } as Partial<A11ySettings>)} label={label} />;
}

export function OptionList({ heading = true }: { heading?: boolean }) {
  const rate = useA11y((s) => s.speechRate);
  const scale = useA11y((s) => s.textScale);
  const set = useA11y((s) => s.set);
  return (
    <>
      {heading && <h2 className="m-0 mt-2 font-head text-h3 font-black">{t.a11y.options}</h2>}
      <Card tone="line" className="overflow-hidden">
        <OptionSwitch k="voiceFirst" label={t.a11y.voiceFirst} />
        <OptionSwitch k="highContrast" label={t.a11y.highContrast} />
        <OptionSwitch k="bigCaptions" label={t.a11y.bigCaptions} />
        <OptionSwitch k="vibrate" label={t.a11y.vibrate} />
        <OptionSwitch k="handsFree" label={t.a11y.handsFree} />
        <OptionSwitch k="bigTargets" label={t.a11y.bigTargets} />
        <OptionSwitch k="calm" label={t.a11y.calm} />
        <OptionSwitch k="dyslexiaFont" label={t.a11y.dyslexiaFont} />
        <OptionSwitch k="typedBoard" label={t.a11y.typedBoard} />
        <OptionSwitch k="untimed" label={t.a11y.untimed} />
      </Card>
      <Card tone="line" className="flex flex-wrap items-center justify-between gap-stack px-4 py-3.5">
        <span className="text-body font-extrabold">{t.a11y.textScale}</span>
        <SegmentedControl label={t.a11y.textScale} options={SCALES.map((v) => ({ value: String(v), label: t.a11y.scale(v) }))} value={String(scale)} onChange={(v) => set({ textScale: Number(v) as (typeof SCALES)[number] })} />
      </Card>
      <Card tone="line" className="px-4 py-3.5">
        <label htmlFor="a11y-rate" className="mb-2 flex items-center justify-between text-body font-extrabold">
          {t.a11y.speechRate} <span className="text-cta">{rate.toFixed(2)}×</span>
        </label>
        <input
          id="a11y-rate"
          type="range"
          min={RATE_MIN}
          max={RATE_MAX}
          step={0.05}
          value={rate}
          aria-valuetext={`${rate.toFixed(2)} marta`}
          onChange={(e) => set({ speechRate: clampRate(Number(e.target.value)) })}
          className="h-11 w-full accent-cta"
        />
      </Card>
      <Card tone="line" className="px-4 py-3.5 text-small leading-snug font-bold text-mut">
        <div className="mb-1 font-head text-body font-black text-ink">{t.a11y.commandsTitle}</div>
        {t.a11y.commands}
        <p className="mt-2 mb-0">{t.a11y.osNote}</p>
      </Card>
    </>
  );
}

/** "Alohida sozlamalar" behind a disclosure (the /qulaylik page keeps to one screen until it is opened). */
export function OptionsDisclosure() {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
        className="ui-ring flex min-h-tap w-full items-center gap-2 rounded-sm bg-transparent px-1 text-left font-head text-body font-black text-ink"
        data-testid="a11y-more"
      >
        {t.a11y.options}
        <ChevronIcon className={`ml-auto text-mut transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div id={panel} className="flex flex-col gap-stack">
          <OptionList heading={false} />
        </div>
      )}
    </>
  );
}

const SCALES = [1, 1.25, 1.5] as const;

/** The colour choices of mockup 13, drawn as swatches (the chosen one gets a thick ink outline). */
const COLOR_SWATCHES = [
  { key: "plain", contrast: false, label: ui.v2.colorsPlain, cls: "bg-paper text-ink border-2 border-line" },
  { key: "contrast", contrast: true, label: ui.v2.colorsContrast, cls: "bg-ink text-white border-2 border-ink" },
  // TODO(a11y): "Iliq" (warm, brown swatch) from the mockup goes HERE as a third swatch. It needs a new warm-palette
  // setting in src/lib/a11y/settings.ts (owned by the accessibility role) — not added on purpose, see REPORT.md.
] as const;

/** The top card of /qulaylik (mockup 13): text size stepper · colours (high contrast) · board writing (typed board). */
export function QuickSettings() {
  const scale = useA11y((s) => s.textScale);
  const contrast = useA11y((s) => !!s.highContrast);
  const typed = useA11y((s) => !!s.typedBoard);
  const set = useA11y((s) => s.set);
  const i = Math.max(0, SCALES.indexOf(scale as (typeof SCALES)[number]));
  const step = "ui-ring grid size-11 flex-none place-items-center rounded-xl border-2 border-line bg-card font-head text-h3 font-black text-ink disabled:opacity-40";
  return (
    <Card tone="line" className="flex flex-col gap-3 rounded-lg p-4" data-testid="a11y-quick">
      <div>
        <div id="q-scale" className="mb-1.5 text-small font-extrabold">
          {t.a11y.textScale}
        </div>
        <div className="flex items-center justify-between gap-stack" role="group" aria-labelledby="q-scale">
          <button type="button" className={step} aria-label={ui.v2.smaller} disabled={i === 0} onClick={() => set({ textScale: SCALES[i - 1] })}>
            −
          </button>
          <output className="font-head text-h1 font-black" aria-live="polite">
            {t.a11y.scale(SCALES[i])}
          </output>
          <button type="button" className={step} aria-label={ui.v2.bigger} disabled={i === SCALES.length - 1} onClick={() => set({ textScale: SCALES[i + 1] })}>
            +
          </button>
        </div>
      </div>
      <div>
        <div id="q-colors" className="mb-1.5 text-small font-extrabold">
          {ui.v2.colors}
        </div>
        <div role="radiogroup" aria-labelledby="q-colors" className="grid grid-cols-2 gap-stack">
          {COLOR_SWATCHES.map((c) => {
            const on = contrast === c.contrast;
            return (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ highContrast: c.contrast })}
                className={`ui-ring min-h-11 rounded-tile px-2 font-head text-body font-black ${c.cls} ${on ? "outline-3 outline-offset-2 outline-ink" : ""}`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-stack gap-y-2">
        <span className="text-small font-extrabold">{ui.v2.board}</span>
        <SegmentedControl
          label={ui.v2.board}
          options={[
            { value: "hand", label: ui.v2.boardHand },
            { value: "print", label: ui.v2.boardPrint },
          ]}
          value={typed ? "print" : "hand"}
          onChange={(v) => set({ typedBoard: v === "print" })}
        />
      </div>
    </Card>
  );
}

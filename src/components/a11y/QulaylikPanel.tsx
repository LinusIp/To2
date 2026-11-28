"use client";
// "Qulaylik": the 4 big presets + every option on its own. Used in Sozlamalar and on /qulaylik
// (the "Sizga qanday qulay?" step after onboarding). Buddy UI v2 look (docs/mockups/v2/13-qulaylik.png, #5 restyle):
// QuickSettings card (text size · colours · board writing), warm preset cards, green switches. Behaviour = #11's.
import { t } from "@/i18n/uz";
import { useEffect, useRef, useState } from "react";
import { PRESETS, RATE_MAX, RATE_MIN, clampRate, useA11y, type A11ySettings, type PresetId } from "@/lib/a11y/settings";
import { parseVoiceCommand } from "@/lib/a11y/commands";
import { listenForCommands, recognitionSupported } from "@/lib/a11y/recognition";
import { sayAloud } from "@/lib/a11y/speech";
import { ui } from "@/i18n/uz-ui";

const PRESET_ICONS: Record<PresetId, string> = {
  // eye · ear · hand · leaf (simple line icons, aria-hidden — the title says it)
  vision: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  hearing: "M6 8.5a6 6 0 0 1 12 0c0 3-2 4-3 5.5s-1 4.5-4 4.5a3 3 0 0 1-3-3M9.5 9a2.5 2.5 0 0 1 5 0",
  motor: "M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-2a1.5 1.5 0 0 1 3 0V12M14 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3 15a1.6 1.6 0 0 1 2.6-1.8L8 15",
  focus: "M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l7-7",
};
/** v2 switch track: green on (white knob 6.4:1), warm grey off (3.7:1 on white — non-text AA) */
const Track = ({ on }: { on: boolean }) => (
  <span className={`relative h-[32px] w-[54px] flex-none rounded-full transition-colors ${on ? "bg-cta" : "bg-[#8c8376]"}`} aria-hidden>
    <span className="absolute top-[3px] h-[26px] w-[26px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,.2)] transition-all" style={{ left: on ? 25 : 3 }} />
  </span>
);
const ORDER: PresetId[] = ["vision", "hearing", "motor", "focus"];

function Switch({ k, label }: { k: keyof A11ySettings; label: string }) {
  const on = useA11y((s) => !!s[k]);
  const set = useA11y((s) => s.set);
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set({ [k]: !on } as Partial<A11ySettings>)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-4 text-left font-[inherit] text-[16px] font-extrabold text-ink [&+&]:border-t [&+&]:border-line">
      <span className="flex-1">{label}</span>
      <Track on={on} />
    </button>
  );
}

/** What a profile switched on, in words: "ovozli o'qish, katta yozuv (150%)…" */
export function enabledList(id: PresetId): string {
  return (Object.keys(PRESETS[id]) as (keyof A11ySettings)[])
    .map((k) => (t.a11y.short as Record<string, string>)[k])
    .filter(Boolean)
    .join(", ");
}

export function PresetCards() {
  const presets = useA11y((s) => s.presets);
  const toggle = useA11y((s) => s.toggle);
  const [noRec, setNoRec] = useState(false);
  useEffect(() => setNoRec(!recognitionSupported()), []);
  return (
    <>
      <h2 className="m-0 mt-1 text-[13px] font-extrabold tracking-[0.08em] text-mut uppercase">{ui.v2.presetsLabel}</h2>
      <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={t.a11y.ask}>
        {ORDER.map((id) => {
          const on = presets.includes(id);
          const p = t.a11y.presets[id];
          return (
            <button
              key={id}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => toggle(id)}
              data-testid={`preset-${id}`}
              className={`card flex min-h-[96px] cursor-pointer items-center gap-3.5 rounded-[24px] border-[3px] p-4 text-left font-[inherit] ${on ? "border-ink" : "border-transparent"}`}
            >
              <span className="grid h-14 w-14 flex-none place-items-center rounded-[16px] bg-tan-soft text-ink" aria-hidden>
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={PRESET_ICONS[id]} />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-head text-[18px] leading-tight font-extrabold text-ink">{p.title}</span>
                {!on && <span className="mt-1 block text-[14px] leading-snug font-bold text-mut">{p.body}</span>}
                {on && (
                  <span className="mt-1 block text-[14px] leading-snug font-extrabold text-cta" data-testid={`preset-${id}-enabled`}>
                    {t.a11y.enabled} {enabledList(id)}
                  </span>
                )}
                {on && id === "motor" && noRec && <span className="mt-2 block rounded-xl bg-[#fff4e8] px-2.5 py-2 text-[13px] leading-snug font-extrabold text-[#9a3412]">{t.a11y.noRecognition}</span>}
              </span>
              {/* a switch, not a radio: several profiles can be on together */}
              <Track on={on} />
            </button>
          );
        })}
      </div>
      <SampleTest />
      <p className="m-0 text-[14px] leading-snug font-bold text-mut" data-testid="a11y-device-only">
        {t.a11y.deviceOnly}
      </p>
    </>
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
    <div className="card flex flex-col gap-2.5 px-4 py-3.5" data-testid="a11y-sample">
      <div className="text-[16px] font-black">{t.a11y.sampleTitle}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" className="btn w-full" onClick={() => void sayAloud(t.a11y.sampleLine)}>
          {t.a11y.sampleHear}
        </button>
        <button type="button" className="btn w-full" onClick={tryCommand} aria-pressed={state === "listening"}>
          {t.a11y.sampleTry}
        </button>
      </div>
      {(msg || noRec) && (
        <p role="status" className={`m-0 text-[14px] leading-snug font-extrabold ${noRec ? "text-[#9a3412]" : "text-ink"}`}>
          {msg || t.a11y.noRecognition}
        </p>
      )}
    </div>
  );
}

export function OptionList() {
  const rate = useA11y((s) => s.speechRate);
  const scale = useA11y((s) => s.textScale);
  const set = useA11y((s) => s.set);
  return (
    <>
      <h2 className="m-0 mt-2 text-[18px] font-black">{t.a11y.options}</h2>
      <div className="card overflow-hidden">
        <Switch k="voiceFirst" label={t.a11y.voiceFirst} />
        <Switch k="highContrast" label={t.a11y.highContrast} />
        <Switch k="bigCaptions" label={t.a11y.bigCaptions} />
        <Switch k="vibrate" label={t.a11y.vibrate} />
        <Switch k="handsFree" label={t.a11y.handsFree} />
        <Switch k="bigTargets" label={t.a11y.bigTargets} />
        <Switch k="calm" label={t.a11y.calm} />
        <Switch k="dyslexiaFont" label={t.a11y.dyslexiaFont} />
        <Switch k="typedBoard" label={t.a11y.typedBoard} />
        <Switch k="untimed" label={t.a11y.untimed} />
      </div>
      <div className="card px-4 py-3.5">
        <div id="a11y-scale" className="mb-2.5 text-[16px] font-extrabold">
          {t.a11y.textScale}
        </div>
        <div role="radiogroup" aria-labelledby="a11y-scale" className="grid grid-cols-3 gap-2">
          {([1, 1.25, 1.5] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={scale === v} onClick={() => set({ textScale: v })} className={`h-12 rounded-[16px] text-[17px] font-black ${scale === v ? "bg-ink text-white" : "bg-soft text-ink"}`}>
              {t.a11y.scale(v)}
            </button>
          ))}
        </div>
      </div>
      <div className="card px-4 py-3.5">
        <label htmlFor="a11y-rate" className="mb-2 flex items-center justify-between text-[16px] font-extrabold">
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
          className="h-11 w-full accent-[#2c6b35]"
        />
      </div>
      <div className="card px-4 py-3.5 text-[14px] leading-snug font-bold text-mut">
        <div className="mb-1 text-[16px] font-black text-ink">{t.a11y.commandsTitle}</div>
        {t.a11y.commands}
        <p className="mt-2 mb-0">{t.a11y.osNote}</p>
      </div>
    </>
  );
}

const SCALES = [1, 1.25, 1.5] as const;

/** Segmented pair (two radios), v2 look: the chosen one is ink. */
function Pair({ label, a, b, value, onChange }: { label: string; a: string; b: string; value: boolean; onChange: (v: boolean) => void }) {
  const opts: [string, boolean][] = [
    [a, false],
    [b, true],
  ];
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {opts.map(([txt, v]) => (
        <button
          key={txt}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`h-12 rounded-[16px] border-2 text-[16px] font-extrabold ${value === v ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}
        >
          {txt}
        </button>
      ))}
    </div>
  );
}

/** The top card of /qulaylik (mockup 13): text size stepper · colours (high contrast) · board writing (typed board). */
export function QuickSettings() {
  const scale = useA11y((s) => s.textScale);
  const contrast = useA11y((s) => !!s.highContrast);
  const typed = useA11y((s) => !!s.typedBoard);
  const set = useA11y((s) => s.set);
  const i = Math.max(0, SCALES.indexOf(scale as (typeof SCALES)[number]));
  return (
    <section className="card flex flex-col gap-4 rounded-[28px] p-4" data-testid="a11y-quick">
      <div>
        <div id="q-scale" className="mb-2 text-[16px] font-extrabold">
          {t.a11y.textScale}
        </div>
        <div className="flex items-center justify-between gap-3" role="group" aria-labelledby="q-scale">
          <button type="button" className="btn h-12 w-12 min-w-0 px-0 text-[22px]" aria-label={ui.v2.smaller} disabled={i === 0} onClick={() => set({ textScale: SCALES[i - 1] })}>
            −
          </button>
          <output className="font-head text-[30px] font-extrabold" aria-live="polite">
            {t.a11y.scale(SCALES[i])}
          </output>
          <button type="button" className="btn h-12 w-12 min-w-0 px-0 text-[22px]" aria-label={ui.v2.bigger} disabled={i === SCALES.length - 1} onClick={() => set({ textScale: SCALES[i + 1] })}>
            +
          </button>
        </div>
      </div>
      <div>
        <div className="mb-2 text-[16px] font-extrabold">{ui.v2.colors}</div>
        <Pair label={ui.v2.colors} a={ui.v2.colorsPlain} b={ui.v2.colorsContrast} value={contrast} onChange={(v) => set({ highContrast: v })} />
      </div>
      <div>
        <div className="mb-2 text-[16px] font-extrabold">{ui.v2.board}</div>
        <Pair label={ui.v2.board} a={ui.v2.boardHand} b={ui.v2.boardPrint} value={typed} onChange={(v) => set({ typedBoard: v })} />
      </div>
    </section>
  );
}

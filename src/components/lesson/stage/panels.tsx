"use client";
// The v4 lesson's bottom-panel pieces (mockup/project/Lesson*.dc.html): the tutor row, the karaoke caption, the
// talk bar, choice tiles, the keypad, the listening card and the hint / right sheets. Tokens + v4 primitives only.
import { memo, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { lessonUz as L } from "@/i18n/uz-lesson";
import { Icon, BackspaceIcon } from "@/components/ui/icons";
import { MainButton } from "@/components/ui/Button";
import { FeedbackSheet } from "@/components/ui/v4";
import type { AskStep } from "@/lib/lesson/script";
/** What the tutor is doing (the label next to its name). */
export type TutorMode = "speaking" | "writing" | "listening" | "waiting" | "thinking";

/** The tutor's name, three level bars (moving while it talks), and what it is doing. */
export function TutorRow({ name, face, mode, ready, children }: { name: string; face: string; mode: TutorMode; ready: boolean; children?: React.ReactNode }) {
  const live = mode === "speaking" || mode === "writing" || mode === "listening";
  return (
    // One line at 100 % text (mockup): the mode label takes what is left and breaks onto 2 lines ("doskaga / yozmoqda")
    // so "Xabar" + "Qayta" stay on row 1. With bigger text (html[data-text], lesson.css) the row wraps again: at 360 px
    // with 150 % text the buttons drop to their own line instead of off-screen (QA M1).
    <div className="lesson-tutor-row flex min-h-tap items-center gap-x-2 gap-y-1" data-testid="tutor-row">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={face} alt="" width={30} height={30} className="size-[30px] flex-none rounded-pill bg-ground-2 object-cover" />
      <span className="flex-none text-[15px] font-black text-cta">{name}</span>
      <span className={`lesson-bars flex-none ${live ? "live" : ""}`} aria-hidden>
        <span />
        <span />
        <span />
      </span>
      <span className="lesson-tutor-mode min-w-0 flex-1 text-[13px] leading-[1.2] font-extrabold text-mut" role="status" aria-live="polite" data-testid="tutor-mode">
        {ready ? L.mode[mode] : L.loading}
      </span>
      {children && <span className="ml-auto flex flex-none items-center gap-1">{children}</span>}
    </div>
  );
}

/**
 * Karaoke caption: the words already spoken are ink, the rest faint. `progress()` is read every frame; spans only
 * change class when the spoken word count changes (no React renders while talking). Screen readers get the whole line.
 */
export const Caption = memo(function Caption({ text, progress, small }: { text: string; progress: () => number; small?: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text ? text.split(/\s+/) : [];
  useEffect(() => {
    const p = ref.current;
    if (!p) return;
    const spans = [...p.querySelectorAll<HTMLSpanElement>("span[data-w]")];
    const ends: number[] = [];
    let at = 0;
    for (const w of words) {
      at += w.length + 1;
      ends.push(at);
    }
    const total = Math.max(1, at);
    let shown = -1;
    let raf = 0;
    const tick = () => {
      const chars = progress() * total;
      // a word lights up when the voice reaches its middle
      let n = 0;
      while (n < ends.length && ends[n] - (words[n].length + 1) / 2 <= chars) n++;
      if (n !== shown) {
        shown = n;
        spans.forEach((s, i) => s.classList.toggle("said", i < n));
      }
      if (n < ends.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <p ref={ref} className={`lesson-caption m-0 ${small ? "small" : ""}`} data-testid="caption" aria-live="polite">
      {/* keyed by line: a new line gets fresh spans, never the last line's lit words for a frame (QA m2) */}
      {words.map((w, i) => (
        <span key={`${i}:${text}`} data-w>
          {w}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </p>
  );
});

/** the click of a press comes within a few ms of the finger lifting; after this the next click is a new one */
const SAME_PRESS_MS = 400;

/**
 * The press that opens the mic must not also press what takes its place. A finger's tap ends in a click on whatever is
 * under it by then: the listening card's stop button, which has just replaced the talk button. While the mic was still
 * opening, that click closed it without a word. So the one click this press makes is dropped; the next press is free.
 * (Not told apart by `detail`: Chrome gives this click detail 0, like a keyboard's.)
 */
function swallowClickOfThisPress() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const drop = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    end();
  };
  const lifted = () => {
    clearTimeout(timer);
    timer = setTimeout(end, SAME_PRESS_MS);
  };
  const end = () => {
    clearTimeout(timer);
    window.removeEventListener("click", drop, true);
    window.removeEventListener("pointerup", lifted, true);
    window.removeEventListener("pointercancel", lifted, true);
    window.removeEventListener("pointerdown", end, true);
  };
  window.addEventListener("click", drop, true);
  window.addEventListener("pointerup", lifted, true);
  window.addEventListener("pointercancel", lifted, true);
  // a new press ends this one (added after this pointerdown has passed the window, so it only hears the next)
  window.addEventListener("pointerdown", end, true);
}

/** Push to talk: press and hold → listen, release → send; a short tap opens the listening card (tap again to send). */
/** The mic button: hold it (> 450 ms) and release to send, or tap it and tap the stop button. `onTalkStart(true)` on a
 * press (it may become a hold), `(false)` from the keyboard (always tap mode). */
export function TalkBar({ onTalkStart, onTalkEnd, onKeyboard, keyboardPressed, disabled }: { onTalkStart: (held: boolean) => void; onTalkEnd: (held: boolean) => void; onKeyboard: () => void; keyboardPressed?: boolean; disabled?: boolean }) {
  const down = useRef(0);
  // the latest handlers: the release may arrive after this bar is unmounted (the listening card replaces it)
  const cb = useRef({ onTalkEnd });
  cb.current = { onTalkEnd };
  const start = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button > 0) return;
    e.preventDefault();
    down.current = performance.now();
    const release = () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      if (!down.current) return;
      const held = performance.now() - down.current > 450;
      down.current = 0;
      cb.current.onTalkEnd(held);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    swallowClickOfThisPress();
    onTalkStart(true);
  };
  return (
    <div className="flex gap-3">
      <MainButton
        className="lesson-talk min-w-0 flex-1"
        aria-label={L.talkAria}
        disabled={disabled}
        onPointerDown={start}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            onTalkStart(false);
            onTalkEnd(false);
          }
        }}
        icon={<Icon name="mic" size={22} />}
        data-testid="talk"
      >
        {L.talk}
      </MainButton>
      <button type="button" className="lesson-square ui-ring" aria-label={L.typeAria} title={L.typeAria} aria-pressed={keyboardPressed} onClick={onKeyboard} data-testid="keyboard">
        <Icon name="kb" size={24} />
      </button>
    </div>
  );
}

/** 2–4 big answer tiles in one row (LessonAsk). */
export function ChoiceRow({ ask, picked, right = null, wrong = [], onPick, disabled }: { ask: AskStep; picked: string | null; /** the right answer once given (green) */ right?: string | null; /** wrong picks (amber, disabled) */ wrong?: readonly string[]; onPick: (c: string) => void; disabled?: boolean }) {
  const choices = ask.expect.choices ?? [];
  const long = choices.some((c) => c.length > 6);
  return (
    <div role="group" aria-label={L.choices} className={`lesson-choices mb-3 grid gap-2.5 ${long ? "grid-cols-1" : choices.length === 4 ? "grid-cols-4" : choices.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
      {choices.map((c, i) => (
        <button
          key={c}
          type="button"
          className={`lesson-choice ui-ring ${long ? "long" : ""}`}
          data-state={right === c ? "right" : wrong.includes(c) ? "wrong" : picked === c ? "picked" : "idle"}
          disabled={disabled || wrong.includes(c) || right != null}
          onClick={() => onPick(c)}
          data-testid={`choice-${i}`}
        >
          {c}
        </button>
      ))}
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "/", "0", "⌫"] as const;

/** Typed answer (LessonType): the field + Yuborish + a 3×4 keypad (no system keyboard on phones). */
export function TypePanel({ ask, onSend, disabled }: { ask: AskStep; onSend: (v: string) => void; disabled?: boolean }) {
  const [v, setV] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => setV(""), [ask.id]);
  // a phrase to say (speaking lessons): the phone's own keyboard, a whole English line, no number keypad
  if (ask.expect.kind === "phrase") {
    const sendText = () => v.trim() && onSend(v.trim());
    return (
      <div className="flex flex-col">
        <label htmlFor="lesson-answer" className="sr-only">
          {L.answer}
        </label>
        <div className="flex items-center gap-2.5">
          <input
            id="lesson-answer"
            className="lesson-input min-w-0 flex-1"
            value={v}
            inputMode="text"
            lang="en"
            autoComplete="off"
            autoCapitalize="sentences"
            spellCheck={false}
            maxLength={100}
            autoFocus
            placeholder={ask.expect.prompt ?? ""}
            onChange={(e) => setV(e.target.value.slice(0, 100))}
            onKeyDown={(e) => e.key === "Enter" && sendText()}
            data-testid="answer-input"
          />
          <MainButton block={false} className="lesson-send" onClick={sendText} disabled={disabled || !v.trim()} data-testid="send">
            {L.send}
          </MainButton>
        </div>
      </div>
    );
  }
  const press = (k: string) => {
    if (k === "⌫") setV((s) => s.slice(0, -1));
    else setV((s) => (s.length < 12 ? s + k : s));
  };
  const send = () => v.trim() && onSend(v.trim());
  return (
    <div className="flex flex-col">
      <label htmlFor="lesson-answer" className="sr-only">
        {L.answer}
      </label>
      <div className="flex items-center gap-2.5">
        <input
          ref={field}
          id="lesson-answer"
          className="lesson-input min-w-0 flex-1"
          value={v}
          inputMode="none"
          autoComplete="off"
          placeholder={ask.expect.prompt ?? ""}
          onChange={(e) => setV(e.target.value.slice(0, 12))}
          onKeyDown={(e) => e.key === "Enter" && send()}
          data-testid="answer-input"
        />
        <MainButton block={false} className="lesson-send" onClick={send} disabled={disabled || !v.trim()} data-testid="send">
          {L.send}
        </MainButton>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button key={k} type="button" className="lesson-key ui-ring" aria-label={k === "⌫" ? L.backspace : k} onClick={() => press(k)} disabled={disabled} data-testid={`key-${k === "⌫" ? "bs" : k === "/" ? "slash" : k}`}>
            {k === "⌫" ? <BackspaceIcon size={24} /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}

/** LessonListen: a live level meter + what was heard so far, and the big round "stop" mic. */
export function ListenPanel({ heard, level, held, onStop, note, phase }: { heard: string; level: () => number; held: boolean; onStop: () => void; note?: string; /** voiceAsk.ts ListenView phase (e2e reads it) */ phase?: string }) {
  const bars = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const hs = [10, 22, 34, 18, 40, 26, 14, 30, 20, 8, 24, 36, 16];
    const spans = bars.current ? [...bars.current.children] as HTMLElement[] : [];
    const t0 = performance.now();
    const tick = (now: number) => {
      const l = Math.min(1, level());
      spans.forEach((s, i) => {
        const wob = 0.55 + 0.45 * Math.sin((now - t0) / 140 + i * 1.7);
        s.style.transform = `scaleY(${Math.max(0.18, Math.min(1, (0.25 + l * 1.1) * wob * (hs[i] / 40) * 1.6))})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [level]);
  return (
    <>
      <div className="lesson-listen mt-3.5" data-testid="listen" data-phase={phase}>
        <div ref={bars} className="lesson-meter" aria-hidden>
          {Array.from({ length: 13 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
        <div className="text-[18px] font-extrabold text-success-ink" aria-live="polite" data-testid="heard">
          {heard ? `“${heard}…”` : note ?? "…"}
        </div>
      </div>
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-2.5">
        <button type="button" className="lesson-mic-big ui-ring" aria-label={L.stopTalk} onClick={onStop} disabled={phase === "sending" || phase === "heard"} data-testid="stop-talk">
          <Icon name="mic" size={34} />
        </button>
        <span className="text-[13px] font-extrabold text-mut">{held ? L.releaseToSend : L.tapToSend}</span>
      </div>
    </>
  );
}

/** LessonHint: the amber sheet (never red) with the hint for this miss; after 2 misses also "Javobni ko‘rsat". */
export function HintSheet({ hint, canShow, onRetry, onShow }: { hint: string; canShow: boolean; onRetry: () => void; onShow: () => void }) {
  return (
    <div className="lesson-sheet" data-testid="hint-sheet">
      {canShow && (
        <button type="button" className="lesson-show ui-ring" onClick={onShow} data-testid="show-answer">
          {L.showAnswer}
        </button>
      )}
      <FeedbackSheet kind="hint" title={L.hintTitle} detail={hint} action={{ label: L.retry, onClick: onRetry }} />
    </div>
  );
}

/** LessonRight: the green sheet, +XP and the combo, "Davom etish". */
export function RightSheet({ xp, combo, onNext }: { xp: number; combo: number; onNext: () => void }) {
  return (
    <div className="lesson-sheet" data-testid="right-sheet">
      <FeedbackSheet kind="right" title={L.right} detail={L.rightDetail(xp, combo)} action={{ label: L.next, onClick: onNext }} />
    </div>
  );
}

/** A typed question in the middle of the explanation (the keyboard button on the talk bar). */
export function QuestionField({ onSend, onCancel }: { onSend: (q: string) => void; onCancel: () => void }) {
  const [v, setV] = useState("");
  const send = () => v.trim() && onSend(v.trim());
  return (
    <>
      <div className="flex-1" />
      <label htmlFor="lesson-question" className="mb-1.5 text-[13px] font-extrabold text-mut">
        {L.questionLabel}
      </label>
      <div className="flex items-center gap-2.5">
        <input
          id="lesson-question"
          className="lesson-input small min-w-0 flex-1"
          value={v}
          autoFocus
          maxLength={300}
          enterKeyHint="send"
          placeholder={L.questionPlaceholder}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
            if (e.key === "Escape") onCancel();
          }}
          data-testid="question-input"
        />
        <MainButton block={false} className="lesson-send" onClick={send} disabled={!v.trim()}>
          {L.send}
        </MainButton>
      </div>
      <button type="button" className="mt-2 min-h-tap self-center px-3 text-[13px] font-extrabold text-brand ui-ring" onClick={onCancel}>
        {L.cancel}
      </button>
    </>
  );
}

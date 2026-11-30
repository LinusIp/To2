"use client";
// "Savol berish": hold to speak, release to send; a quick tap toggles (tap again to send). Space bar on desktop.
import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { MicIcon } from "@/components/ui/icons";

export default function MicButton({
  onStart,
  onStop,
  listening,
  disabled,
  secondary = false,
}: {
  onStart: () => Promise<boolean> | void;
  onStop: () => void;
  listening: boolean;
  disabled?: boolean;
  /** white instead of green: another green button (Tekshir / Yuborish) is the main action right now */
  secondary?: boolean;
}) {
  const downAt = useRef(0);
  const [toggled, setToggled] = useState(false);
  const active = useRef(false);

  const start = async () => {
    if (disabled || active.current) return;
    active.current = true;
    downAt.current = performance.now();
    const ok = await onStart();
    if (ok === false) active.current = false;
  };
  const stop = () => {
    if (!active.current) return;
    active.current = false;
    setToggled(false);
    onStop();
  };

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || typing(e)) return;
      e.preventDefault();
      void start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || typing(e)) return;
      e.preventDefault();
      stop();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  });

  return (
    <button
      type="button"
      aria-label={listening ? t.lessonUi.stop : t.lesson.mic}
      title={t.lessonUi.askHint}
      aria-pressed={listening}
      disabled={disabled}
      // v2 look (MainButton / GhostButton classes): green = the main action; white while Tekshir / Yuborish is the main
      // one; gold with ink text while listening (so the state is never colour-only: the label says "Tinglayapman…")
      className={`ui-ring ui-hover min-w-0 flex-1 touch-none select-none ${
        listening ? "v2-main bg-gold! text-ink! shadow-[0_var(--press-lg)_0_var(--color-gold-dark)]!" : secondary ? "v2-ghost inline-flex items-center justify-center gap-2.5 px-5" : "v2-main"
      }`}
      data-listening={listening || undefined}
      onPointerDown={(e) => {
        e.preventDefault();
        if (toggled) return stop();
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        void start();
      }}
      onPointerUp={() => {
        if (!active.current) return;
        if (performance.now() - downAt.current < 350) return setToggled(true);
        stop();
      }}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <MicIcon size={22} />
      {listening ? t.lessonUi.listening : t.lessonUi.askShort}
    </button>
  );
}

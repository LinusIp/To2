"use client";
// Tiny toast system: toast("Saqlandi!", "success") from anywhere; <Toaster/> renders them (aria-live).
// Optional 4th arg: { sub, icon } adds a second, smaller line under the text and a leading icon (e.g. the unit path's
// "Avval 4-darsni tugating" + "4. Natural sonlarni bo'lish"). Existing one-line callers are unchanged.
import { useSyncExternalStore, type ReactNode } from "react";

type Tone = "info" | "success" | "error";
interface Item {
  id: number;
  text: string;
  tone: Tone;
  sub?: string;
  icon?: ReactNode;
}
let items: Item[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function toast(text: string, tone: Tone = "info", ms = 2600, opts: { sub?: string; icon?: ReactNode } = {}) {
  const id = ++seq;
  items = [...items, { id, text, tone, sub: opts.sub, icon: opts.icon }].slice(-3);
  emit();
  setTimeout(() => {
    items = items.filter((i) => i.id !== id);
    emit();
  }, ms);
}

// v4: ink / green / amber (never red); white text on each ≥ 4.5:1
const TONE: Record<Tone, string> = {
  info: "bg-ink text-white shadow-[0_4px_0_var(--color-ink-2)]",
  success: "bg-cta text-white shadow-press-cta",
  error: "bg-wrong text-white shadow-press-wrong-btn",
};

export function Toaster() {
  const list = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
    () => items,
    () => items,
  );
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h,84px)+20px)] z-50 flex flex-col-reverse items-center gap-2 px-4 md:bottom-8">
      {list.map((i) => (
        <div
          key={i.id}
          role={i.tone === "error" ? "alert" : "status"}
          className={`toast-up max-w-full rounded-tile px-5 py-3 text-small font-black ${i.icon ? "flex items-center gap-2.5 pl-3.5" : ""} ${TONE[i.tone]}`}
        >
          {i.icon && (
            <span aria-hidden className="flex flex-none">
              {i.icon}
            </span>
          )}
          {i.sub ? (
            <span className="min-w-0">
              <span className="block">{i.text}</span>
              <span className="block text-[13px] leading-snug font-bold text-edge">{i.sub}</span>
            </span>
          ) : (
            i.text
          )}
        </div>
      ))}
    </div>
  );
}

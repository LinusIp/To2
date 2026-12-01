"use client";
// Tiny toast system: toast("Saqlandi!", "success") from anywhere; <Toaster/> renders them (aria-live).
import { useSyncExternalStore } from "react";

type Tone = "info" | "success" | "error";
interface Item {
  id: number;
  text: string;
  tone: Tone;
}
let items: Item[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function toast(text: string, tone: Tone = "info", ms = 2600) {
  const id = ++seq;
  items = [...items, { id, text, tone }].slice(-3);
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
          className={`toast-up max-w-full rounded-tile px-5 py-3 text-small font-black ${TONE[i.tone]}`}
        >
          {i.text}
        </div>
      ))}
    </div>
  );
}

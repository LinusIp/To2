"use client";
// toast("Saqlandi!", "success") from anywhere. Drawn by shadcn/ui's Sonner (./sonner, owner's pick, 15 Dec 2026).
// Optional 4th arg: { sub, icon } adds a second, smaller line under the text and its own icon (e.g. the topic page's
// "Avval 4-darsni tugating" + "4. Natural sonlarni bo'lish").
import type { ReactNode } from "react";
import { toast as sonner } from "sonner";

type Tone = "info" | "success" | "error";

export function toast(text: string, tone: Tone = "info", ms = 2600, opts: { sub?: string; icon?: ReactNode } = {}) {
  // Sonner's list is already a polite live region: the status role names the message, only errors interrupt
  const body = (
    <span role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? undefined : "off"} className="block min-w-0">
      <span className="block">{text}</span>
      {opts.sub && <span className="mt-0.5 block text-[13px] leading-snug font-bold text-ink-2">{opts.sub}</span>}
    </span>
  );
  sonner[tone](body, { duration: ms, ...(opts.icon ? { icon: opts.icon } : {}) });
}

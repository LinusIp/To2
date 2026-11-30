"use client";
// Bottom sheet (phones) / centred dialog (≥ 768 px). Esc, the backdrop or the ✕ closes it.
// Focus moves into the sheet when it opens, Tab stays inside it, and focus returns to the opener when it closes.
// Slide-in / fade are off under reduced motion and calm mode (globals.css .sheet / .backdrop).
// `Sheet` is the old name of the same component.
import { useEffect, useRef, type ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { ExitButton } from "./ExitButton";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BottomSheet({ open, onClose, title, description, footer, children }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; footer?: ReactNode; children?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const el = panel.current;
    el?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !el) return;
      const f = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", k);
    return () => {
      window.removeEventListener("keydown", k);
      opener?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label={ui.close} tabIndex={-1} className="backdrop absolute inset-0 border-0 bg-scrim" onClick={onClose} />
      <div ref={panel} className="sheet relative w-full max-w-[520px] rounded-t-lg bg-card px-gutter pt-3 pb-[max(20px,env(safe-area-inset-bottom))] shadow-float md:rounded-lg md:pb-6">
        <div className="mx-auto mb-2 h-1.5 w-12 rounded-pill bg-edge md:hidden" aria-hidden />
        <div className="mb-3 flex items-start gap-3">
          <div className="min-w-0 flex-1 pt-2">
            <h2 className="t-h2 m-0">{title}</h2>
            {description && <p className="t-small m-0 mt-1 text-mut">{description}</p>}
          </div>
          <ExitButton onClick={onClose} label={ui.close} className="flex-none" />
        </div>
        {children}
        {footer && <div className="mt-section flex flex-col gap-stack">{footer}</div>}
      </div>
    </div>
  );
}

/** @deprecated old name — same component */
export const Sheet = BottomSheet;

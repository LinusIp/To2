"use client";
// Bottom sheet (phones) / centred dialog (≥ 768 px). Esc, the backdrop or the ✕ closes it.
// Focus moves into the sheet when it OPENS (false → true only — a parent re-render or a new inline `onClose` never moves
// it again), Tab stays inside it, and focus returns to the opener when it closes. Rules: keys.ts (openEdge, trapTab).
// Slide-in / fade are off under reduced motion and calm mode (globals.css .sheet / .backdrop).
// `Sheet` is the old name of the same component.
import { useEffect, useRef, type ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { ExitButton } from "./ExitButton";
import { openEdge, trapTab } from "./keys";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BottomSheet({ open, onClose, title, description, footer, children }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; footer?: ReactNode; children?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  // latest onClose without re-running effects (callers usually pass an inline arrow)
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const edge = useRef(openEdge());
  const opener = useRef<HTMLElement | null>(null);

  // focus in on open, back to the opener on close — only on the edges. Runs after every render on purpose: openEdge()
  // turns re-renders while open into no-ops, so nothing a parent does can pull focus back to the first button.
  const apply = (step: ReturnType<ReturnType<typeof openEdge>>) => {
    if (step === "focus") {
      opener.current = document.activeElement as HTMLElement | null;
      panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    } else if (step === "restore") {
      opener.current?.focus?.();
      opener.current = null;
    }
  };
  useEffect(() => apply(edge.current(open)));
  // unmounted while open: give focus back (and reset the edge, so a StrictMode remount focuses in again)
  useEffect(() => () => apply(edge.current(false)), []);

  // Esc closes, Tab wraps inside the panel (listener lives only while open)
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const to = trapTab(f.length, f.indexOf(document.activeElement as HTMLElement), e.shiftKey);
      if (to != null) {
        e.preventDefault();
        f[to].focus();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label={ui.close} tabIndex={-1} className="backdrop absolute inset-0 border-0 bg-scrim" onClick={() => closeRef.current()} />
      <div ref={panel} className="sheet relative w-full max-w-[520px] rounded-t-lg bg-card px-gutter pt-3 pb-[max(20px,env(safe-area-inset-bottom))] shadow-float md:rounded-lg md:pb-6">
        <div className="mx-auto mb-2 h-1.5 w-12 rounded-pill bg-edge md:hidden" aria-hidden />
        <div className="mb-3 flex items-start gap-3">
          <div className="min-w-0 flex-1 pt-2">
            <h2 className="t-h2 m-0">{title}</h2>
            {description && <p className="t-small m-0 mt-1 text-mut">{description}</p>}
          </div>
          <ExitButton onClick={() => closeRef.current()} label={ui.close} className="flex-none" />
        </div>
        {children}
        {footer && <div className="mt-section flex flex-col gap-stack">{footer}</div>}
      </div>
    </div>
  );
}

/** @deprecated old name — same component */
export const Sheet = BottomSheet;

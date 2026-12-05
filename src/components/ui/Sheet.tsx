"use client";
// Bottom sheet (phones) / centred dialog (≥ 768 px) — design v4: white, r28 top corners, a 44×5 handle, the scrim dims
// the screen, slides up in .22 s. Esc, the backdrop or the ✕ closes it. `hero` (a face / picture) switches to the centred
// v4 confirm layout (mockup Exit / LessonExit): hero → title → description → footer buttons.
// Focus moves into the sheet when it OPENS (false → true only — a parent re-render or a new inline `onClose` never moves
// it again), Tab stays inside it, and focus returns to the opener when it closes. Rules: keys.ts (openEdge, trapTab).
// On open the PANEL itself takes focus (tabIndex −1, no ring), not its first button: a programmatic focus on a button
// shows the :focus-visible ring after a tap or a deep link (wave 2). Tab / Shift+Tab then reach the first / last button.
// `closeButton="wide"` keeps the ✕ only on ≥ 768 px (the centred dialog, where the phone's drag handle is hidden), so a
// sheet has ONE closing affordance on phones (handle + backdrop + Esc) and a visible close on tablets (v4 Report).
// `title` may be a ReactNode (e.g. an icon + text); the dialog is then named by the heading (aria-labelledby).
// Slide-in / fade are off under reduced motion and calm mode (globals.css .sheet / .backdrop).
// `Sheet` is the old name of the same component.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ui } from "@/i18n/uz-ui";
import { ExitButton } from "./ExitButton";
import { openEdge, trapTab } from "./keys";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BottomSheet({ open, onClose, title, description, footer, hero, children, closeButton = true }: {
  open: boolean;
  onClose: () => void;
  /** a string, or a node (icon + text): then the dialog is named by the heading's text */
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  hero?: ReactNode;
  children?: ReactNode;
  /** the ✕ in the corner: true (default) always; false = never (the footer already has a way out, e.g. v4 Exit);
   *  "wide" = only on ≥ 768 px, where the phone handle is hidden. Esc + backdrop always close. */
  closeButton?: boolean | "wide";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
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
      // the panel, not its first button (no ring on touch); Tab moves on to the buttons (trapTab: −1 → first)
      panel.current?.focus({ preventScroll: true });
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
      // only what is rendered: a hidden control (the ✕ on phones with closeButton="wide") can't take focus
      const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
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
  const close = closeButton === "wide" ? "max-md:hidden!" : ""; // ! : .v2-exit (unlayered) sets display
  const named = typeof title === "string" ? { "aria-label": title } : { "aria-labelledby": titleId };
  // portalled to <body>: a page wrapper with a transform (the page-in animation) would otherwise trap `fixed` and let
  // the tab bar show through over the sheet (To2-qa, Locked)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" {...named}>
      <button type="button" aria-label={ui.close} tabIndex={-1} className="backdrop absolute inset-0 border-0 bg-scrim" onClick={() => closeRef.current()} />
      <div ref={panel} tabIndex={-1} className={`sheet relative outline-none w-full max-w-[520px] rounded-t-panel bg-card px-gutter-lg pt-3.5 pb-[max(28px,calc(16px+env(safe-area-inset-bottom)))] md:rounded-panel md:pb-6 ${hero ? "text-center" : ""}`}>
        <div className="mx-auto mb-3 h-[5px] w-11 rounded-[3px] bg-edge md:hidden" aria-hidden />
        {hero ? (
          <>
            {closeButton && <ExitButton tone="plain" onClick={() => closeRef.current()} label={ui.close} className={`absolute top-3 right-3 ${close}`} />}
            <div className="mx-auto mt-2 flex justify-center">{hero}</div>
            <h2 id={titleId} className="t-h2 m-0 mt-3">
              {title}
            </h2>
            {description && <p className="m-0 mt-1.5 text-[15px] leading-snug font-bold text-mut">{description}</p>}
          </>
        ) : (
          <div className="mb-3 flex items-start gap-3">
            <div className="min-w-0 flex-1 pt-2">
              <h2 id={titleId} className="t-h2 m-0">
                {title}
              </h2>
              {description && <p className="t-small m-0 mt-1 text-mut">{description}</p>}
            </div>
            {closeButton && <ExitButton tone="plain" onClick={() => closeRef.current()} label={ui.close} className={`-mr-2 flex-none ${close}`} />}
          </div>
        )}
        {children}
        {footer && <div className="mt-section flex flex-col gap-stack">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** @deprecated old name — same component */
export const Sheet = BottomSheet;

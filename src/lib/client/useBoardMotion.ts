"use client";
// GSAP motion for the card screens (cards and joined grids, globals.css .v5-join). Subtle on purpose:
//   arrival   nothing moves into place (owner, 15 Dec 2026: no items floating up on a page change); only progress tracks
//             and the week bars fill from zero
//   hover     (mouse) the cell's island lifts 5 px and its ↗ leans out
//   press     the island / icon chip gives a little and springs back (a joined cell itself can't scale: it shares its borders)
// Transforms only, never opacity: half-faded text fails the contrast check.
// Off in calm mode and under prefers-reduced-motion (both are mirrored to html[data-calm], the media query is the backup).
import { useEffect, useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const ART = ".h5-isl, .h5-island, .h5-wave, .v5t-stand";

const still = () => document.documentElement.hasAttribute("data-calm") || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** @param ready the screen has its data */
export function useBoardMotion(root: RefObject<HTMLElement | null>, ready = true) {
  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el || !ready || still()) return;
    const ctx = gsap.context(() => {
      const tracks = el.querySelectorAll(".h5-track i");
      if (tracks.length) gsap.from(tracks, { scaleX: 0, transformOrigin: "0% 50%", duration: 0.8, ease: "power2.out", clearProps: "transform" });
      const bars = el.querySelectorAll(".v5t-bar");
      if (bars.length) gsap.from(bars, { scaleY: 0, transformOrigin: "50% 100%", duration: 0.55, stagger: 0.04, ease: "power3.out", clearProps: "transform" });
    }, el);
    return () => ctx.revert();
  }, [root, ready]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cellOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>(":is(a, button).v5-bento") : null);
    const to = (cell: HTMLElement, sel: string, vars: gsap.TweenVars) => {
      const hit = cell.querySelectorAll(sel);
      if (hit.length && !still()) gsap.to(hit, { overwrite: "auto", ...vars });
    };
    const hover = (on: boolean) => (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const cell = cellOf(e.target);
      if (!cell || cell === cellOf(e.relatedTarget)) return; // still inside the same cell
      to(cell, ART, { y: on ? -5 : 0, duration: 0.35, ease: "power2.out" });
      to(cell, ".v5-go", { x: on ? 2 : 0, y: on ? -2 : 0, duration: 0.25, ease: "power2.out" });
    };
    let pressed: HTMLElement | null = null;
    const down = (e: PointerEvent) => {
      pressed = cellOf(e.target);
      if (pressed) to(pressed, `${ART}, .v5-chip, .v5t-face`, { scale: 0.93, duration: 0.12, ease: "power2.out" });
    };
    const up = () => {
      if (pressed) to(pressed, `${ART}, .v5-chip, .v5t-face`, { scale: 1, duration: 0.4, ease: "back.out(2.5)" });
      pressed = null;
    };
    const over = hover(true);
    const out = hover(false);
    el.addEventListener("pointerover", over);
    el.addEventListener("pointerout", out);
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerover", over);
      el.removeEventListener("pointerout", out);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [root, ready]);
}

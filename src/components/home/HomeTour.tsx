"use client";
// The first-visit tour of Dunyo (testers, 14 Dec 2026: "the dashboard is confusing"): three stops — today's lesson, the
// subjects, the tabs — each lit up with one sentence under or over it. «O‘tkazib yuborish» (or Esc) ends it at any time;
// either way it shows once per device. Automated browsers skip it unless ?tour=1 asks for it.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PrimaryButton } from "@/components/ui/Button";
import { readPref, writePref } from "@/lib/client/prefs";
import { home as S } from "@/i18n/uz-v5-home";

const SEEN = "home-tour";
/** what each stop lights up: the first of these that is on screen (the dock on phones, the side rail on wide screens) */
const STOPS = [['[data-testid="home-today"]'], [".h5-fan"], ['[data-testid="tabbar"]', ".app-sidebar nav"]];
const PAD = 6;

type Box = { top: number; left: number; width: number; height: number };

function targetOf(i: number): Element | null {
  for (const q of STOPS[i]) {
    const el = document.querySelector(q);
    if (el && el.getBoundingClientRect().width > 0) return el;
  }
  return null;
}

export default function HomeTour() {
  const [i, setI] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const next = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("tour") === "1";
    if (forced || (!navigator.webdriver && readPref(SEEN, "0") !== "1")) setI(0);
  }, []);

  const close = () => {
    writePref(SEEN, "1");
    setI(null);
  };

  useLayoutEffect(() => {
    if (i === null) return;
    const el = targetOf(i);
    el?.scrollIntoView({ block: "center" });
    const measure = () => {
      const r = targetOf(i)?.getBoundingClientRect();
      setBox(r ? { top: r.top - PAD, left: r.left - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD } : null);
    };
    measure();
    // the page slides in (TabShell .page-in) and images settle: measure again once they have
    const late = [250, 700].map((ms) => setTimeout(measure, ms));
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    next.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    return () => {
      late.forEach(clearTimeout);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [i]);

  if (i === null) return null;
  const stop = S.tour.stops[i];
  const last = i === STOPS.length - 1;
  // the card goes where the room is: under a stop in the top half, over one in the bottom half
  const below = !box || box.top + box.height / 2 < window.innerHeight / 2;
  const place = !box ? { top: "40%" } : below ? { top: Math.min(box.top + box.height + 12, window.innerHeight - 220) } : { bottom: Math.min(window.innerHeight - box.top + 12, window.innerHeight - 220) };
  return createPortal(
    <div className="h5-tour" role="dialog" aria-modal="true" aria-labelledby="h5-tour-t" aria-describedby="h5-tour-x" data-testid="home-tour" onKeyDown={(e) => e.key === "Escape" && close()}>
      {box ? <span className="h5-tour-hole" style={box} aria-hidden /> : <span className="h5-tour-dim" aria-hidden />}
      <div className="h5-tour-card" style={place}>
        <span className="h5-tour-n">{S.tour.count(i + 1, STOPS.length)}</span>
        <h2 id="h5-tour-t">{stop.title}</h2>
        <p id="h5-tour-x">{stop.text}</p>
        <div ref={next}>
          <PrimaryButton onClick={() => (last ? close() : setI(i + 1))} data-testid="tour-next">
            {last ? S.tour.done : S.tour.next}
          </PrimaryButton>
        </div>
        {!last && (
          <button type="button" className="h5-tour-skip ui-ring" onClick={close} data-testid="tour-skip">
            {S.tour.skip}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

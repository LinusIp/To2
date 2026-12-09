// Glyphs of the v5 Dunyo / Darslar mockups that the shared Icon5 set doesn't have (filled Phosphor, MIT,
// github.com/phosphor-icons/core; paths copied from Buddy-03-Dunyo.html / Buddy-04-Darslar.html), plus the chip glyph
// of every subject and topic. Decorative: aria-hidden.
import type { ReactNode } from "react";

const P = {
  atom: "M219.23,159.2a196.66,196.66,0,0,0-18-31.2,196.66,196.66,0,0,0,18-31.2c11.84-26.31,11.69-47.48-.43-59.6s-33.29-12.27-59.6-.43a196.66,196.66,0,0,0-31.2,18,196.66,196.66,0,0,0-31.2-18c-26.31-11.84-47.48-11.69-59.6.43s-12.27,33.29-.43,59.6a196.66,196.66,0,0,0,18,31.2,196.66,196.66,0,0,0-18,31.2c-11.84,26.31-11.69,47.48.43,59.6h0C43.33,224.93,51.78,228,62,228c10,0,21.77-2.92,34.76-8.77a196.66,196.66,0,0,0,31.2-18,196.66,196.66,0,0,0,31.2,18c13,5.85,24.74,8.77,34.76,8.77,10.26,0,18.71-3.07,24.84-9.2h0C230.92,206.68,231.07,185.51,219.23,159.2Zm-17.41-105c5.25,5.26,1.79,26-16,53.78-5.61-6.66-11.65-13.25-18.07-19.67S154.7,75.83,148,70.22C175.82,52.39,196.56,48.93,201.82,54.18ZM171.24,128a288.6,288.6,0,0,1-20.51,22.73A288.6,288.6,0,0,1,128,171.24a288.6,288.6,0,0,1-22.73-20.51A288.6,288.6,0,0,1,84.76,128,298.55,298.55,0,0,1,128,84.76a286.83,286.83,0,0,1,22.73,20.51A286.83,286.83,0,0,1,171.24,128ZM54.18,54.18c1.46-1.45,4.1-2.24,7.75-2.24,9.53,0,25.94,5.39,46,18.28-6.66,5.61-13.25,11.65-19.67,18.07S75.83,101.3,70.22,108C52.39,80.18,48.93,59.44,54.18,54.18Zm0,147.64c-5.25-5.26-1.79-26,16-53.78,5.61,6.66,11.65,13.25,18.07,19.67s13,12.46,19.67,18.07C80.18,203.61,59.44,207.07,54.18,201.82Zm147.64,0c-5.26,5.25-26,1.79-53.78-16,6.66-5.61,13.25-11.65,19.67-18.07s12.46-13,18.07-19.67C203.61,175.82,207.07,196.56,201.82,201.82ZM144,128a16,16,0,1,1-16-16A16,16,0,0,1,144,128Z",
  flask: "M221.69,199.77,160,96.92V40h8a8,8,0,0,0,0-16H88a8,8,0,0,0,0,16h8V96.92L34.31,199.77A16,16,0,0,0,48,224H208a16,16,0,0,0,13.72-24.23Zm-90.08-42.91c-15.91-8.05-31.05-12.32-45.22-12.81l24.47-40.8A7.93,7.93,0,0,0,112,99.14V40h32V99.14a7.93,7.93,0,0,0,1.14,4.11L183.36,167C171.4,169.34,154.29,168.34,131.61,156.86Z",
  caretDown: "M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z",
  star: "M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z",
  divide: "M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128ZM128,84a20,20,0,1,0-20-20A20,20,0,0,0,128,84Zm0,88a20,20,0,1,0,20,20A20,20,0,0,0,128,172Z",
  pie: "M100,116.43a8,8,0,0,0,4-6.93v-72A8,8,0,0,0,93.34,30,104.06,104.06,0,0,0,25.73,147a8,8,0,0,0,4.52,5.81,7.86,7.86,0,0,0,3.35.74,8,8,0,0,0,4-1.07ZM88,49.62v55.26L40.12,132.51C40,131,40,129.48,40,128A88.12,88.12,0,0,1,88,49.62ZM232,128A104,104,0,0,1,38.32,180.7a8,8,0,0,1,2.87-11L120,123.83V32a8,8,0,0,1,8-8,104.05,104.05,0,0,1,89.74,51.48c.11.16.21.32.31.49s.2.37.29.55A103.34,103.34,0,0,1,232,128Z",
  // Phosphor "triangle" (fill) — Geometriya, which the mockup doesn't show
  triangle: "M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09Z",
} as const;

export type GlyphName = keyof typeof P;

export function Glyph({ name, size = 18, className }: { name: GlyphName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden focusable="false" style={{ display: "block", flex: "none" }}>
      <path d={P[name]} />
    </svg>
  );
}

/** a subject's chip on Dunyo: ½ · atom · Aa · flask (the mockup's), else the first letters of its icon */
export function subjectGlyph(id: string, icon: string): ReactNode {
  if (id === "matematika") return "½";
  if (id === "fizika") return <Glyph name="atom" size={19} />;
  if (id === "ingliz") return "Aa";
  if (id === "kimyo") return <Glyph name="flask" size={18} />;
  return icon.slice(0, 3);
}

/** a topic's (curriculum section's) chip on Darslar: the mockup's six for maths, the same style for the rest */
export function topicGlyph(section: string): ReactNode {
  const s = section.toLowerCase();
  if (/gapirish|speaking/.test(s)) return "Aa";
  if (/o.nli/.test(s)) return "0,5";
  if (/kasr/.test(s)) return <Glyph name="pie" />;
  if (/ekuk|ekub|bo.linish/.test(s)) return <Glyph name="divide" />;
  if (/natural/.test(s)) return "123";
  if (/foiz|protsent/.test(s)) return "%";
  if (/manfiy|butun son/.test(s)) return "−5";
  if (/ifoda/.test(s)) return "a+b";
  if (/tenglam|algebr/.test(s)) return "x=";
  if (/koordinat|grafik|funksiya/.test(s)) return "xy";
  if (/geometr|shakl|perimetr|yuz|burchak/.test(s)) return <Glyph name="triangle" size={17} />;
  if (/harakat|tezlik/.test(s)) return "v";
  if (/kuch|bosim/.test(s)) return "F";
  if (/ish|quvvat|energiya/.test(s)) return "W";
  if (/modda|massa|zichlik/.test(s)) return "ρ";
  return section.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2);
}

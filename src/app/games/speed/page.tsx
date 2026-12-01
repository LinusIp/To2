"use client";
import RaceGame from "@/components/games/race/RaceGame";

// Tezkor hisob v4: a real race against Blokbek (src/lib/games/race.ts). settings={{ calm, untimed }} can be passed by the
// inclusive-mode panel (a11y-hook); default = auto-detect (<html data-calm / data-untimed>, prefers-reduced-motion).
export default function Page() {
  return <RaceGame />;
}

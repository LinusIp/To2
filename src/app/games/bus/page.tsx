"use client";
import BusGame from "@/components/games/BusGame";

// settings={{ calm }} can be passed by the inclusive-mode panel (a11y-hook); default = auto-detect
export default function Page() {
  return <BusGame />;
}

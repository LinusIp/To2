"use client";
// The colour behind a screen: html/body (no white flash, overscroll matches) + the status bar (the PWA theme-color,
// and Capacitor's StatusBar when the native plugin is there). TabShell sets it per route (shellRoutes.groundFor); a
// screen that paints itself (the blue splash) sets it while it shows.
import { color } from "@/config/tokens";
import type { Ground } from "@/components/ui/shellRoutes";

const HEX: Record<Ground, string> = { white: color.ground, soft: color["ground-2"], navy: color.navy, brand: color.brand };

type StatusBarPlugin = { setBackgroundColor?: (o: { color: string }) => Promise<void>; setStyle?: (o: { style: "DARK" | "LIGHT" }) => Promise<void> };

export function applyGround(g: Ground) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (g === "white") delete root.dataset.ground;
  else root.dataset.ground = g;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = HEX[g];
  const sb = (window as unknown as { Capacitor?: { Plugins?: { StatusBar?: StatusBarPlugin } } }).Capacitor?.Plugins?.StatusBar;
  if (sb) {
    void sb.setBackgroundColor?.({ color: HEX[g] }).catch(() => {});
    // DARK = light text (on navy / brand), LIGHT = dark text (on white / grey)
    void sb.setStyle?.({ style: g === "navy" || g === "brand" ? "DARK" : "LIGHT" }).catch(() => {});
  }
}

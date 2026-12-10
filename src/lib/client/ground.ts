"use client";
// The colour behind a screen: html/body (no white flash, overscroll matches) + the status bar (the PWA theme-color,
// the Android app's BuddyAndroid bridge, and Capacitor's StatusBar when the native plugin is there). TabShell sets it per route (shellRoutes.groundFor); a
// screen that paints itself (the blue splash) sets it while it shows.
import { color } from "@/config/tokens";
import type { Ground } from "@/components/ui/shellRoutes";

const HEX: Record<Ground, string> = { white: color.ground, soft: color["ground-2"], brand: color.brand, teal: color.teal };

/** the Android app's bridge (mobile/…/MainActivity.java): paints the status + navigation bars, picks dark or light
 *  icons from the colour. Absent on the web and in app builds before it. */
type BuddyAndroid = { setBars?: (hex: string) => void };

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
  try {
    (window as unknown as { BuddyAndroid?: BuddyAndroid }).BuddyAndroid?.setBars?.(HEX[g]);
  } catch {}
  const sb = (window as unknown as { Capacitor?: { Plugins?: { StatusBar?: StatusBarPlugin } } }).Capacitor?.Plugins?.StatusBar;
  if (sb) {
    void sb.setBackgroundColor?.({ color: HEX[g] }).catch(() => {});
    // DARK = light text (on the ink splash), LIGHT = dark text (on paper / sand)
    void sb.setStyle?.({ style: g === "brand" ? "DARK" : "LIGHT" }).catch(() => {});
  }
}

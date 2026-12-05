// The browser Fullscreen API + screen orientation lock, with the `webkit` prefix fallback (older Safari / WebViews).
// Every call is safe where the API is missing (iOS Safari on iPhone, the Capacitor Android WebView): it reports
// "not supported" or does nothing, and never throws.

type FsDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsEl = HTMLElement & { webkitRequestFullscreen?: (opts?: unknown) => Promise<void> | void };
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };

const doc = (): FsDoc | null => (typeof document === "undefined" ? null : (document as FsDoc));

/** the element in browser full screen now (null = none) */
export function fullscreenElement(): Element | null {
  const d = doc();
  if (!d) return null;
  try {
    return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
  } catch {
    return null;
  }
}

/** can this browser put an element in full screen? (false on iPhone Safari and in the app's WebView) */
export function fullscreenSupported(el?: HTMLElement | null): boolean {
  const d = doc();
  if (!d) return false;
  try {
    const enabled = d.fullscreenEnabled ?? d.webkitFullscreenEnabled ?? false;
    const target = (el ?? d.documentElement) as FsEl;
    return !!enabled && (typeof target.requestFullscreen === "function" || typeof target.webkitRequestFullscreen === "function");
  } catch {
    return false;
  }
}

/** Ask the browser for full screen on `el`. Resolves true when it went full screen; false otherwise (never throws). */
export async function enterFullscreen(el: HTMLElement): Promise<boolean> {
  if (!fullscreenSupported(el)) return false;
  const e = el as FsEl;
  try {
    if (typeof e.requestFullscreen === "function") await e.requestFullscreen({ navigationUI: "hide" });
    else await e.webkitRequestFullscreen?.();
    return !!fullscreenElement();
  } catch {
    return false; // no user gesture, denied by a permissions policy, an iframe without allowfullscreen…
  }
}

/** Leave browser full screen if we are in it (never throws). */
export async function exitFullscreen(): Promise<void> {
  const d = doc();
  if (!d || !fullscreenElement()) return;
  try {
    if (typeof d.exitFullscreen === "function") await d.exitFullscreen();
    else await d.webkitExitFullscreen?.();
  } catch {
    /* already left */
  }
}

/** Calls `fn(inFullscreen)` whenever the browser enters or leaves full screen (Esc, the back gesture…). */
export function onFullscreenChange(fn: (on: boolean) => void): () => void {
  const d = doc();
  if (!d) return () => {};
  const h = () => fn(!!fullscreenElement());
  d.addEventListener("fullscreenchange", h);
  d.addEventListener("webkitfullscreenchange", h);
  return () => {
    d.removeEventListener("fullscreenchange", h);
    d.removeEventListener("webkitfullscreenchange", h);
  };
}

/** A phone held upright: a touch screen in portrait. Tablets and laptops are left as they are. */
export function isPortraitPhone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const portrait = window.matchMedia?.("(orientation: portrait)").matches ?? window.innerHeight > window.innerWidth;
    return coarse && portrait && Math.min(window.innerWidth, window.innerHeight) < 600;
  } catch {
    return false;
  }
}

/** Turn the screen to landscape (only allowed in full screen, on phones). Failures are ignored. */
export async function lockLandscape(): Promise<boolean> {
  try {
    const o = (typeof screen !== "undefined" ? screen.orientation : undefined) as LockableOrientation | undefined;
    if (!o || typeof o.lock !== "function") return false;
    await o.lock("landscape");
    return true;
  } catch {
    return false;
  }
}

/** Undo lockLandscape (never throws). */
export function unlockOrientation(): void {
  try {
    const o = (typeof screen !== "undefined" ? screen.orientation : undefined) as LockableOrientation | undefined;
    o?.unlock?.();
  } catch {
    /* nothing locked */
  }
}

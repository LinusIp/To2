// How the lesson screen is shown, remembered per device (localStorage, like the a11y settings in
// src/lib/a11y/settings.ts and the lesson's sound / slow prefs): no account data, blocked storage → defaults.
//   fullscreen — "To'liq ekran": the stage fills the viewport, the app chrome is hidden (+ the browser's full screen)
//   boardOnly  — "Faqat doska": no 3D tutor (three.js isn't loaded / is disposed): the board fills the stage
import { create } from "zustand";

export interface LessonView {
  fullscreen: boolean;
  boardOnly: boolean;
}

export const VIEW_DEFAULTS: LessonView = { fullscreen: false, boardOnly: false };
export const VIEW_KEY = "to2-lesson-view";

type Store = Pick<Storage, "getItem" | "setItem">;
const local = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // a sandboxed frame throws on the getter itself
  }
};

/** Pure: whatever is stored (or nothing / garbage) → a valid view. */
export function parseView(raw: string | null | undefined): LessonView {
  if (!raw) return { ...VIEW_DEFAULTS };
  try {
    const j = JSON.parse(raw) as Partial<Record<keyof LessonView, unknown>> | null;
    if (!j || typeof j !== "object") return { ...VIEW_DEFAULTS };
    return { fullscreen: j.fullscreen === true, boardOnly: j.boardOnly === true };
  } catch {
    return { ...VIEW_DEFAULTS };
  }
}

export function loadView(storage: Store | null = local()): LessonView {
  try {
    return parseView(storage?.getItem(VIEW_KEY));
  } catch {
    return { ...VIEW_DEFAULTS };
  }
}

export function saveView(v: LessonView, storage: Store | null = local()): void {
  try {
    storage?.setItem(VIEW_KEY, JSON.stringify({ fullscreen: !!v.fullscreen, boardOnly: !!v.boardOnly }));
  } catch {
    /* blocked / full storage: the choice lasts for this visit */
  }
}

interface ViewStore extends LessonView {
  loaded: boolean;
  /** read the device's choice once (client only: the server render and the first client render use the defaults) */
  hydrate(): void;
  set(p: Partial<LessonView>): void;
}

export const useLessonView = create<ViewStore>((setS, get) => ({
  ...VIEW_DEFAULTS,
  loaded: false,
  hydrate() {
    if (get().loaded) return;
    setS({ ...loadView(), loaded: true });
  },
  set(p) {
    setS(p);
    const { fullscreen, boardOnly } = get();
    saveView({ fullscreen, boardOnly });
  },
}));

"use client";
// Current learner (guest or account) + roadmap, shared by all screens.
import { create } from "zustand";
import type { PublicUser } from "@/lib/server/repo";
import type { Roadmap } from "@/lib/learning/roadmap";
import type { AccountView } from "@/lib/auth/accounts";

interface MeState {
  loaded: boolean;
  user: PublicUser | null;
  mastery: Record<string, number>;
  roadmap: Roadmap | null;
  lessonsFinished: number;
  /** null = a guest (no profile yet) */
  account: AccountView | null;
  load: (force?: boolean) => Promise<PublicUser | null>;
  setUser: (u: PublicUser) => void;
}

let inflight: Promise<PublicUser | null> | null = null;

export const useMe = create<MeState>((set, get) => ({
  loaded: false,
  user: null,
  mastery: {},
  roadmap: null,
  lessonsFinished: 0,
  account: null,
  setUser: (u) => set({ user: u }),
  load: async (force = false) => {
    if (get().loaded && !force) return get().user;
    if (inflight && !force) return inflight;
    inflight = (async () => {
      try {
        // a known learner's roadmap is asked for at the same time, not one round trip later
        const early = get().user ? fetch("/api/roadmap", { cache: "no-store" }).catch(() => null) : null;
        const r = await fetch("/api/user", { cache: "no-store" });
        const j = (await r.json()) as { user: PublicUser | null; mastery?: Record<string, number>; lessonsFinished?: number; account?: AccountView | null };
        let roadmap: Roadmap | null = null;
        if (j.user) {
          const rr = (early && (await early)) ?? (await fetch("/api/roadmap", { cache: "no-store" }));
          if (rr.ok) roadmap = ((await rr.json()) as { roadmap: Roadmap }).roadmap;
        }
        set({ loaded: true, user: j.user, mastery: j.mastery ?? {}, roadmap, lessonsFinished: j.lessonsFinished ?? 0, account: j.account ?? null });
        return j.user;
      } catch {
        set({ loaded: true });
        return get().user;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  },
}));

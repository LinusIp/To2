"use client";
// The streak every HUD shows (QA #7): the progress streak from the server (src/lib/progress — 0 for a new learner and
// after a missed day), the same number Profile and the Streak screen show. Offline / no profile → the legacy
// /api/user streak. One request per page view, shared by the components that ask.
import { useEffect, useState } from "react";
import { getProgress } from "@/lib/progress/client";
import { useMe } from "@/lib/client/me";

let inflight: Promise<number | null> | null = null;
let at = 0;

export function useStreak(): number {
  const legacy = useMe((s) => s.user?.streak ?? 0);
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    if (!inflight || Date.now() - at > 5000) {
      at = Date.now();
      inflight = getProgress().then((s) => (s ? s.streak.current : null));
    }
    let alive = true;
    void inflight.then((v) => alive && setN(v));
    return () => {
      alive = false;
    };
  }, []);
  return n ?? legacy;
}

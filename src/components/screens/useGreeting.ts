"use client";
// "Ovozini eshit": plays a tutor's greeting from its static file (public/audio/greetings, 0 credits). No file →
// captions only (muted speech), never a TTS request from here. A newer tap stops the older greeting.
import { useCallback, useEffect, useRef } from "react";
import { getCharacter } from "@/config/characters";
import { speak, unlockAudio, type Speech } from "@/lib/audio/player";
import { greetingClip } from "@/lib/audio/greetings";
import { readPref } from "@/lib/client/prefs";

export function useGreeting() {
  const cur = useRef<Speech | null>(null);
  const turn = useRef(0);
  useEffect(() => () => cur.current?.stop(), []);
  return useCallback((id: string) => {
    unlockAudio();
    cur.current?.stop();
    const my = ++turn.current;
    const c = getCharacter(id);
    if (readPref("sound", "1") === "0") return;
    void greetingClip(c.id).then((clip) => {
      if (my !== turn.current || !clip) return;
      cur.current = speak(c.hi, c.id, { clip });
    });
  }, []);
}

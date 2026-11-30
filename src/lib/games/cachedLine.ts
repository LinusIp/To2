"use client";
// A tutor's voice line in a game, for 0 VoiceLab credits: ask /api/tts?…&check=1 (a free dry run) first and play
// the line ONLY if it is already cached. Not cached / error / sound off → returns false and plays nothing (the game
// shows the line as a text bubble anyway). Never requests audio that would have to be generated.
import { ttsUrl } from "@/lib/audio/player";
import { soundOn } from "./sfx";

let playing: HTMLAudioElement | null = null;

export function stopCachedLine() {
  playing?.pause();
  playing = null;
}

export async function playCachedLine(text: string, voice: string, signal?: AbortSignal): Promise<boolean> {
  if (typeof window === "undefined" || !text.trim() || !soundOn()) return false;
  try {
    const r = await fetch(ttsUrl(text, voice) + "&check=1", { cache: "no-store", signal });
    if (!r.ok) return false;
    const j = (await r.json()) as { cached?: boolean };
    if (!j.cached || signal?.aborted) return false;
    stopCachedLine();
    const a = new Audio(ttsUrl(text, voice));
    playing = a;
    await a.play();
    return true;
  } catch {
    return false;
  }
}

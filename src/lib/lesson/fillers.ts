// Instant "I heard you" lines (the old engine's FILLERS, back for the v4 runner): the moment a question is sent the
// tutor says one of these while the answer is being written, and — only if the answer is still not there after
// WAIT_LINE_AFTER_MS — one WAIT line. Every line is voiced ONCE in production with keep=1 (scripts/warm-fillers.mjs),
// so it plays at once from the cache; the runner loads the next one ahead when the mic opens (bargeIn).
// Neutral on purpose: they fit any question, and the LLM answer no longer opens with "Yaxshi savol!" itself
// (src/lib/ai/prompts/tutor.uz.ts), so nothing is said twice.
// Only tutors listed here get fillers; any other tutor just shows the thinking state (no uncached voice is ever made
// for a filler on the fly by the warm script's absence: check=1 shows what is cached).

export const FILLER_LINES = {
  blokbek: [
    "Zo'r savol! Hozir blokma-blok tushuntiraman.",
    "Yaxshi savol! Bir soniya, o'ylab olay.",
    "Hmm, qiziq! Hozir birga quramiz.",
    "Juda to'g'ri savol! Hozir ko'rsataman.",
  ],
  lola: [
    "Yaxshi savol! Hozir tushuntiraman.",
    "Juda yaxshi so'rading! Bir soniya.",
    "Hmm, keling, birga o'ylab ko'raylik.",
    "Ajoyib savol! Hozir ko'rsataman.",
  ],
  ziyo: [
    "Voy, qiziq savol! Hozir aytaman.",
    "Hmm, zo'r savol! Bir soniya o'ylab olay.",
    "Qani, buni birga tekshiramiz!",
    "Ajoyib savol! Hozir ko'rsataman.",
  ],
} as const satisfies Record<string, readonly string[]>;

/** said once if the answer is still being written after WAIT_LINE_AFTER_MS */
export const WAIT_LINES = {
  blokbek: "Ozgina qoldi, hozir tayyor bo'ladi.",
  lola: "Bir daqiqa, hozir tayyor bo'ladi.",
  ziyo: "Deyarli tayyor, bir daqiqa.",
} as const satisfies Record<keyof typeof FILLER_LINES, string>;

/** the emotion the fillers are voiced with (part of the TTS cache key: warm and play must agree) */
export const FILLER_EMOTION = "thinking" as const;
/** an answer that arrives within this (pinned / cached) is played at once, without a filler */
export const FILLER_GRACE_MS = 400;
/** a filler whose voice hasn't started within this is dropped (it must never delay the answer) */
export const FILLER_START_MS = 1200;
/** the wait line, once, when no answer step has arrived by then */
export const WAIT_LINE_AFTER_MS = 6500;

export type FillerTutor = keyof typeof FILLER_LINES;

export function hasFillers(tutorId: string | undefined | null): tutorId is FillerTutor {
  return !!tutorId && Object.prototype.hasOwnProperty.call(FILLER_LINES, tutorId);
}

/** the k-th filler of a tutor (rotates; never the same line twice in a row), null if the tutor has none */
export function fillerFor(tutorId: string | undefined | null, k: number): string | null {
  if (!hasFillers(tutorId)) return null;
  const list = FILLER_LINES[tutorId];
  return list[((k % list.length) + list.length) % list.length];
}

export function waitLineFor(tutorId: string | undefined | null): string | null {
  return hasFillers(tutorId) ? WAIT_LINES[tutorId] : null;
}

/** every filler + wait line, for the warm script and the keep=1 rule */
export const ALL_FILLER_LINES: readonly string[] = [...Object.values(FILLER_LINES).flat(), ...Object.values(WAIT_LINES)];

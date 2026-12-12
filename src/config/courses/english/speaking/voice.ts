// Voices of the speaking tutor (VoiceLab; ids are not secrets). Owner's pick 8 Dec 2026: "Mirzaev" (Conversational).
// Test (docs/plan/speaking/scripts-report.md §9): Mirzaev exists only on model lison-v2 (1.5 credits/char); lison and
// lison-v2 are multilingual (34 languages incl. en + uz), so the same voice reads Uzbek with language "uz" and English
// with language "en". Clips: voice-test/speaking/ (git-ignored, local only).
//
// Speaking lessons play `uz` today: /api/tts?voice=speaking-buddy → Mirzaev on lison-v2 (src/lib/ai/index.ts), for every
// line (the scripts spell English the Uzbek-voice way). Reading English lines with `en` is a later step (and switch
// `en` if the owner prefers a native voice).

import { FIRST_STEPS_UNITS } from "./units/firstSteps";

export interface SpeakingVoice {
  voiceId: string;
  name: string;
  model: "lison" | "lison-v2";
  language: "uz" | "en";
}

export const SPEAKING_VOICES: { uz: SpeakingVoice; en: SpeakingVoice } = {
  uz: { voiceId: "voice_o4CgiZ5BBgy30YpCnmuHqbK5", name: "Mirzaev", model: "lison-v2", language: "uz" },
  en: { voiceId: "voice_o4CgiZ5BBgy30YpCnmuHqbK5", name: "Mirzaev", model: "lison-v2", language: "en" },
};

/** native English voices voiced in the same test, for an A/B listen against Mirzaev's English */
export const ENGLISH_VOICE_CANDIDATES: SpeakingVoice[] = [
  { voiceId: "voice_EI0IsJ4uXYLbzMt7T5M4ylCT", name: "Eric", model: "lison-v2", language: "en" },
  { voiceId: "voice_ba626fc6-18c5-408f-8376-d49b95047bd7", name: "Theo — Upbeat explainer", model: "lison", language: "en" },
  { voiceId: "voice_fh1Saw85TbMMscaDD9sZKe4-", name: "Michael", model: "lison-v2", language: "en" },
];

// ── which units are voiced (owner, 8 Dec 2026) ──────────────────────────────────────────────────────────────────────
// Voicing all 24 units once costs ≈ 64,000 credits (42,658 unique characters on lison-v2); the owner approved 20,000.
// So only the first section, "First steps" (6 units, ≈ 17,000 credits), plays the voice; every other unit plays
// captions-only (the mouth still moves, no /api/tts request). To voice more, add their units here after the owner's OK.

export const VOICED_SPEAKING_UNITS: ReadonlySet<string> = new Set(FIRST_STEPS_UNITS.map((u) => u.id));

/** true = this unit's lines are voiced (TTS); false = captions-only */
export const speakingVoiced = (unitId: string) => VOICED_SPEAKING_UNITS.has(unitId);

// ── English board lessons (owner, 11 Dec 2026: the speaking tutor teaches all of English) ──────────────────────────
// The rewritten English lessons are not voiced in his voice yet (≈ 14,100 new characters ≈ 21,200 credits on
// lison-v2, docs/english/rig-swap.md). Until the owner approves that spend they play captions-only, so no lesson
// line is synthesised live. Add a lesson's skill id here once its lines are warmed.
// 12 Dec 2026: the 5 rewritten lessons are warmed in his voice (owner approved 43,900 credits; 41,025 spent, all 439 lines stored).
// 12 Dec 2026, later: the 6 pronunciation drills too (owner approved ~40,400; 37,293 spent, all 588 lines stored).
export const VOICED_ENGLISH_LESSONS: ReadonlySet<string> = new Set<string>([
  "en-alphabet",
  "en-pronouns",
  "en-to-be",
  "en-articles",
  "en-plurals",
  "en-say-letters-1",
  "en-say-letters-2",
  "en-say-letters-3",
  "en-say-sounds",
  "en-say-words",
  "en-say-phrases",
]);

/** true = this English lesson's lines are voiced in the speaking tutor's voice; false = captions-only */
export const englishLessonVoiced = (skillId: string) => VOICED_ENGLISH_LESSONS.has(skillId);

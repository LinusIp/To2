// The speaking tutor as a lesson persona for /api/tutor (owner, 11 Dec 2026: "one English teacher" — he teaches
// every English lesson, not only Speaking). He is NOT in src/config/characters.ts on purpose (no picker entry), so
// `getCharacter("speaking-buddy")` falls back to the first picker tutor; `lessonCharacter` returns HIS persona
// instead: his name for `{tutor}`, his style for the prompt, his own cache keys.
import { CHARACTERS, getCharacter, type CharacterConfig } from "@/config/characters";
import { SPEAKING_BUDDY, SPEAKING_CHARACTER_ID, WORKING_NAME } from "./character";

export const SPEAKING_PERSONA: CharacterConfig = {
  // voxel / colour fields are never used for him (his model is the skinned GLB); taken from the first tutor so the
  // shape stays complete
  ...CHARACTERS[0],
  id: SPEAKING_CHARACTER_ID as CharacterConfig["id"],
  name: WORKING_NAME,
  tag: "Ingliz tili ustozi",
  hi: "Salom! Men senga ingliz tilida gapirishni o‘rgataman.",
  style:
    "do‘stona, quvnoq o‘smir, katta do‘stdek: bola bilan sen deb gaplashadi, qisqa gaplar, har bir qadamdan keyin savol beradi, xatoni xato demaydi, to‘g‘ri shaklini bir marta aytib beradi.",
  catchphrases_uz: SPEAKING_BUDDY.reactions.praise.map((r) => r.uz),
  status: "playable",
  unlock: 0,
  unlockXp: 0,
  tts: { model: "lison-v2", speed: 1 },
};

/** the persona behind a lesson's `characterId`: the speaking tutor's own, else the picker tutor (getCharacter) */
export function lessonCharacter(id: string | undefined | null): CharacterConfig {
  return id === SPEAKING_CHARACTER_ID ? SPEAKING_PERSONA : getCharacter(id);
}

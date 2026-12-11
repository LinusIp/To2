// Who teaches speaking lessons (/speaking/<unitId>): ALWAYS `speaking-buddy` (owner, 8 Dec 2026). There is no tutor
// picker here, and the learner's maths tutor (Blokbek, Lola, …) is never used. Since 11 Dec 2026 ("one English
// teacher") he also teaches every English board lesson (/lesson/en-*, via `tutor` in src/config/subjects.ts; his
// persona for /api/tutor is ./persona.ts). He is still not in src/config/characters.ts (the picker), and maths and
// the other subjects keep the learner's tutor.
//   - voice: /api/tts?voice=speaking-buddy → Mirzaev on lison-v2 (src/lib/ai/index.ts DEFAULT_VOICES / EXTRA_TUTOR_TTS)
//   - portraits: public/characters/speaking-buddy_* (rendered on origin/art/speaking-buddy)
//   - reactions / catchphrases: SPEAKING_BUDDY in ./character.ts (the lesson's praise / retry lines come from it)
//   - 3D: SPEAKING_TUTOR_3D in ./tutor3d.ts (the one hook)
import type { StageCast } from "@/components/stage/types";
import { WORKING_NAME } from "./character";
import { SPEAKING_TUTOR_ID } from "./tutor3d";

export { SPEAKING_TUTOR_ID };

const art = (pose: string) => `/characters/${SPEAKING_TUTOR_ID}_${pose}.webp`;

/** plain data (the server page passes it to StageLesson) */
export const SPEAKING_CAST: StageCast = {
  id: SPEAKING_TUTOR_ID,
  /** "Buddy" until the owner picks a name (character.ts NAME_IDEAS) */
  name: WORKING_NAME,
  art: { face: art("idle_face"), think: art("think1_half"), cheer: art("cheer_half") },
};

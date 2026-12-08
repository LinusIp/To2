// THE one switch for who teaches speaking lessons (/speaking/<unitId>).
// null  = the learner's own tutor (today: the board tutors Ziyo / Lola / Blokbek), so the lesson works right now.
// When the speaking-buddy model (branch origin/art/speaking-buddy) is merged and registered as a stage tutor, set this
// to its id; StageLesson's `tutor` prop then plays him instead of the learner's tutor. Nothing else needs to change.
import type { TripoId } from "@/lib/lesson/script";

export const SPEAKING_TUTOR: TripoId | null = null;

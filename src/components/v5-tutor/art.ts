// v5 tutor art (public/v5/tutor). Blokbek's stand render and the three 212 px faces are the WebP renders embedded in
// the mockups (Buddy-05-Ustoz.html / Buddy-06-Profil.html), extracted as they are. The mockups have no stand render for
// Lola and Ziyo: theirs are cut from public/characters/<id>_idle_full.webp with the same crop and scale as Blokbek's
// (bbox → 568 px tall on a 572 px canvas, feet 2 px above the bottom), so all three stand the same size on the stage.
import type { TripoTutor } from "@/components/screens/art";
import type { BentoTone } from "@/components/ui/bentoTone";

/** the mockup's card order */
export const V5_TUTORS: readonly TripoTutor[] = ["ziyo", "lola", "blokbek"];
/** each tutor keeps its card colour (mockup: Ziyo mint, Lola sand, Blokbek cyan) */
export const V5_TUTOR_TONE: Record<TripoTutor, BentoTone> = { ziyo: "mint", lola: "sand", blokbek: "cyan" };

/**
 * The owner's high-res full-body renders (Lola waving, Blokbek, Ziyo waving), cut out on transparent backgrounds:
 * public/v5/tutors/<id>.webp. Until those files are on main this stays false and every place that shows a full-body
 * tutor (splash, Welcome, Ustoz stage, the onboarding picker) uses the older 572 px stand renders below.
 * Flip to true in the same commit that adds the files (art.test.ts fails while the two disagree).
 */
export const TUTOR_RENDERS = false;
export const TUTOR_RENDERS_DIR = "/v5/tutors";

/** a tutor's full-body render, the best one there is (all callers size it by height, width auto) */
export const v5Stand = (id: TripoTutor) => (TUTOR_RENDERS ? `${TUTOR_RENDERS_DIR}/${id}.webp` : `/v5/tutor/${id}-stand.webp`);
export const v5Face = (id: TripoTutor) => `/v5/tutor/${id}-face.webp`;

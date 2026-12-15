// The shortened onboarding's rules (src/components/screens/Onboarding.tsx), pure so vitest covers them.

/**
 * The grade a new learner starts in (Profil → Sozlamalar → Sinf changes it). 5, so the first maths lesson is a prepared,
 * voiced one about everyday numbers; with 7 it was algebra the AI wrote on the spot (testers, 14 Dec 2026).
 */
export const DEFAULT_GRADE = 5;

/**
 * Where the first lesson starts: the personal path's current node, else Home. The accessibility screen (/qulaylik) comes
 * first only when an inclusive profile or hands-free mode is already on, so the learner sees it before the lesson; otherwise
 * it stays in Profil → Sozlamalar → Qulaylik.
 */
export function firstLessonHref(currentId: string | null | undefined, a11y: { presets: readonly string[]; handsFree: boolean }): string {
  const lesson = currentId ? `/lesson/${currentId}` : "/home";
  return a11y.presets.length > 0 || a11y.handsFree ? `/qulaylik?next=${encodeURIComponent(lesson)}` : lesson;
}

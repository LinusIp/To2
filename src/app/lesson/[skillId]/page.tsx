import LessonPlayer from "@/components/lesson/LessonPlayer";
import StageLesson from "@/components/lesson/stage/StageLesson";
import { demoScriptFor } from "@/data/lessons";
import { getSkill } from "@/data/skills";
import { subjectOfSkill } from "@/config/subjects";
import { SPEAKING_CAST, SPEAKING_TUTOR_ID } from "@/config/courses/english/speaking/tutor";
import { englishLessonVoiced } from "@/config/courses/english/speaking/voice";

/**
 * Every lesson opens on the design-v4 classroom stage (<StageLesson>, To2-scene): demo scripts start at once, any
 * other known skill fetches its steps from /api/tutor (format "steps"). `?ui=v2` is a hidden fallback to the classic
 * player; free-topic ids ("t:Fotosintez", not in the skill graph — /api/tutor can't script them) also stay on it.
 */
export default async function LessonPage({ params, searchParams }: { params: Promise<{ skillId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { skillId: raw } = await params;
  const sp = await searchParams;
  // "Istalgan mavzu" ids carry the topic text (t:Fotosintez) → may arrive URL-encoded
  let skillId = raw;
  try {
    skillId = decodeURIComponent(raw);
  } catch {}
  const script = demoScriptFor(skillId);
  // a pronunciation unit (/lesson/en-say-letters-1) is not a skill itself: it belongs to its script's skill
  const skill = getSkill(skillId) ?? (script ? getSkill(script.skillId) : undefined);
  const ui = sp.ui === "v2" || (!script && !skill) ? "v2" : "v4";
  if (ui === "v4") {
    const subject = skill ? subjectOfSkill(skill) : null;
    const isMath = !subject || subject.id === "matematika";
    // `?speed=2..4` speeds the captions-only voice up (e2e, demos); 1 by default
    const speed = Math.min(4, Math.max(1, Number(sp.speed) || 1));
    // a subject with a fixed teacher (English → the speaking tutor: his model, name and voice; captions-only until
    // his lines are voiced) — every other subject plays the learner's own tutor
    const fixed = subject?.tutor === SPEAKING_TUTOR_ID;
    return (
      <StageLesson
        script={script}
        skillId={skillId}
        speed={speed}
        backHref={isMath ? "/roadmap" : (subject?.href ?? "/home")}
        practiceHref={isMath ? `/practice/${skillId}?from=lesson` : undefined}
        {...(fixed ? { cast: SPEAKING_CAST, voiceOff: !englishLessonVoiced(skillId) } : {})}
      />
    );
  }
  return (
    <>
      <LessonPlayer skillId={skillId} />
    </>
  );
}

// /speaking/<unitId>[?final=1] — an English speaking unit on the lesson stage (StageLesson + board), no LLM needed:
// the tutor writes each key phrase, shows where to use it (real-world case cards), the learner says it (mic or typed),
// then the unit's dialogue. `?final=1` = the castle stop: one dialogue turn from every unit of the section.
// Opened from the English island (src/lib/learning/tower.ts lessonHref / finalHref). The tutor is ALWAYS speaking-buddy
// (SPEAKING_CAST, speaking/tutor.ts): never the learner's maths tutor.
import { notFound } from "next/navigation";
import StageLesson from "@/components/lesson/stage/StageLesson";
import { casesOf, speakingUnit } from "@/config/courses/english/speaking";
import { speakingFinalScript, speakingScript } from "@/config/courses/english/speaking/lesson";
import { speakingSectionOf } from "@/config/courses/english/speaking/skills";
import { SPEAKING_CAST } from "@/config/courses/english/speaking/tutor";
import { speakingVoiced } from "@/config/courses/english/speaking/voice";
import { sectionSlug } from "@/lib/learning/tower";

export default async function SpeakingPage({ params, searchParams }: { params: Promise<{ unitId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { unitId } = await params;
  const sp = await searchParams;
  let id = unitId;
  try {
    id = decodeURIComponent(unitId);
  } catch {}
  const unit = speakingUnit(id);
  if (!unit) notFound();
  const section = speakingSectionOf(unit.id);
  const backHref = section.length ? `/tower/${sectionSlug(section[0].section)}?course=ingliz` : "/fan/ingliz";
  const final = sp.final === "1";
  const script = final
    ? speakingFinalScript(
        section.map((s) => speakingUnit(s.id)).filter((u) => !!u),
        unit,
      )
    : speakingScript(unit, casesOf);
  // `?speed=2..4` speeds the captions-only voice up (e2e, demos); 1 by default
  const speed = Math.min(4, Math.max(1, Number(sp.speed) || 1));
  // only the voiced units call /api/tts (owner budget, speaking/voice.ts); the rest play captions-only
  return <StageLesson script={script} skillId={unit.id} speed={speed} backHref={backHref} cast={SPEAKING_CAST} voiceOff={!speakingVoiced(unit.id)} />;
}

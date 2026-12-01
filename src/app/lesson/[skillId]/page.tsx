import LessonPlayer from "@/components/lesson/LessonPlayer";
import StageLesson from "@/components/lesson/stage/StageLesson";
import { demoScriptFor } from "@/data/lessons";
import { getSkill } from "@/data/skills";
import { subjectOfSkill } from "@/config/subjects";

/**
 * Which lesson UI a scripted skill gets by default. "v2" = the classic player (AI stream, barge-in, inclusive mode —
 * what the flow/stream/report e2e specs drive); "v4" = the design-v4 lesson on the classroom stage (To2-scene).
 * `?ui=v4` / `?ui=v2` picks one per visit. The orchestrator flips this default once v4 has the runner (§5).
 */
const SCRIPTED_DEFAULT: "v2" | "v4" = "v2";
// (the default applies to scripted skills only; `?ui=v4` opens any skill on the stage)

export default async function LessonPage({ params, searchParams }: { params: Promise<{ skillId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { skillId: raw } = await params;
  const sp = await searchParams;
  // "Istalgan mavzu" ids carry the topic text (t:Fotosintez) → may arrive URL-encoded
  let skillId = raw;
  try {
    skillId = decodeURIComponent(raw);
  } catch {}
  const script = demoScriptFor(skillId);
  const ui = sp.ui === "v4" || sp.ui === "v2" ? sp.ui : script ? SCRIPTED_DEFAULT : "v2";
  // v4: scripted skills (demo lessons) start at once; any other skill fetches its steps from /api/tutor
  if (ui === "v4") {
    const skill = getSkill(skillId);
    const subject = skill ? subjectOfSkill(skill) : null;
    const isMath = !subject || subject.id === "matematika";
    // `?speed=2..4` speeds the captions-only voice up (e2e, demos); 1 by default
    const speed = Math.min(4, Math.max(1, Number(sp.speed) || 1));
    return <StageLesson script={script} skillId={skillId} speed={speed} backHref={isMath ? "/roadmap" : (subject?.href ?? "/home")} practiceHref={isMath ? `/practice/${skillId}?from=lesson` : undefined} />;
  }
  return (
    <>
      <LessonPlayer skillId={skillId} />
    </>
  );
}

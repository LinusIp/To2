// A subject's topics page, e.g. /fan/matematika, /fan/fizika (Buddy UI v2 screen 3). The UI is client-side
// (it needs the learner's mastery and roadmap): SubjectTopics.
import SubjectTopics from "./SubjectTopics";

export default async function SubjectPage({ params }: { params: Promise<{ subjectId: string }> }) {
  const { subjectId } = await params;
  return <SubjectTopics subjectId={subjectId} />;
}

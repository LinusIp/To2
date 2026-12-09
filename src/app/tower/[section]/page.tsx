// /tower/<section-slug>[?course=matematika|fizika|ingliz] — a topic's lessons (v5): src/components/tower/TopicScreen.tsx.
// Slug = sectionSlug(section) from src/lib/learning/tower.ts, e.g. /tower/kasrlar, /tower/bo-linish-va-ekuk-ekub.
import TopicScreen from "@/components/tower/TopicScreen";

export default async function TowerPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ course?: string }> }) {
  const { section } = await params;
  const { course } = await searchParams;
  return <TopicScreen slug={decodeURIComponent(section)} course={course ?? null} />;
}

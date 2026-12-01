// /tower/<section-slug>[?course=matematika|fizika|ingliz] — a unit's path (design v4 Path): src/components/tower/PathScreen.tsx.
// Slug = sectionSlug(section) from src/lib/learning/tower.ts, e.g. /tower/kasrlar, /tower/bo-linish-va-ekuk-ekub.
import PathScreen from "@/components/tower/PathScreen";

export default async function TowerPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ course?: string }> }) {
  const { section } = await params;
  const { course } = await searchParams;
  return <PathScreen slug={decodeURIComponent(section)} course={course ?? null} />;
}

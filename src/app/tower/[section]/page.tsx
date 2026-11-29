// /tower/<section-slug>[?course=matematika|fizika|ingliz] — the topic tower (Buddy UI v2, mockup 4-mavzu-minorasi.png).
// Slug = sectionSlug(section) from src/lib/learning/tower.ts, e.g. /tower/kasrlar, /tower/bo-linish-va-ekuk-ekub.
import TowerScreen from "@/components/tower/TowerScreen";

export default async function TowerPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ course?: string }> }) {
  const { section } = await params;
  const { course } = await searchParams;
  return <TowerScreen slug={decodeURIComponent(section)} course={course ?? null} />;
}

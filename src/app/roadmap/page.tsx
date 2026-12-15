"use client";
// "Darslar" tab: the personal roadmap (list, or roadmap.sh-style graph), filterable by subject.
import { lazy, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ScreenTop } from "@/components/ui/AppShell";
import RoadmapList from "@/components/roadmap/RoadmapList";
import IslandMap from "@/components/roadmap/IslandMap";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { useMe } from "@/lib/client/me";
import { getCharacter } from "@/config/characters";
import { SUBJECTS, SUBJECT_BY_ID } from "@/config/mathTopics";
import { ArrowIcon } from "@/components/ui/icons";
import { MainButton } from "@/components/ui/Button";

const RoadmapGraph = lazy(() => import("@/components/roadmap/RoadmapGraph"));

export default function RoadmapPage() {
  const router = useRouter();
  const { user, roadmap, load, loaded } = useMe();
  const [view, setView] = useState<"list" | "graph">("list");
  const [subject, setSubject] = useState<string | null>(null);

  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
    const s = new URLSearchParams(window.location.search).get("subject");
    if (s && SUBJECT_BY_ID[s]) setSubject(s);
  }, [load, router]);

  const ch = getCharacter(user?.characterId);
  const sections = subject ? SUBJECT_BY_ID[subject].sections : undefined;

  return (
    <>
      {/* sticky: the title stays while the ≈ 5 k px list scrolls (B P1-8) */}
      <div className="sticky top-0 z-20 bg-ground" data-testid="roadmap-header">
        <ScreenTop title={t.roadmap.title} back="/home" />
      </div>
      {/* desktop: the island stays in view on the left, the lessons scroll on the right, over the whole width */}
      <div className="flex flex-col gap-4 px-[18px] pb-8 md:px-6 md:pt-4 lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-8">
        {roadmap && <IslandMap roadmap={roadmap} />}
        <div className={`flex min-w-0 flex-col gap-4 ${roadmap?.currentId ? "" : "lg:col-span-full"}`}>
        {roadmap && (
          <div className="card flex items-center gap-3 p-3.5">
            <span className="h-12 w-12 flex-none overflow-hidden rounded-full bg-soft2">
              <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-12 w-12" alt="" />
            </span>
            <p className="m-0 text-[14px] leading-[1.35] font-extrabold">
              <span className="text-blue">{ch.name}:</span> {t.roadmap.summary(roadmap.weakCount)}
            </p>
          </div>
        )}
        <div className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px] md:mx-0 md:px-0" role="tablist" aria-label="Fanlar">
          <button type="button" role="tab" aria-selected={!subject} onClick={() => setSubject(null)} className={`btn min-h-tap flex-none px-4 text-[14px] ${!subject ? "bg-blue text-white" : ""}`}>
            {t.home.all}
          </button>
          {SUBJECTS.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={subject === s.id} onClick={() => setSubject(s.id)} className="btn min-h-tap flex-none px-4 text-[14px]" style={subject === s.id ? { background: s.to, color: "#fff" } : undefined}>
              {s.title}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="tablist" aria-label="Ko'rinish">
          {(["list", "graph"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`btn min-h-tap flex-1 text-[14px] ${view === v ? "bg-ink text-white" : "btn-soft"}`}>
              {v === "list" ? t.roadmap.listView : t.roadmap.mapView}
            </button>
          ))}
        </div>
        <Link href="/map" className="btn btn-soft min-h-11 w-full text-[14px]">
          {t.roadmap.mindMap} <ArrowIcon />
        </Link>
        {!loaded || !roadmap ? (
          <div className="p-6 text-center font-extrabold text-mut">{t.common.loading}</div>
        ) : view === "list" ? (
          <RoadmapList roadmap={roadmap} characterId={ch.id} subjectSections={sections} />
        ) : (
          <Suspense fallback={<div className="p-6 text-center font-extrabold text-mut">{t.common.loading}</div>}>
            <RoadmapGraph roadmap={roadmap} />
          </Suspense>
        )}
        {roadmap && !roadmap.currentId && (
          <Link href="/diagnostic" className="btn btn-primary w-full">
            {t.home.diagnostic}
          </Link>
        )}
        {/* desktop: the island pane always shows the current lesson, so no floating button there */}
        {/* the one primary action stays in reach on the long list: sticky just above the tab bar (B P1-8) */}
        {roadmap?.currentId && (
          <div className="sticky bottom-[calc(var(--tabbar-h,84px)+4px)] z-10 -mx-[18px] bg-ground px-[18px] pt-2 pb-1 before:pointer-events-none before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-linear-to-t before:from-ground before:to-transparent md:bottom-4 md:mx-0 md:bg-transparent md:px-0 md:before:hidden lg:hidden" data-testid="roadmap-continue">
            <MainButton href={`/lesson/${roadmap.currentId}`}>{t.roadmap.continue}</MainButton>
          </div>
        )}
        </div>
      </div>
    </>
  );
}

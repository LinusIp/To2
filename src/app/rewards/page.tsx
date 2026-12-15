"use client";
// "Yutuqlar" (design v4 Achievements): back · title, every badge as a medal row with its progress (server:
// GET /api/achievements, src/lib/progress). Loading → skeleton rows; offline → a friendly line; new badges are marked
// seen once shown.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ScreenHeader } from "@/components/ui/v4";
import { Skeleton } from "@/components/ui/Skeleton";
import { AchievementRow } from "@/components/screens/AchievementList";
import { getAchievements, markBadgesSeen, type BadgeView } from "@/lib/progress/client";
import { useBoardMotion } from "@/lib/client/useBoardMotion";
import { sx } from "@/i18n/uz-screens";

export default function RewardsPage() {
  const router = useRouter();
  const [list, setList] = useState<BadgeView[] | null | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, !!list);
  useEffect(() => {
    void getAchievements().then((b) => {
      setList(b);
      const fresh = (b ?? []).filter((x) => x.isNew).map((x) => x.id);
      if (fresh.length) void markBadgesSeen(fresh);
    });
  }, []);
  return (
    <div className="min-h-dvh" ref={root}>
      <ScreenHeader title={sx.ach.title} back={() => (history.length > 1 ? router.back() : router.push("/profile"))} className="sticky top-0 z-20 bg-ground" />
      {list === undefined ? (
        <div className="flex flex-col gap-4 px-5 py-4" aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[72px] w-full rounded-tile" />
          ))}
        </div>
      ) : list === null ? (
        <p className="m-0 px-5 py-6 text-[15px] font-bold text-mut" role="status">
          {sx.ach.offline}
        </p>
      ) : (
        <div className="mx-auto max-w-[1240px] px-4 py-4 md:px-8">
        <ul className="v5-join v5-cols-md-2 v5-ach" data-testid="achievements">
          {list.map((a) => (
            <AchievementRow key={a.id} a={a} />
          ))}
        </ul>
        </div>
      )}
    </div>
  );
}

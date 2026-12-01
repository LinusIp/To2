"use client";
// "Yutuqlar" (design v4 Achievements): back · title, every achievement as a medal row with its progress.
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ScreenHeader } from "@/components/ui/v4";
import { AchievementRow } from "@/components/screens/AchievementList";
import { useMe } from "@/lib/client/me";
import { achievements } from "@/lib/client/progress";
import { sx } from "@/i18n/uz-screens";

export default function RewardsPage() {
  const router = useRouter();
  const { user, lessonsFinished, load } = useMe();
  useEffect(() => {
    void load();
  }, [load]);
  const list = useMemo(() => achievements({ streak: user?.streak ?? 0, lessonsFinished }), [user?.streak, lessonsFinished]);
  return (
    <div className="min-h-dvh">
      <ScreenHeader title={sx.ach.title} back={() => (history.length > 1 ? router.back() : router.push("/profile"))} className="sticky top-0 z-20 bg-ground" />
      <ul className="m-0 list-none divide-y-2 divide-line px-5 py-1" data-testid="achievements">
        {list.map((a) => (
          <AchievementRow key={a.id} a={a} />
        ))}
      </ul>
    </div>
  );
}

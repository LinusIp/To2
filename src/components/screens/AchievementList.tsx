"use client";
// One achievement row (v4 Profile + Achievements): a hexagon medal, the name, the goal, "5/7" and a gold bar.
import { Medal } from "@/components/ui/v4";
import { ProgressBar } from "@/components/ui/Progress";
import type { IconName } from "@/components/ui/icons";
import type { Achievement, AchievementId } from "@/lib/client/progress";
import { sx } from "@/i18n/uz-screens";

const LOOK: Record<AchievementId, { color: string; icon: IconName }> = {
  fiery: { color: "var(--color-streak)", icon: "flame" },
  scholar: { color: "var(--color-brand)", icon: "star" },
  builder: { color: "var(--color-success)", icon: "trophy" },
  sharp: { color: "var(--color-purple)", icon: "target" },
  fast: { color: "var(--color-teal)", icon: "bolt" },
  traveller: { color: "var(--color-chest)", icon: "map" },
};

export function AchievementRow({ a }: { a: Achievement }) {
  const item = sx.ach.items[a.id];
  return (
    <li className="flex items-center gap-3.5 py-3.5" aria-label={sx.ach.progress(item.name, a.value, a.goal)}>
      <span className={a.value >= a.goal ? "" : "opacity-90"}>
        <Medal color={LOOK[a.id].color} icon={LOOK[a.id].icon} size={56} />
      </span>
      <div className="min-w-0 flex-1" aria-hidden>
        <div className="flex items-baseline justify-between gap-2">
          <b className="truncate text-[16px] font-black">{item.name}</b>
          <span className="flex-none text-[13px] font-black text-mut">
            {a.value}/{a.goal}
          </span>
        </div>
        <span className="block text-[13px] font-bold text-mut">{item.goal}</span>
        <ProgressBar value={a.value} max={a.goal} tone="gold" height={10} label={sx.ach.progress(item.name, a.value, a.goal)} className="mt-2" />
      </div>
    </li>
  );
}

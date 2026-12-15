"use client";
// One achievement row (v4 Profile + Achievements): a hexagon medal, the name, the goal, "5/7" and a gold bar.
// A finished badge (unlocked, or its goal reached — the server unlocks it on the next activity) looks finished, like a
// done lesson stop: a green ✓ on the medal, a green "Olingan" chip instead of "20/20" and a full green bar (wave 2).
import { Medal } from "@/components/ui/v4";
import { Icon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/Progress";
import type { IconName } from "@/components/ui/icons";
import type { BadgeId, BadgeView } from "@/lib/progress/client";
import { sx } from "@/i18n/uz-screens";

const LOOK: Record<BadgeId, { color: string; icon: IconName }> = {
  fiery: { color: "var(--color-streak)", icon: "flame" },
  scholar: { color: "var(--color-brand)", icon: "star" },
  sharp: { color: "var(--color-purple)", icon: "target" },
  traveller: { color: "var(--color-chest)", icon: "map" },
};

export function AchievementRow({ a }: { a: BadgeView }) {
  const item = sx.ach.items[a.id];
  const done = a.unlocked || a.value >= a.goal;
  const said = sx.ach.progress(item.name, a.value, a.goal) + (done ? `, ${sx.ach.unlocked.toLowerCase()}` : "");
  return (
    <li data-cell className="flex items-center gap-3.5 py-3.5" aria-label={said} data-done={done ? "1" : undefined}>
      <span className={`relative flex-none ${done ? "" : "opacity-90"}`}>
        <Medal color={LOOK[a.id].color} icon={LOOK[a.id].icon} size={56} />
        {done && (
          <span aria-hidden className="absolute -top-1 -right-1.5 grid size-6 place-items-center rounded-full bg-cta text-white shadow-[0_0_0_3px_var(--color-white)]">
            <Icon name="check" size={15} strokeWidth={3.4} />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1" aria-hidden>
        <div className="flex items-baseline justify-between gap-2">
          <b className="truncate text-[16px] font-black">{item.name}</b>
          {done ? (
            <span className="inline-flex flex-none items-center gap-1 self-center rounded-pill bg-success-soft px-2 py-0.5 text-[12px] font-black text-success-ink">
              <Icon name="check" size={13} strokeWidth={3.4} />
              {sx.ach.unlocked}
            </span>
          ) : (
            <span className="flex-none text-[13px] font-black text-mut">
              {a.value}/{a.goal}
            </span>
          )}
        </div>
        <span className="block text-[13px] font-bold text-mut">{item.goal}</span>
        <ProgressBar value={done ? a.goal : a.value} max={a.goal} tone={done ? "success" : "gold"} height={10} label={said} className="mt-2" />
      </div>
    </li>
  );
}

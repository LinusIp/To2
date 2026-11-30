"use client";
// "Darslar" tab: town picker — one voxel town per course, progress = buildings built.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { brand } from "@/config/brand";
import { ScreenTop } from "@/components/ui/AppShell";
import { ArrowIcon, LockIcon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/Progress";
import { LinkCard } from "@/components/ui/Card";
import { GhostButton } from "@/components/ui/Button";
import { useMe } from "@/lib/client/me";
import { TOWNS, TOWN_DEFAULT_SIZE } from "@/config/towns";
import { CURRICULA } from "@/data/curricula";
import { loadTown, loadTownProgress, resolvePending } from "@/lib/client/town";

export default function TownsPage() {
  const router = useRouter();
  const { load, loaded } = useMe();
  const [progress, setProgress] = useState<Record<string, number[]>>({});
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [images, setImages] = useState<Record<string, string>>({});

  useEffect(() => {
    void (async () => {
      const u = await load(true);
      if (!u) return router.replace("/onboarding");
      await resolvePending(useMe.getState().mastery); // a quest finished elsewhere still counts
      setProgress(await loadTownProgress());
      const towns = await Promise.all(TOWNS.filter((tw) => CURRICULA[tw.curriculum]).map(async (tw) => [tw.id, await loadTown(tw.id)] as const));
      setSizes(Object.fromEntries(towns.map(([id, d]) => [id, d?.town.quests.length ?? TOWN_DEFAULT_SIZE])));
      setImages(Object.fromEntries(towns.map(([id, d]) => [id, d?.town.image ?? "/ui/island.webp"])));
    })();
  }, [load, router]);

  const cards = useMemo(
    () =>
      TOWNS.map((tw) => {
        const available = !!CURRICULA[tw.curriculum];
        const total = sizes[tw.id] ?? TOWN_DEFAULT_SIZE;
        const done = Math.min(total, progress[tw.id]?.length ?? 0);
        return { ...tw, available, total, done };
      }),
    [sizes, progress],
  );

  return (
    <>
      <ScreenTop title={brand.townsHeader} back="/home" />
      <div className="flex flex-col gap-4 px-gutter pb-8 md:px-2">
        <p className="t-small m-0 text-mut">{t.town.pickerIntro}</p>
        {!loaded ? (
          <div className="t-body p-6 text-center text-mut">{t.common.loading}</div>
        ) : (
          cards.map((c) =>
            c.available ? (
              <LinkCard key={c.id} href={`/town/${c.id}`} className="flex items-center gap-3 overflow-hidden p-3" aria-label={`${c.name}, ${t.town.progress(c.done, c.total)}`}>
                {/* TODO(sky-token): bg-blue-100 → the `sky` token once it lands */}
                <span className="h-21 w-21 flex-none overflow-hidden rounded-tile bg-blue-100">
                  <img src={images[c.id] ?? "/ui/island.webp"} alt="" className="h-full w-full object-cover" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-h3 block">{c.name}</span>
                  {/* QA-phaseA: the town colour failed AA (4.49:1 / 2.35:1) — the count is muted ink, the bar carries the colour */}
                  <span className="mt-1 block text-label font-extrabold text-mut">{t.town.progress(c.done, c.total)}</span>
                  <ProgressBar value={Math.round((c.done / Math.max(1, c.total)) * 100)} className="mt-2" label={t.town.progress(c.done, c.total)} height={8} />
                </span>
                <ArrowIcon />
              </LinkCard>
            ) : (
              <div key={c.id} className="flex items-center gap-3 rounded-md bg-soft p-3 text-mut" aria-disabled aria-label={`${c.name}, ${t.town.soon}`}>
                <span className="grid h-21 w-21 flex-none place-items-center rounded-tile bg-line">
                  <LockIcon size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-h3 block text-ink">{c.name}</span>
                  <span className="mt-1 block text-label font-extrabold">
                    {t.town.soon} · {t.town.progress(0, c.total)}
                  </span>
                </span>
              </div>
            ),
          )
        )}
        <GhostButton href="/roadmap" block icon={<ArrowIcon />}>
          {t.roadmap.title}
        </GhostButton>
      </div>
    </>
  );
}

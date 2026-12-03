"use client";
// A unit's path (design v4 Path), /tower/<section-slug>[?course=…]. A voxel-world screen: sky with the unit's island
// and its castle on top, then a green meadow where the lessons climb as chunky blocks from the bottom up — done (gold ✓),
// the current one (big green ★ with grass; the tutor stands next to it with a "+40 XP" bubble), next (dirt ★),
// locked (grey 🔒) — joined by dirt stepping stones and a reward chest every few lessons, on the painted voxel meadow.
// Header: back + a blue unit bar (name, gold progress, "3/8"). The tab bar stays (Darslar). The page opens scrolled
// to the current lesson. Lesson states come from buildTower (src/lib/learning/tower.ts); tapping a lesson opens it.
import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RoundButton } from "@/components/ui/RoundButton";
import { ProgressBar } from "@/components/ui/Progress";
import { Icon } from "@/components/ui/icons";
import { PathNode, ChestNode, pathNodeSize, type PathNodeState } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import { ISLAND, MEADOW, tutorArt, v4Tutor } from "@/components/screens/art";
import { useMe } from "@/lib/client/me";
import { towerArtFor } from "@/config/towers";
import { CURRICULA } from "@/data/curricula";
import { buildTower, findSection, LESSON_XP, skillTitle, type TowerStop } from "@/lib/learning/tower";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";

/** the column the path is drawn in (the mockup's phone width); wider screens centre it on the meadow */
const W = 390;
/** node centres across the column, repeating bottom → top (measured on the mockup) */
const XS = [205, 115, 205, 292, 190, 95, 180, 268];
const STEP = 72; // vertical distance between node centres
const SKY = 276; // the sky band with the island + castle
const BOTTOM = 70; // meadow under the first node
const CHEST_EVERY = 4;

type Item = { kind: "lesson"; stop: TowerStop; state: PathNodeState; index: number } | { kind: "chest"; open: boolean } | { kind: "boss"; stop: TowerStop };

const stateOf = (s: TowerStop): PathNodeState => (s.state === "mastered" ? "done" : s.state === "current" ? "now" : s.state === "next" ? "next" : "locked");


export default function PathScreen({ slug, course }: { slug: string; course?: string | null }) {
  const router = useRouter();
  const { user, mastery, roadmap, load, loaded } = useMe();
  const scrolled = useRef(false);
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  const found = findSection(CURRICULA, slug, course);
  const art = towerArtFor(slug);
  const started = useMemo(() => roadmap?.nodes.filter((n) => n.started).map((n) => n.id) ?? [], [roadmap]);
  const tower = useMemo(
    () => (found && loaded && user ? buildTower(found.curriculum, found.section, mastery, user.grade ?? 6, art, { started }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [found?.curriculum.id, found?.section, mastery, user, loaded, art, started],
  );

  // bottom → top: lessons, a chest after every CHEST_EVERY lessons (when more follow), the castle (unit test) last
  const items = useMemo<Item[]>(() => {
    if (!tower) return [];
    const lessons = tower.stops.filter((s) => s.kind === "lesson");
    const out: Item[] = [];
    lessons.forEach((s, i) => {
      out.push({ kind: "lesson", stop: s, state: stateOf(s), index: i + 1 });
      if ((i + 1) % CHEST_EVERY === 0 && i < lessons.length - 1) out.push({ kind: "chest", open: lessons.slice(0, i + 1).every((l) => l.state === "mastered") });
    });
    const castle = tower.stops.find((s) => s.kind === "castle");
    if (castle) out.push({ kind: "boss", stop: castle });
    return out;
  }, [tower]);

  const height = SKY + BOTTOM + items.length * STEP + 40;
  const at = (i: number) => ({ x: XS[i % XS.length], y: height - BOTTOM - i * STEP });
  const nowIdx = items.findIndex((it) => it.kind === "lesson" && it.state === "now");
  const tutor = v4Tutor(user?.characterId);
  const lessonsTotal = items.filter((i) => i.kind === "lesson").length;
  const lessonsDone = items.filter((i) => i.kind === "lesson" && i.state === "done").length;
  const backHref = `/fan/${found?.curriculum.id ?? "matematika"}`;

  // open on the current lesson (once)
  useEffect(() => {
    if (scrolled.current || nowIdx < 0) return;
    scrolled.current = true;
    const y = at(nowIdx).y;
    window.scrollTo({ top: Math.max(0, y - window.innerHeight / 2), behavior: "instant" as ScrollBehavior });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowIdx]);

  // inclusive voice bus (docs/INCLUSIVE.md): keyingi / oldingi move along the path, ochish opens, orqaga goes back
  useEffect(() => {
    const h = (e: Event) => {
      const cmd = (e as CustomEvent<{ command?: string }>).detail?.command;
      const nodes = [...document.querySelectorAll<HTMLElement>('[data-testid^="stop-"] > :is(a, button)')];
      if (!nodes.length || !cmd) return;
      const i = nodes.indexOf(document.activeElement as HTMLElement);
      const now = nodes.findIndex((n) => n.getAttribute("aria-current") === "step");
      const from = i >= 0 ? i : Math.max(0, now);
      if (cmd === "next" || cmd === "prev") {
        nodes[Math.min(nodes.length - 1, Math.max(0, from + (cmd === "next" ? 1 : -1)))]?.focus();
        e.preventDefault();
      } else if (cmd === "open") {
        nodes[from]?.click();
        e.preventDefault();
      } else if (cmd === "back") {
        goBack();
        e.preventDefault();
      }
    };
    window.addEventListener("a11y:command", h);
    return () => window.removeEventListener("a11y:command", h);
  });

  const goBack = () => {
    const same = typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
    if (same && window.history.length > 1) router.back();
    else router.push(backHref);
  };

  if (loaded && !found)
    return (
      <div className="px-gutter pt-6">
        <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={t.nav.back} href="/fan/matematika" />
        <p className="mt-6 text-small font-bold text-mut">{t.tower.notFound}</p>
      </div>
    );

  const title = found?.section ?? "";
  // the ground: the painted voxel meadow island (public/ui/meadow-island.webp, cut from the v4 island art) stacked down
  // the column, flipped every other time; each lower island overlaps the one above (nearer = lower on screen)
  const ISLE_W = 470;
  const ISLE_H = Math.round((ISLE_W * 637) / 780);
  const ISLE_STEP = 250;
  const isles = Array.from({ length: Math.max(1, Math.ceil((height - SKY + 60) / ISLE_STEP)) }, (_, i) => SKY - 70 + i * ISLE_STEP);
  // where two islands overlap they crossfade (the lower one fades in at its top, the upper one fades out at its
  // bottom) over a grass underlay, so the stack reads as one painted meadow with no straight seams (cloud check m4)
  const OVERLAP = ISLE_H - ISLE_STEP;
  const isleMask = (i: number) => {
    const first = i === 0;
    const last = i === isles.length - 1;
    const g = `linear-gradient(to bottom, ${first ? "#000 0" : `transparent 0, #000 ${Math.round(OVERLAP * 0.8)}px`}, ${last ? "#000 100%" : `#000 calc(100% - ${OVERLAP}px), transparent calc(100% - ${Math.round(OVERLAP * 0.15)}px)`})`;
    return { WebkitMaskImage: g, maskImage: g };
  };

  return (
    <div className="relative overflow-x-clip bg-sky" style={{ minHeight: height }} data-testid="unit-path">
      {/* sky + the unit's island with its castle (the unit test) */}
      <div className="absolute inset-x-0 top-0 bg-sky" style={{ height: SKY }} aria-hidden>
        <span className="absolute top-[70px] right-[-10px] h-9 w-36 rounded-sm bg-sky-soft" />
        <span className="absolute top-[120px] -left-5 h-7 w-28 rounded-sm bg-sky-soft" />
      </div>

      {/* header: back + the blue unit bar */}
      <header className="sticky top-0 z-30 flex items-center gap-2.5 px-3.5 pt-[calc(14px+env(safe-area-inset-top))] pb-2">
        <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={t.nav.back} onClick={goBack} />
        <div className="flex h-[52px] min-w-0 flex-1 items-center gap-3 rounded-[18px] bg-brand px-4 text-white shadow-[0_5px_0_var(--color-brand-pressed)]">
          <h1 className="m-0 min-w-0 flex-1 truncate text-[18px] font-black">{title}</h1>
          <ProgressBar value={lessonsDone} max={Math.max(1, lessonsTotal)} tone="gold" track="scene" height={10} label={sx.path.progressLabel(title)} className="w-[70px] flex-none" />
          <span className="text-[15px] font-black" aria-hidden>
            {sx.path.progress(lessonsDone, lessonsTotal)}
          </span>
        </div>
      </header>

      <div className="relative mx-auto" style={{ width: W, maxWidth: "100%", height, marginTop: -66 }}>
        {/* the painted meadow (aria-hidden) — drawn before the castle so the castle island floats above it */}
        <div aria-hidden>
          {isles.length > 1 && (
            <span
              className="absolute bg-world-grass"
              style={{ left: 0, width: W, top: isles[0] + Math.round(ISLE_H * 0.45), height: isles[isles.length - 1] - isles[0] + Math.round(ISLE_H * 0.1) }}
            />
          )}
          {isles.map((y, i) => (
            <img
              key={y}
              src={MEADOW}
              alt=""
              width={ISLE_W}
              height={ISLE_H}
              loading={i < 3 ? "eager" : "lazy"}
              className="pointer-events-none absolute max-w-none select-none"
              style={{ left: (W - ISLE_W) / 2, top: y, width: ISLE_W, height: ISLE_H, transform: i % 2 ? "scaleX(-1)" : undefined, ...isleMask(i) }}
            />
          ))}
        </div>

        {/* the castle on its island = the unit test (boss) */}
        {items.length > 0 &&
          (() => {
            const boss = items[items.length - 1];
            if (boss.kind !== "boss") return null;
            const node = (
              <img src={ISLAND} alt="" width={180} height={215} className="v4s-float absolute left-1/2 w-[180px] -translate-x-1/2" style={{ top: 70 }} />
            );
            return boss.stop.href && boss.stop.state !== "locked" ? (
              <Link
                href={boss.stop.href}
                aria-label={`${sx.path.castle}, ${ui.v4.nodeState.boss}`}
                className="ui-ring absolute left-1/2 block h-[215px] w-[180px] -translate-x-1/2 rounded-lg"
                style={{ top: 70 }}
              >
                {node}
              </Link>
            ) : (
              <span role="img" aria-label={`${sx.path.castle}, ${ui.v4.nodeState.locked}`} className="absolute left-1/2 block h-[215px] w-[180px] -translate-x-1/2" style={{ top: 70 }}>
                {node}
              </span>
            );
          })()}

        {/* the dirt trail between nodes (3 stepping stones each) */}
        <div aria-hidden>
          {items.slice(0, -1).map((_, i) => {
            if (items[i + 1]?.kind === "boss") return null;
            const a = at(i);
            const b = at(i + 1);
            return [0.3, 0.5, 0.7].map((f) => <span key={`${i}-${f}`} className="v4-trail absolute" style={{ left: a.x + (b.x - a.x) * f - 13, top: a.y + (b.y - a.y) * f - 9 }} />);
          })}
        </div>

        {/* the nodes */}
        <ol className="m-0 list-none p-0">
          {items.map((it, i) => {
            if (it.kind === "boss") return null;
            const { x, y } = at(i);
            if (it.kind === "chest")
              return (
                <li key={`c${i}`} className="absolute" style={{ left: x - 32, top: y - 28 }}>
                  <ChestNode open={it.open} onClick={() => toast(it.open ? sx.path.chestOpened : sx.path.chestLater)} />
                </li>
              );
            const size = pathNodeSize(it.state);
            const href = it.state !== "locked" ? it.stop.href ?? undefined : undefined;
            const label = `${ui.v4.node(it.index, ui.v4.nodeState[it.state])}: ${it.stop.title}`;
            return (
              <li key={it.stop.id} className="absolute" style={{ left: x - size / 2, top: y - size / 2 }} data-testid={`stop-${it.index}`} data-state={it.state}>
                <PathNode state={it.state} index={it.index} href={href} label={label} onClick={it.state === "locked" ? () => toast(it.stop.lockedBy && found ? t.tower.lockedBy(skillTitle(found.curriculum, it.stop.lockedBy)) : t.tower.castleLocked) : undefined} />
              </li>
            );
          })}
        </ol>

        {/* the tutor next to the current lesson, with its reward bubble */}
        {nowIdx >= 0 && items[nowIdx].kind === "lesson" && (
          <div aria-hidden>
            <img src={tutorArt(tutor, "point_full")} alt="" width={80} height={135} className="absolute h-[135px] w-auto" style={{ left: Math.max(0, at(nowIdx).x - 150), top: at(nowIdx).y - 108 }} />
            <span className="pop-in absolute flex items-center gap-1.5 rounded-[14px] bg-card px-2.5 py-1.5 text-[15px] font-black whitespace-nowrap shadow-[0_4px_0_rgba(0,0,0,0.12)]" style={{ left: Math.max(0, at(nowIdx).x - 95), top: at(nowIdx).y - 96 }}>
              <span className="max-w-[118px] truncate text-ink">{items[nowIdx].kind === "lesson" ? (items[nowIdx] as { stop: TowerStop }).stop.title : ""}</span>
              <span className="text-xp-icon">
                <Icon name="bolt" size={16} />
              </span>
              <span className="text-xp-ink">{LESSON_XP}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

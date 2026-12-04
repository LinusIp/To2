"use client";
// A unit's path (design v5 island, docs/design/buddy-design-v5/darslar-island.html), /tower/<section-slug>[?course=…].
// Sky + ONE big voxel island (public/ui/island.webp) whose paved road climbs to a temple: the lessons are voxel stops
// on that road, bottom → top — done (gold ★ + green ✓ badge) · current (big green ★, pulsing ring, aria-current, a
// callout beside it: tutor face, "Hozirgi dars", "+40 XP", the full title) · open (dirt ★) · the next locked one
// (orange 🔒) · later locked ones (brown stone ★) — joined by dirt stepping stones, with a reward chest every
// CHEST_EVERY lessons on the road. The unit test is a trophy tile on the temple's steps (locked / open).
// Units with more than 6 lessons keep the last 6 on the island; the earlier ones continue below it on the stacked
// meadow (meadow-island.webp), and the page scrolls. Geometry: ./island.ts (pure, tested).
// Header: back · blue unit bar (name, 50 px gold progress, "3/6") · streak chip. The tab bar stays (Darslar).
// The page opens with the current stop at ~60 % of the viewport. Lesson states come from buildTower
// (src/lib/learning/tower.ts); a locked stop says what to finish first in a two-line toast (lockText, access.ts).
import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { RoundButton } from "@/components/ui/RoundButton";
import { ProgressBar } from "@/components/ui/Progress";
import { Icon } from "@/components/ui/icons";
import { HudStat, PathNode, ChestNode, pathNodeSize, type PathNodeState } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import { ISLAND, MEADOW, tutorArt, v4Tutor } from "@/components/screens/art";
import { useStreak } from "@/components/screens/useStreak";
import { useMe } from "@/lib/client/me";
import { towerArtFor } from "@/config/towers";
import { CURRICULA } from "@/data/curricula";
import { lockText } from "@/lib/learning/access";
import { buildTower, findSection, LESSON_XP, type TowerStop } from "@/lib/learning/tower";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";
import { calloutBeside, COL, ISLAND_ART, ISLE_H, ISLE_STEP, ISLE_W, layoutIsland, type SlotKind } from "./island";

const CHEST_EVERY = 4;

type Item = { kind: "lesson"; stop: TowerStop; state: PathNodeState; index: number } | { kind: "chest"; open: boolean };

/** tower state → stop look: the first locked lesson is the "next locked" one (orange), the others are "later" */
const stateOf = (s: TowerStop): PathNodeState =>
  s.state === "mastered" ? "done" : s.state === "current" ? "now" : s.state === "next" ? "next" : s.lockTier === "next" ? "locked" : "later";

export default function PathScreen({ slug, course }: { slug: string; course?: string | null }) {
  const router = useRouter();
  const { user, mastery, roadmap, load, loaded } = useMe();
  const streak = useStreak();
  const scrolled = useRef(false);
  const box = useRef<HTMLDivElement>(null);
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

  // bottom → top: lessons, a chest after every CHEST_EVERY lessons (when more follow); the unit test sits at the temple
  const items = useMemo<Item[]>(() => {
    if (!tower) return [];
    const lessons = tower.stops.filter((s) => s.kind === "lesson");
    const out: Item[] = [];
    lessons.forEach((s, i) => {
      out.push({ kind: "lesson", stop: s, state: stateOf(s), index: i + 1 });
      if ((i + 1) % CHEST_EVERY === 0 && i < lessons.length - 1) out.push({ kind: "chest", open: lessons.slice(0, i + 1).every((l) => l.state === "mastered") });
    });
    return out;
  }, [tower]);
  const castle = tower?.stops.find((s) => s.kind === "castle") ?? null;
  const testOpen = !!castle && castle.state !== "locked" && !!castle.href;

  const size = (i: number) => {
    const it = items[i];
    return it.kind === "chest" ? 64 : pathNodeSize(it.state);
  };
  const layout = useMemo(
    () => layoutIsland(items.map((it): SlotKind => it.kind), (i) => (items[i].kind === "chest" ? 32 : pathNodeSize((items[i] as { state: PathNodeState }).state) / 2)),
    [items],
  );
  const { at, boss, stones, height, isles } = layout;

  const nowIdx = items.findIndex((it) => it.kind === "lesson" && it.state === "now");
  const tutor = v4Tutor(user?.characterId);
  const lessonsTotal = items.filter((i) => i.kind === "lesson").length;
  const lessonsDone = items.filter((i) => i.kind === "lesson" && i.state === "done").length;
  const backHref = `/fan/${found?.curriculum.id ?? "matematika"}`;

  // open with the current stop in view: a unit that fits on the island is left alone when the stop is on screen; a
  // long unit (island + meadow) is scrolled so the stop sits at ~60 % of the viewport, with the done ones under it. With everything done the page stays at the top (the temple).
  useEffect(() => {
    if (scrolled.current || !items.length || !box.current) return;
    scrolled.current = true;
    if (nowIdx < 0) return;
    const y = box.current.getBoundingClientRect().top + window.scrollY + at[nowIdx].y;
    const tabbar = window.matchMedia("(min-width: 768px)").matches ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tabbar-h")) || 84;
    const r = size(nowIdx) / 2 + 16;
    if (!isles.length && y - r >= window.scrollY + 80 && y + r <= window.scrollY + window.innerHeight - tabbar) return;
    window.scrollTo({ top: Math.max(0, y - window.innerHeight * 0.6), behavior: "instant" as ScrollBehavior });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, nowIdx, at]);

  // inclusive voice bus (docs/INCLUSIVE.md): keyingi / oldingi move along the path, ochish opens, orqaga goes back
  useEffect(() => {
    const h = (e: Event) => {
      const cmd = (e as CustomEvent<{ command?: string }>).detail?.command;
      const nodes = [...document.querySelectorAll<HTMLElement>('[data-testid^="stop-"] > :is(a, button), [data-testid="unit-test"] > :is(a, button)')];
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
  const lessonItems = items.filter((i): i is Extract<Item, { kind: "lesson" }> => i.kind === "lesson");
  /** "Avval 4-darsni tugating" + "4. <title>" when the blocker is a stop of this unit, else its title + its unit */
  const lockOf = (stop: TowerStop): { text: string; sub?: string } => {
    if (!stop.lockedBy || !found) return { text: lockText(null) };
    const inUnit = lessonItems.find((l) => l.stop.id === stop.lockedBy);
    if (inUnit) return { text: lockText({ order: inUnit.index, title: inUnit.stop.title }), sub: `${inUnit.index}. ${inUnit.stop.title}` };
    const sk = found.curriculum.skills.find((s) => s.id === stop.lockedBy);
    return { text: lockText({ order: 0, title: sk?.title_uz ?? "" }), sub: sk?.section };
  };
  const lockToast = (r: { text: string; sub?: string }) => toast(r.text, "info", r.sub ? 3400 : 2600, { sub: r.sub, icon: <Icon name="lock" size={20} strokeWidth={2.8} /> });

  // the stacked meadow under the island (long units only): each lower isle overlaps the one above and they crossfade
  // over a grass underlay, so the stack reads as one painted meadow with no straight seams (cloud check m4)
  const OVERLAP = ISLE_H - ISLE_STEP;
  const isleMask = (i: number) => {
    const first = i === 0;
    const last = i === isles.length - 1;
    const g = `linear-gradient(to bottom, ${first ? "#000 0" : `transparent 0, #000 ${Math.round(OVERLAP * 0.8)}px`}, ${last ? "#000 100%" : `#000 calc(100% - ${OVERLAP}px), transparent calc(100% - ${Math.round(OVERLAP * 0.15)}px)`})`;
    return { WebkitMaskImage: g, maskImage: g };
  };

  // the callout: beside the current stop (or the open unit test), on the side away from the nearer screen edge
  const call = (() => {
    if (nowIdx >= 0) {
      const it = items[nowIdx] as Extract<Item, { kind: "lesson" }>;
      const p = at[nowIdx];
      return { ...calloutBeside(p.x, size(nowIdx)), y: p.y, face: tutorArt(tutor, "idle_face"), eyebrow: sx.path.now, xp: true, text: it.stop.title };
    }
    if (testOpen) return { ...calloutBeside(boss.x, pathNodeSize("boss", true) + 4), y: boss.y, face: tutorArt(tutor, "cheer_half"), eyebrow: t.tower.castle, xp: false, text: t.tower.castleMeta };
    return null;
  })();

  return (
    <div
      ref={box}
      className="relative -mb-[calc(var(--tabbar-h,84px)+16px)] overflow-clip bg-sky pb-[calc(var(--tabbar-h,84px)+16px)] md:mb-0 md:pb-0"
      style={{ minHeight: `max(${height}px, 100dvh)` }}
      data-testid="unit-path"
    >
      {/* sky: flat voxel clouds */}
      <div className="absolute inset-x-0 top-0" style={{ height: 420 }} aria-hidden>
        <span className="absolute top-[150px] -left-6 h-[26px] w-24 rounded-sm bg-sky-soft" />
        <span className="absolute top-[96px] right-[-30px] h-[30px] w-[120px] rounded-sm bg-sky-soft" />
        <span className="absolute top-[300px] right-[-22px] h-6 w-[90px] rounded-sm bg-sky-soft" />
      </div>

      {/* header: back · the blue unit bar · streak */}
      <header className="sticky top-0 z-30 flex items-center gap-2 px-3.5 pt-[calc(14px+env(safe-area-inset-top))] pb-2">
        <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={t.nav.back} onClick={goBack} />
        <div className="flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-[18px] bg-brand pr-3 pl-3.5 text-white shadow-[0_5px_0_var(--color-brand-pressed)]">
          <h1 className="m-0 line-clamp-2 min-w-0 flex-1 text-[17px] leading-[1.1] font-black">{title}</h1>
          <ProgressBar value={lessonsDone} max={Math.max(1, lessonsTotal)} tone="gold" track="scene" height={10} label={sx.path.progressLabel(title)} className="w-[50px] flex-none" />
          <span className="flex-none text-[15px] font-black" aria-hidden>
            {sx.path.progress(lessonsDone, lessonsTotal)}
          </span>
        </div>
        <HudStat kind="streak" value={streak} href="/profile" className="v4-island-streak flex-none" />
      </header>

      <div className="relative mx-auto" style={{ width: COL, maxWidth: "100%", height, marginTop: -74 }}>
        {/* the ground (aria-hidden): the stacked meadow for long units, then the island on top of it */}
        <div aria-hidden>
          {isles.length > 1 && (
            <span
              className="absolute bg-world-grass"
              style={{ left: 0, width: COL, top: isles[0] + Math.round(ISLE_H * 0.45), height: isles[isles.length - 1] - isles[0] + Math.round(ISLE_H * 0.1) }}
            />
          )}
          {isles.map((y, i) => (
            <img
              key={y}
              src={MEADOW}
              alt=""
              width={ISLE_W}
              height={ISLE_H}
              loading={i < 2 ? "eager" : "lazy"}
              className="pointer-events-none absolute max-w-none select-none"
              style={{ left: (COL - ISLE_W) / 2, top: y, width: ISLE_W, height: ISLE_H, transform: i % 2 ? "scaleX(-1)" : undefined, ...isleMask(i) }}
            />
          ))}
          <img
            src={ISLAND}
            alt=""
            width={ISLAND_ART.width}
            height={ISLAND_ART.height}
            fetchPriority="high"
            className="pointer-events-none absolute max-w-none select-none"
            style={{ left: ISLAND_ART.left, top: ISLAND_ART.top, width: ISLAND_ART.width, height: ISLAND_ART.height }}
          />
        </div>

        {/* the dirt trail (stepping stones along the road) */}
        <div aria-hidden>
          {stones.map((s, i) => (
            <span key={i} className="v4-trail absolute" style={{ left: s.x - 13, top: s.y - 9 }} />
          ))}
        </div>

        {/* the stops, bottom → top, then the unit test on the temple's steps */}
        <ol className="m-0 list-none p-0">
          {items.map((it, i) => {
            const { x, y } = at[i];
            if (it.kind === "chest")
              return (
                <li key={`c${i}`} className="absolute" style={{ left: x - 32, top: y - 28 }}>
                  <ChestNode open={it.open} onClick={() => toast(it.open ? sx.path.chestOpened : sx.path.chestLater)} />
                </li>
              );
            const sz = size(i);
            const locked = it.state === "locked" || it.state === "later";
            const href = !locked ? (it.stop.href ?? undefined) : undefined;
            const why = locked ? lockOf(it.stop) : null;
            const label = `${ui.v4.node(it.index, ui.v4.nodeState[locked ? "locked" : (it.state as "done" | "now" | "next")])}: ${it.stop.title}${why ? `. ${why.text}` : ""}`;
            return (
              <li key={it.stop.id} className="absolute" style={{ left: x - sz / 2, top: y - sz / 2 }} data-testid={`stop-${it.index}`} data-state={it.state}>
                <PathNode state={it.state} index={it.index} href={href} label={label} onClick={why ? () => lockToast(why) : undefined} />
              </li>
            );
          })}
          {castle && (
            <li
              className="absolute"
              style={{ left: boss.x - pathNodeSize("boss", testOpen) / 2, top: boss.y - pathNodeSize("boss", testOpen) / 2 }}
              data-testid="unit-test"
              data-state={testOpen ? "open" : "locked"}
            >
              <PathNode
                state="boss"
                open={testOpen}
                index={lessonsTotal + 1}
                href={testOpen ? (castle.href ?? undefined) : undefined}
                label={testOpen ? `${sx.path.castle}: ${t.tower.castle}, ${ui.v4.nodeState.boss}` : `${sx.path.castle}: ${t.tower.castle}, ${ui.v4.nodeState.locked}. ${t.tower.castleLocked}`}
                onClick={testOpen ? undefined : () => lockToast({ text: t.tower.castleLocked })}
              />
            </li>
          )}
        </ol>

        {/* the callout beside the current stop: tutor face · "Hozirgi dars" · +40 XP · the full title (≤ 2 lines) */}
        {call && (
          <div
            aria-hidden
            data-testid="callout"
            data-side={call.side}
            className="v4-island-callout"
            style={{ left: call.left, top: call.y, width: call.side === "right" ? `min(${call.width}px, calc(100% - ${call.left + 8}px))` : call.width }}
          >
            <div className="pop-in">
              <img src={call.face} alt="" width={40} height={40} className="h-10 w-10 flex-none rounded-full bg-ground-2 object-cover" style={call.xp ? undefined : { objectPosition: "50% 12%" }} />
              <span className="min-w-0 flex-1">
                <span className="mb-0.5 flex items-center justify-between gap-1.5">
                  <span className="text-[11px] leading-tight font-black tracking-[0.05em] whitespace-nowrap text-success-ink uppercase">{call.eyebrow}</span>
                  {call.xp && (
                    <span className="inline-flex items-center gap-0.5 text-[13px] leading-none font-black whitespace-nowrap text-xp-ink">
                      <span className="text-xp-icon">
                        <Icon name="bolt" size={14} />
                      </span>
                      {sx.path.lessonXp(LESSON_XP)}
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 block text-[14px] leading-[1.2] font-black text-ink">{call.text}</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

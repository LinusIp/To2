"use client";
// A unit's path (design v4 Path), /tower/<section-slug>[?course=…]. A voxel-world screen: sky with the unit's island
// and its castle on top, then a green meadow where the lessons climb as chunky blocks from the bottom up — done (gold ✓),
// the current one (big green ★ with grass; the tutor stands next to it with a "+40 XP" bubble), next (dirt ★),
// locked (grey 🔒) — joined by dirt stepping stones, a reward chest every few lessons, voxel trees and grass specks.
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
import { ISLAND, tutorArt, v4Tutor } from "@/components/screens/art";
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

/** a tiny deterministic random (the same meadow every visit) */
const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};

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
  // decoration: trees + specks + flowers in the meadow margins
  const deco = Array.from({ length: Math.ceil((height - SKY) / 60) }, (_, i) => i);

  return (
    <div className="relative overflow-x-clip bg-world-grass" style={{ minHeight: height }} data-testid="unit-path">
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

        {/* meadow decoration (aria-hidden) */}
        <div aria-hidden>
          {deco.map((i) => {
            const y = SKY + 20 + i * 60 + rnd(i) * 30;
            const left = rnd(i + 50) < 0.5;
            const x = left ? 10 + rnd(i + 7) * 40 : W - 60 + rnd(i + 9) * 40;
            const size = 30 + Math.round(rnd(i + 3) * 18);
            return (
              <span key={`d${i}`}>
                {i % 2 === 0 && (
                  <span className="absolute" style={{ left: x, top: y }}>
                    <span className="block rounded-[6px] bg-world-tree" style={{ width: size, height: size, boxShadow: `inset 0 -${Math.round(size / 5.5)}px 0 var(--color-world-tree-edge), inset ${Math.round(size / 4)}px 0 0 var(--color-world-speck)` }} />
                    <span className="mx-auto block bg-world-trunk" style={{ width: Math.round(size / 4), height: Math.round(size / 2.2) }} />
                  </span>
                )}
                <span className="absolute h-2.5 w-2.5 bg-world-speck" style={{ left: (rnd(i + 21) * W) | 0, top: y + 26 }} />
                <span className="absolute h-2.5 w-2.5 bg-world-speck" style={{ left: (rnd(i + 31) * W) | 0, top: y - 6 }} />
                {i % 3 === 1 && <span className="absolute h-2 w-2 bg-world-flower" style={{ left: (rnd(i + 41) * (W - 40)) | 0, top: y + 12, boxShadow: "0 8px 0 var(--color-world-tree)" }} />}
              </span>
            );
          })}
        </div>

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

"use client";
// Topic tower (Buddy UI v2 · mockup docs/mockups/v2/4-mavzu-minorasi.png): the painted tower with one lesson stop per
// skill ON its road (bottom → top), the castle "Qal'a — sinov" at the top, and one bottom card with ONE green button.
// Stops are real buttons (≥ 44 px); state = colour + icon + word (every stop's aria-label names its state).
// Mockup labelling: done stops, the current stop and the next two carry a label card; stops further up are quiet grey
// circles (a lock if locked, else just the number) without a label; the castle is always labelled.
// The header (back · title · progress · trophy) is sticky, so it stays on screen when the page scrolls to the current stop.
// Tapping a stop selects it (the card shows it); "Darsni boshlash" opens it. Voice: the inclusive bus `a11y:command`
// (next / prev / open / back). Motion: the art floats (.float-img), the current stop pulses (.pulse-current) — both off
// with reduced motion / calm mode. Tokens + primitives only (docs/interfaces.md §1–2).
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { MainButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RoundButton } from "@/components/ui/RoundButton";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { BackIcon, CheckIcon, LockIcon, PlayIcon, TrophyIcon } from "@/components/ui/icons";
import { useMe } from "@/lib/client/me";
import { getCharacter } from "@/config/characters";
import { towerArtFor } from "@/config/towers";
import { CURRICULA } from "@/data/curricula";
import { buildTower, findSection, LESSON_MINUTES, LESSON_XP, skillTitle, type TowerStop } from "@/lib/learning/tower";

// the light sky the painted tower fades into (mockup: the card floats over sky, not paper)
const SKY = "bg-sky";

/** How a stop LOOKS (its state word is always in the aria-label). */
type Look = "mastered" | "current" | "next" | "quiet" | "lock";

const CIRCLE: Record<Look, string> = {
  mastered: "bg-cta text-white",
  current: "bg-gold text-ink pulse-current",
  next: "bg-card text-cta",
  quiet: "bg-faint text-white",
  lock: "bg-faint text-white",
};

function StopIcon({ s, look }: { s: TowerStop; look: Look }) {
  if (look === "mastered") return <CheckIcon size={20} />;
  if (look === "current") return <PlayIcon size={20} />;
  if (look === "lock") return <LockIcon size={16} />;
  return <span className={`${look === "quiet" ? "text-body" : "text-h3"} font-black`}>{s.n}</span>;
}

/** Mockup rule: labels on done stops, the current one, the next two and the castle; the rest are quiet circles. */
function looks(stops: TowerStop[]): { look: Look; labelled: boolean }[] {
  const cur = stops.findIndex((s) => s.state === "current");
  let upcoming = 0;
  return stops.map((s, i) => {
    if (s.state === "mastered") return { look: "mastered", labelled: true };
    if (s.state === "current") return { look: "current", labelled: true };
    if (s.kind === "castle") return { look: s.state === "locked" ? "lock" : "next", labelled: true };
    if (i > cur && upcoming < 2) {
      upcoming++;
      return { look: s.state === "locked" ? "lock" : "next", labelled: true };
    }
    return { look: s.state === "locked" ? "lock" : "quiet", labelled: false };
  });
}

export default function TowerScreen({ slug, course }: { slug: string; course?: string | null }) {
  const router = useRouter();
  const { user, mastery, roadmap, load, loaded } = useMe();
  const [sel, setSel] = useState<number | null>(null);
  const pins = useRef<Record<number, HTMLButtonElement | null>>({});
  const header = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  const found = findSection(CURRICULA, slug, course);
  const art = towerArtFor(slug);
  const started = useMemo(() => roadmap?.nodes.filter((n) => n.started).map((n) => n.id) ?? [], [roadmap]);
  const tower = useMemo(
    // built only once the learner is loaded: no flash of a default tower (wrong states, wrong tutor)
    () => (found && loaded && user ? buildTower(found.curriculum, found.section, mastery, user.grade ?? 6, art, { started }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [found?.curriculum.id, found?.section, mastery, user, loaded, art, started],
  );
  const shown = useMemo(() => (tower ? looks(tower.stops) : []), [tower]);
  const donePct = tower ? Math.round((tower.done / Math.max(1, tower.total)) * 100) : 0;
  const ch = getCharacter(user?.characterId);
  const selected = tower?.stops.find((s) => s.n === sel) ?? tower?.current ?? tower?.stops.find((s) => s.state !== "mastered") ?? tower?.stops[0] ?? null;
  const backHref = `/fan/${found?.curriculum.id ?? "matematika"}`;

  // first view: bring the current stop between the sticky header and the bottom card (once); the header stays put
  const scrolled = useRef(false);
  const curN = tower?.current?.n;
  useEffect(() => {
    if (!loaded || scrolled.current || !curN) return;
    const el = pins.current[curN];
    const card = document.querySelector<HTMLElement>("[data-tower-card]");
    if (!el) return;
    scrolled.current = true;
    const r = el.getBoundingClientRect();
    const top = (header.current?.getBoundingClientRect().bottom ?? 0) + 8;
    const bottom = window.innerHeight - (card?.offsetHeight ?? 220) - 16;
    // scroll only as far as needed: the less it scrolls, the less of the tower top hides under the header
    const dy = r.bottom > bottom ? r.bottom - bottom : r.top < top ? r.top - top : 0;
    if (dy) window.scrollBy({ top: dy, behavior: "instant" as ScrollBehavior });
  }, [loaded, curN]);

  const goBack = () => {
    const sameOrigin = typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
    if (sameOrigin && window.history.length > 1) router.back();
    else router.push(backHref);
  };

  // inclusive voice bus (docs/INCLUSIVE.md): keyingi / oldingi / ochish / orqaga
  const voice = useRef<(e: Event) => void>(() => {});
  voice.current = (e: Event) => {
    if (!tower) return;
    const cmd = (e as CustomEvent<{ command?: string }>).detail?.command;
    const cur = selected?.n ?? 1;
    if (cmd === "next" || cmd === "prev") {
      const n = cmd === "next" ? Math.min(tower.stops.length, cur + 1) : Math.max(1, cur - 1);
      setSel(n);
      pins.current[n]?.focus();
    } else if (cmd === "open" || cmd === "continue") {
      if (selected?.href) router.push(selected.href);
    } else if (cmd === "back") goBack();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const h = (e: Event) => voice.current(e);
    window.addEventListener("a11y:command", h);
    return () => window.removeEventListener("a11y:command", h);
  }, []);

  if (loaded && !found) {
    return (
      <div className="mx-auto flex max-w-120 flex-col gap-4 px-gutter pt-6">
        <p className="t-h2 m-0">{t.tower.notFound}</p>
        <MainButton href="/home">{t.tabs.home}</MainButton>
      </div>
    );
  }

  const title = (s: TowerStop) => (s.kind === "castle" ? t.tower.castle : s.title);
  const label = (s: TowerStop) => t.tower.stopLabel(s.n, title(s), t.tower.state[s.state]);
  const metaOf = (s: TowerStop) => {
    if (s.state === "locked") return s.kind === "castle" ? t.tower.castleLocked : t.tower.lockedBy(skillTitle(found!.curriculum, s.lockedBy));
    if (s.kind === "castle") return t.tower.castleMeta;
    const meta = t.tower.meta(ch.name, LESSON_MINUTES, LESSON_XP);
    // the mockup's card is the current lesson, without a state word; other stops say what they are
    return s.state === "current" ? meta : `${t.tower.state[s.state]} · ${meta}`;
  };

  return (
    // overflow: clip (not hidden) so nothing can widen the page and the header / bottom card stay sticky
    <div className={`mx-auto flex min-h-dvh w-full max-w-120 flex-col overflow-x-clip ${SKY} md:min-h-0 md:bg-transparent`}>
      <section className={`relative [container-type:inline-size] md:mt-4 md:overflow-clip md:rounded-lg ${SKY}`} aria-label={found ? t.tower.road(found.section) : undefined}>
        {/* sticky header over the sky: a soft navy scrim keeps the white title readable over the art */}
        <div ref={header} data-tower-header className="sticky top-0 z-20 flex items-start gap-3 bg-linear-to-b from-navy/50 to-transparent px-gutter pt-[max(var(--spacing-gutter),env(safe-area-inset-top))] pb-8">
          <RoundButton icon={<BackIcon />} label={t.tower.back} onClick={goBack} className="flex-none" />
          <div className="min-w-0 flex-1 pt-0.5 text-white">
            <h1 className="t-h2 m-0 text-white">{found ? t.tower.title(found.section) : t.common.loading}</h1>
            {tower && <p className="m-0 text-small font-extrabold">{t.tower.sub(tower.done, tower.total, tower.curriculumTitle)}</p>}
          </div>
          {/* the trophy chip = finished stops, the same number as "x / n bosqich" (To2-qa: was mean mastery, 30 % vs 0 / 10) */}
          {tower && (
            <span className="v2-pill flex-none text-cta" role="img" aria-label={t.tower.percentLabel(donePct)}>
              <TrophyIcon size={18} />
              {t.tower.percent(donePct)}
            </span>
          )}
        </div>

        {/* the painted tower + stops (they float with it); the art is zoom× the column's width, centred (its sides
            are only sky), starts under the header and fades into the sky at the bottom */}
        <div className="float-img relative -mt-24"style={{ width: `${art.zoom * 100}%`, marginLeft: `${-(art.zoom - 1) * 50}%`, aspectRatio: `${art.width} / ${art.height}` }}>
          <img
            src={art.image}
            alt=""
            className="absolute inset-0 h-full w-full select-none"
            draggable={false}
            // a mask only reads alpha: any opaque token works
            style={{ maskImage: "linear-gradient(to bottom, var(--color-ink) 86%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, var(--color-ink) 86%, transparent)" }}
          />
          {tower?.stops.map((s, i) => {
            const isSel = selected?.n === s.n;
            const { look, labelled } = shown[i];
            return (
              <button
                key={s.n}
                ref={(el) => {
                  pins.current[s.n] = el;
                }}
                type="button"
                data-testid={`stop-${s.n}`}
                data-state={s.state}
                data-look={look}
                aria-label={label(s)}
                aria-pressed={isSel}
                onClick={() => setSel(s.n)}
                onFocus={() => setSel(s.n)}
                className="ui-ring absolute z-10 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-pill"
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
              >
                {/* unlabelled stops are smaller and grey (the mockup's quiet circles); the button stays 48 px */}
                <span className={`grid place-items-center rounded-pill border-white ${labelled ? "h-12 w-12 border-3 shadow-float" : "h-10 w-10 border-2 shadow-pill"} ${CIRCLE[look]} ${isSel ? "ring-4 ring-white/90" : ""}`}>
                  <StopIcon s={s} look={look} />
                </span>
                {labelled && (
                  // label card: title + state word (colour is never the only signal)
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute top-1/2 w-max -translate-y-1/2 rounded-tile bg-card px-2.5 py-1 text-left shadow-pill ${s.side === "left" ? "right-[calc(100%+--spacing(1.5))]" : "left-[calc(100%+--spacing(1.5))]"}`}
                    // up to the column's edge: centre → edge, minus half a stop (24 px), the gap (6 px) and a 6 px margin
                    style={{ maxWidth: `min(calc(var(--spacing) * 44), calc(${(s.reach * 100).toFixed(2)}cqw - var(--spacing) * 9))` }}
                  >
                    <span className="line-clamp-2 text-label leading-tight font-black text-ink">{title(s)}</span>
                    <span className="block text-caption leading-tight font-extrabold text-mut">{t.tower.state[s.state]}</span>
                  </span>
                )}
                {s.state === "current" && s.kind === "lesson" && (
                  <span aria-hidden className={`pointer-events-none absolute top-1/2 h-10 w-10 -translate-y-1/2 overflow-hidden rounded-pill border-3 border-gold bg-card ${s.side === "left" ? "left-[calc(100%+--spacing(1))]" : "right-[calc(100%+--spacing(1))]"}`}>
                    <TutorPortrait id={ch.id} pose="idle" frame="face" className="h-full w-full" alt="" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* bottom card: the selected (default: current) stop + ONE green button */}
      {tower && selected && (
        <div data-tower-card className="sticky bottom-0 z-30 -mt-10 bg-linear-to-b from-transparent to-sky-soft to-30% px-3 pt-3 pb-[max(var(--spacing-stack),env(safe-area-inset-bottom))] md:to-paper">
          <Card className="flex flex-col gap-3 rounded-lg p-4" aria-live="polite">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 flex-none place-items-center rounded-tile bg-hint-soft text-hint-soft-ink" aria-hidden>
                {selected.state === "locked" ? <LockIcon size={18} /> : selected.state === "mastered" ? <CheckIcon size={22} /> : <PlayIcon size={22} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-h3 m-0">
                  {selected.n}. {title(selected)}
                </p>
                <p className="t-small m-0 text-mut">{metaOf(selected)}</p>
              </div>
            </div>
            {selected.href && (
              <MainButton href={selected.href} data-testid="tower-start" icon={<PlayIcon size={20} />}>
                {selected.kind === "castle" ? t.tower.startTest : t.tower.start}
              </MainButton>
            )}
          </Card>
        </div>
      )}
      {!tower && <div className="t-body p-6 text-center text-mut">{t.common.loading}</div>}
      <Link href={backHref} className="sr-only">
        {t.tower.back}
      </Link>
    </div>
  );
}

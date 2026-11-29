"use client";
// Topic tower (Buddy UI v2 · mockup docs/mockups/v2/4-mavzu-minorasi.png): the painted tower with one lesson stop per
// skill ON its road (bottom → top), the castle "Qal'a — sinov" at the top, and one bottom card with ONE green button.
// Stops are real buttons (≥ 44 px); state = colour + icon + word. Tapping a stop selects it (the card shows it);
// "Darsni boshlash" opens it. Voice: the inclusive bus `a11y:command` (next / prev / open / back).
// Motion: the art floats (.float-img), the current stop pulses (.pulse-current) — both off with reduced motion / calm.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import AppShell from "@/components/ui/AppShell";
import { LinkButton } from "@/components/ui/Button";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { BackIcon, CheckIcon, LockIcon, TrophyIcon } from "@/components/ui/icons";
import { useMe } from "@/lib/client/me";
import { getCharacter } from "@/config/characters";
import { towerArtFor } from "@/config/towers";
import { CURRICULA } from "@/data/curricula";
import { buildTower, findSection, LESSON_MINUTES, LESSON_XP, skillTitle, type TowerStop } from "@/lib/learning/tower";

const PlayIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round">
    <path d="M7 4.5v15l12-7.5z" />
  </svg>
);

const CIRCLE: Record<TowerStop["state"], string> = {
  mastered: "bg-[var(--color-cta)] text-white border-white",
  current: "bg-[var(--color-gold)] text-[var(--color-ink)] border-white pulse-current",
  next: "bg-white text-[var(--color-ink)] border-white",
  locked: "bg-[#d8d2c8] text-[#4f4a42] border-white",
};

function StopIcon({ s }: { s: TowerStop }) {
  if (s.state === "mastered") return <CheckIcon size={20} />;
  if (s.state === "current") return <PlayIcon size={20} />;
  if (s.state === "locked") return <LockIcon size={16} />;
  return <span className="text-[18px] font-black">{s.n}</span>;
}

export default function TowerScreen({ slug, course }: { slug: string; course?: string | null }) {
  const router = useRouter();
  const { user, mastery, roadmap, load, loaded } = useMe();
  const [sel, setSel] = useState<number | null>(null);
  const pins = useRef<Record<number, HTMLButtonElement | null>>({});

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
  const ch = getCharacter(user?.characterId);
  const selected = tower?.stops.find((s) => s.n === sel) ?? tower?.current ?? tower?.stops.find((s) => s.state !== "mastered") ?? tower?.stops[0] ?? null;
  const backHref = `/fan/${found?.curriculum.id ?? "matematika"}`;

  // first view: if the bottom card would hide the current stop (e.g. stop 1 of a fresh tower), scroll it into view once
  const scrolled = useRef(false);
  const curN = tower?.current?.n;
  useEffect(() => {
    if (!loaded || scrolled.current || !curN) return;
    const el = pins.current[curN];
    const card = document.querySelector<HTMLElement>("[data-tower-card]");
    if (!el) return;
    scrolled.current = true;
    const r = el.getBoundingClientRect();
    const limit = window.innerHeight - (card?.offsetHeight ?? 220) - 16;
    if (r.bottom > limit || r.top < 0) window.scrollBy({ top: r.top + r.height / 2 - limit / 2, behavior: "instant" as ScrollBehavior });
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
      <AppShell hideTabs>
        <div className="mx-auto flex max-w-[480px] flex-col gap-4 px-[18px] pt-6">
          <p className="t-h2 m-0">{t.tower.notFound}</p>
          <LinkButton href="/home" variant="green" block>
            {t.tabs.home}
          </LinkButton>
        </div>
      </AppShell>
    );
  }

  const title = (s: TowerStop) => (s.kind === "castle" ? t.tower.castle : s.title);
  const label = (s: TowerStop) => t.tower.stopLabel(s.n, title(s), t.tower.state[s.state]);

  return (
    <AppShell hideTabs>
      {/* overflow: clip (not hidden) so nothing can widen the page and the bottom card stays sticky */}
      <div className="mx-auto flex w-full max-w-[480px] flex-col overflow-x-clip">
        <section
          className="relative overflow-clip [container-type:inline-size] md:mt-4 md:rounded-[30px]"
          style={{ background: "linear-gradient(180deg,#5aa8f0 0%,#8ccbf7 55%,#cfe8fb 100%)" }}
          aria-label={found ? t.tower.road(found.section) : undefined}
        >
          {/* header over the sky */}
          <div className="relative z-20 flex items-start gap-3 px-4 pt-4 pb-10" style={{ background: "linear-gradient(180deg,rgba(14,40,88,.55),rgba(14,40,88,0))" }}>
            <button type="button" onClick={goBack} aria-label={t.tower.back} title={t.tower.back} className="press-in grid h-12 w-12 flex-none place-items-center rounded-full bg-white text-[var(--color-ink)]">
              <BackIcon />
            </button>
            <div className="min-w-0 flex-1 pt-0.5 text-white [text-shadow:0_1px_3px_rgba(10,25,60,.65)]">
              <h1 className="m-0 font-[family-name:var(--font-head)] text-[clamp(20px,6.2vw,24px)] leading-[1.15] font-black">{found ? t.tower.title(found.section) : t.common.loading}</h1>
              {tower && <p className="m-0 text-[14px] font-extrabold">{t.tower.sub(tower.done, tower.total, tower.curriculumTitle)}</p>}
            </div>
            {tower && (
              <span className="flex h-11 flex-none items-center gap-1.5 rounded-full bg-white px-3.5 text-[15px] font-black text-[var(--color-ink)]" role="img" aria-label={t.tower.percentLabel(tower.percent)}>
                <TrophyIcon size={18} />
                {t.tower.percent(tower.percent)}
              </span>
            )}
          </div>

          {/* the painted tower + stops (they float with it) */}
          {/* the art is zoom× the column's width, centred (its sides are only sky): the mockup's framing, more road per stop */}
          <div
            className="float-img relative -mt-[76px]"
            style={{ width: `${art.zoom * 100}%`, marginLeft: `${-(art.zoom - 1) * 50}%`, aspectRatio: `${art.width} / ${art.height}` }}
          >
            <img src={art.image} alt="" className="absolute inset-0 h-full w-full select-none" draggable={false} />
            {tower?.stops.map((s) => {
              const isSel = selected?.n === s.n;
              return (
                <button
                  key={s.n}
                  ref={(el) => {
                    pins.current[s.n] = el;
                  }}
                  type="button"
                  data-testid={`stop-${s.n}`}
                  data-state={s.state}
                  aria-label={label(s)}
                  aria-pressed={isSel}
                  onClick={() => setSel(s.n)}
                  onFocus={() => setSel(s.n)}
                  className="absolute z-10 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-[var(--color-ink)]"
                  style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                >
                  <span className={`grid h-12 w-12 place-items-center rounded-full border-[3px] shadow-[0_4px_0_rgba(0,0,0,.18),0_8px_16px_rgba(20,30,60,.25)] ${CIRCLE[s.state]} ${isSel ? "ring-4 ring-white/90" : ""}`}>
                    <StopIcon s={s} />
                  </span>
                  {/* label card: title + state word (colour is never the only signal) */}
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute top-1/2 w-max -translate-y-1/2 rounded-[14px] bg-white px-2.5 py-1 text-left shadow-[0_3px_0_rgba(0,0,0,.08),0_6px_14px_rgba(20,30,60,.18)] ${s.side === "left" ? "right-[calc(100%+6px)]" : "left-[calc(100%+6px)]"}`}
                    // up to the column's edge: centre → edge, minus half a stop (24 px), the gap (6 px) and a 6 px margin
                    style={{ maxWidth: `min(176px, calc(${(s.reach * 100).toFixed(2)}cqw - 36px))` }}
                  >
                    <span className="line-clamp-2 text-[13px] leading-[1.15] font-black text-[var(--color-ink)]">{title(s)}</span>
                    <span className="block text-[11.5px] leading-[1.2] font-extrabold text-[var(--color-mut)]">{t.tower.state[s.state]}</span>
                  </span>
                  {s.state === "current" && s.kind === "lesson" && (
                    <span aria-hidden className={`pointer-events-none absolute top-1/2 h-10 w-10 -translate-y-1/2 overflow-hidden rounded-full border-[3px] border-[var(--color-gold)] bg-white ${s.side === "left" ? "left-[calc(100%+4px)]" : "right-[calc(100%+4px)]"}`}>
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
          <div data-tower-card className="sticky bottom-0 z-30 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]" style={{ background: "linear-gradient(180deg,rgba(207,232,251,0),var(--color-paper) 30%)" }}>
            <div className="card flex flex-col gap-3 rounded-[26px] p-4" aria-live="polite">
              <div className="flex items-center gap-3">
                <span className="grid h-14 w-14 flex-none place-items-center rounded-[16px] bg-[#fff4d6] text-[var(--color-ink)]" aria-hidden>
                  {selected.state === "locked" ? <LockIcon size={18} /> : selected.state === "mastered" ? <CheckIcon size={22} /> : <PlayIcon size={22} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 font-[family-name:var(--font-head)] text-[19px] leading-tight font-black">
                    {selected.n}. {title(selected)}
                  </p>
                  <p className="m-0 text-[14px] font-bold text-[var(--color-mut)]">
                    {selected.state === "locked"
                      ? selected.kind === "castle"
                        ? t.tower.castleLocked
                        : t.tower.lockedBy(skillTitle(found!.curriculum, selected.lockedBy))
                      : selected.kind === "castle"
                        ? t.tower.castleMeta
                        : `${t.tower.state[selected.state]} · ${t.tower.meta(ch.name, LESSON_MINUTES, LESSON_XP)}`}
                  </p>
                </div>
              </div>
              {selected.href && (
                <LinkButton href={selected.href} variant="green" block data-testid="tower-start">
                  <PlayIcon /> {selected.kind === "castle" ? t.tower.startTest : t.tower.start}
                </LinkButton>
              )}
            </div>
          </div>
        )}
        {!tower && <div className="p-6 text-center font-extrabold text-[var(--color-mut)]">{t.common.loading}</div>}
        <Link href={backHref} className="sr-only">
          {t.tower.back}
        </Link>
      </div>
    </AppShell>
  );
}

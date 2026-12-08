"use client";
// A subject's units (design v4 Subject + Locked), e.g. /fan/matematika. A voxel-world screen: the subject's island
// floats in the sky under a back button, the subject chip and the streak; a white sheet below holds the units as
// chunky block tiles — the current unit big (name, stars, progress, the tutor cheering), the others in a 3-column
// grid (glyph + name + stars). A unit = a curriculum section; it opens its path (/tower/<slug>?course=<subject>).
// Locked unit = every skill still locked on the learner's roadmap (maths). Tapping it opens the Locked sheet:
// the unit to finish first → the locked one, "Avval … o‘rgan", [Sinov] (test out: practice the locked unit) and
// the green [▶ <first unit>]. ?locked=1 opens the sheet on the first locked unit (screenshots).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { RoundButton } from "@/components/ui/RoundButton";
import { BottomSheet } from "@/components/ui/Sheet";
import { Icon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/Progress";
import { HudStat } from "@/components/ui/v4";
import { ISLAND, tutorArt, v4Tutor } from "@/components/screens/art";
import { unitTone } from "@/components/screens/world";
import { useStreak } from "@/components/screens/useStreak";
import { DEFAULT_SUBJECT, getSubject, SUBJECT_BY_ID, subjectSkills } from "@/config/subjects";
import { topoOrder } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { useMe } from "@/lib/client/me";
import { sectionSlug } from "@/lib/learning/tower";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";

interface Unit {
  sec: string;
  n: number;
  pct: number;
  stars: number;
  locked: boolean;
  first: string;
  /** the unit to finish first (locked units) */
  needs: string | null;
  tone: { top: string; side: string };
}

const starsOf = (pct: number) => (pct >= 100 ? 3 : pct >= 60 ? 2 : pct >= 25 ? 1 : 0);

function Stars({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`flex gap-px ${className}`} role="img" aria-label={sx.subject.unitStars(n)}>
      {[0, 1, 2].map((i) => (
        <Icon key={i} name="star" size={14} className={i < n ? "text-xp" : "opacity-35"} />
      ))}
    </span>
  );
}

/** one glyph per unit (B P2-3: 5 of 9 maths units used to share the pie). Drawn here, white on the tile colour, in the
 *  64×64 box of v4 TopicGlyph; unknown sections fall back to the pie. */
type UnitKind = "natural" | "ekuk" | "kasr" | "onli" | "foiz" | "manfiy" | "ifoda" | "tenglama" | "geo" | "koord" | "harakat" | "kuch" | "ish" | "modda" | "gapirish";
export function unitGlyphKind(section: string): UnitKind {
  const s = section.toLowerCase();
  if (/gapirish/.test(s)) return "gapirish";
  if (/o.nli/.test(s)) return "onli";
  if (/kasr/.test(s)) return "kasr";
  if (/ekuk|ekub|bo.linish/.test(s)) return "ekuk";
  if (/natural/.test(s)) return "natural";
  if (/foiz|protsent/.test(s)) return "foiz";
  if (/manfiy|butun son/.test(s)) return "manfiy";
  if (/ifoda/.test(s)) return "ifoda";
  if (/tenglam|algebr/.test(s)) return "tenglama";
  if (/koordinat|grafik|funksiya/.test(s)) return "koord";
  if (/geometr|shakl|perimetr|yuz|burchak/.test(s)) return "geo";
  if (/harakat|tezlik/.test(s)) return "harakat";
  if (/kuch|bosim/.test(s)) return "kuch";
  if (/ish|quvvat|energiya/.test(s)) return "ish";
  if (/modda|massa|zichlik/.test(s)) return "modda";
  return "kasr";
}
const W = { stroke: "currentColor", strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
const TXT = { fill: "currentColor", fontFamily: "var(--font-body)", fontWeight: 900, textAnchor: "middle" as const, dominantBaseline: "central" as const };
const GLYPHS: Record<UnitKind, ReactNode> = {
  natural: <text x="32" y="33" fontSize="22" {...TXT}>123</text>,
  ekuk: (
    <>
      <path d="M16 32h32" {...W} />
      <circle cx="32" cy="19" r="4.5" fill="currentColor" />
      <circle cx="32" cy="45" r="4.5" fill="currentColor" />
    </>
  ),
  kasr: (
    <>
      <circle cx="32" cy="32" r="18" {...W} />
      <path d="M32 32V14A18 18 0 0 1 50 32z" fill="currentColor" />
    </>
  ),
  onli: <text x="32" y="33" fontSize="22" {...TXT}>0,5</text>,
  foiz: (
    <>
      <circle cx="21" cy="21" r="6" {...W} />
      <circle cx="43" cy="43" r="6" {...W} />
      <path d="M45 17L19 47" {...W} />
    </>
  ),
  manfiy: <text x="32" y="33" fontSize="24" {...TXT}>−5</text>,
  ifoda: <text x="32" y="31" fontSize="21" {...TXT}>a+b</text>,
  tenglama: (
    <>
      <path d="M14 24h14M14 34h14M38 20l12 16M50 20L38 36" {...W} />
      <path d="M16 46h32" {...W} opacity=".6" />
    </>
  ),
  geo: (
    <>
      <path d="M14 46L28 18l14 28z" fill="currentColor" />
      <rect x="34" y="30" width="18" height="18" rx="3" {...W} />
    </>
  ),
  koord: (
    <>
      <path d="M18 12v36h34" {...W} />
      <path d="M22 42l26-24" {...W} opacity=".7" />
      <circle cx="38" cy="27" r="4" fill="currentColor" />
    </>
  ),
  harakat: (
    <>
      <path d="M14 32h32M38 22l10 10-10 10" {...W} />
      <path d="M14 22h10M14 42h10" {...W} opacity=".6" />
    </>
  ),
  kuch: (
    <>
      <path d="M32 12v20M24 25l8 8 8-8" {...W} />
      <rect x="16" y="38" width="32" height="12" rx="3" fill="currentColor" />
    </>
  ),
  ish: <path d="M36 10L18 36h13l-4 18 19-27H33z" fill="currentColor" />,
  // English speaking units: two speech bubbles
  gapirish: (
    <>
      <path d="M12 16h28a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H24l-8 7v-7h-4a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4z" fill="currentColor" />
      <path d="M48 26h4a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-2v6l-7-6H34" {...W} />
    </>
  ),
  modda: (
    <>
      <path d="M32 14l16 9v18l-16 9-16-9V23z" {...W} />
      <path d="M16 23l16 9 16-9M32 32v18" {...W} strokeWidth={4} />
    </>
  ),
};
function UnitGlyph({ sec, color, size = 56 }: { sec: string; color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="v4-glyph flex-none" color="var(--color-white)" data-glyph={unitGlyphKind(sec)}>
      <rect width="64" height="64" rx="18" fill={color} />
      {GLYPHS[unitGlyphKind(sec)]}
    </svg>
  );
}

/** tile names never break mid-word (B P2-2): a name with a long word ("Koordinatalar") is set 2 px smaller, and the
 *  browser may hyphenate (lang="uz") as a last resort */
const longWord = (name: string) => Math.max(...name.split(/[\s/]+/).map((w) => w.length));
const nameSize = (name: string) => (longWord(name) > 10 ? "text-[13px]" : "text-[15px]");

export default function SubjectTopics({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const { user, mastery, roadmap, load } = useMe();
  const [sheet, setSheet] = useState<Unit | null>(null);
  const streak = useStreak();
  useEffect(() => {
    void load();
  }, [load]);

  const known = !!SUBJECT_BY_ID[subjectId];
  const isTabRoot = subjectId === DEFAULT_SUBJECT;
  const subject = getSubject(subjectId);
  const tutor = v4Tutor(user?.characterId);
  const skills = useMemo(() => (known ? topoOrder(subjectSkills(subject.id)) : []), [known, subject.id]);

  const units = useMemo<Unit[]>(() => {
    const nodes = new Map((roadmap?.nodes ?? []).map((n) => [n.id, n]));
    const sections = [...new Set(skills.map((s) => s.section))];
    const skillSection = new Map(skills.map((s) => [s.id, s.section]));
    return sections.map((sec, i) => {
      const list = skills.filter((s) => s.section === sec);
      const done = list.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length;
      const started = list.some((s) => (mastery[s.id] ?? 0) > 0);
      const pct = Math.round((done / list.length) * 100);
      const locked = subject.id === "matematika" && roadmap ? list.every((s) => nodes.get(s.id)?.status === "locked") && !started : false;
      const blocker = locked ? list.map((s) => nodes.get(s.id)?.lockedBy).find(Boolean) : null;
      const needs = blocker ? (skillSection.get(blocker) ?? null) : null;
      const first = (list.find((s) => (mastery[s.id] ?? 0) < MASTERED) ?? list[0]).id;
      return { sec, n: list.length, pct, stars: starsOf(pct), locked, first, needs: needs && needs !== sec ? needs : null, tone: unitTone(i) };
    });
  }, [skills, mastery, roadmap, subject.id]);

  // the hero = the unit of the current lesson (else the first open one)
  const curSec = roadmap?.nodes.find((n) => n.id === roadmap.currentId)?.section;
  const hero = units.find((u) => u.sec === curSec && !u.locked) ?? units.find((u) => !u.locked) ?? units[0];
  const rest = units.filter((u) => u !== hero);
  const href = (u: Unit) => `/tower/${sectionSlug(u.sec)}?course=${subject.id}`;

  // ?locked=1 → open the sheet on the first locked unit (screenshots / deep link)
  useEffect(() => {
    // (a fresh guest may have no locked unit yet: then the last unit stands in, so the sheet can still be seen)
    if (new URLSearchParams(window.location.search).get("locked") === "1") setSheet(units.find((u) => u.locked) ?? units[units.length - 1] ?? null);
  }, [units]);

  const needsUnit = sheet ? (units.find((u) => u.sec === sheet.needs) ?? hero) : null;

  return (
    <div className="relative bg-sky">
      {/* sticky header (B P2-3): it stays over the sheet when the units scroll. No back button on the Darslar tab root
          (/fan/matematika); other subjects are opened from Dunyo, so they keep ← */}
      <header className="sticky top-0 z-30 flex items-center gap-2.5 bg-sky px-3.5 pt-[calc(14px+env(safe-area-inset-top))] pb-2" data-testid="subject-header">
        {!isTabRoot && <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={t.nav.back} onClick={() => (history.length > 1 ? router.back() : router.push("/home"))} />}
        <h1 className="m-0 flex h-11 items-center gap-1.5 rounded-pill bg-card/95 pr-3.5 pl-2 text-[16px] font-black">
          <span aria-hidden className="grid h-[30px] w-[30px] place-items-center rounded-pill bg-brand text-[14px] text-white">
            {subject.id === "matematika" ? "½" : subject.icon.slice(0, 2)}
          </span>
          {subject.name}
        </h1>
        <span className="flex-1" />
        <HudStat kind="streak" value={streak} className="h-11 rounded-pill bg-card/95 px-3.5" />
      </header>
      {/* the sky + the subject's island (330 px with the header, as before) */}
      <div className="relative h-[264px] overflow-hidden">
        <span aria-hidden className="absolute top-[4px] left-[250px] h-9 w-36 rounded-sm bg-sky-soft" />
        <span aria-hidden className="absolute top-[54px] -left-5 h-7 w-28 rounded-sm bg-sky-soft" />
        <img src={ISLAND} alt={sx.path.island(subject.name)} width={266} height={318} className="v4s-float absolute top-[-6px] left-1/2 w-[266px] -translate-x-1/2" />
      </div>

      {/* the units sheet */}
      <section className="relative -mt-[34px] min-h-[calc(100dvh-296px)] rounded-t-[28px] bg-card px-4 pt-[18px] pb-6" aria-label={sx.subject.units}>
        {!known || units.length === 0 ? (
          <p className="m-0 p-4 text-small font-bold text-mut">{t.home.soon}</p>
        ) : (
          <>
            {hero && (
              // v4 Subject: brand blue with a gold bar + gold stars (not the unit's tile colour). The title keeps 128 px
              // clear of the tutor art (≈ 141 px wide incl. its transparent edge) and may wrap to 2 lines, a long word set
              // smaller (B P1-1: the art used to cover "Bo'linish va EK…")
              <Link
                href={href(hero)}
                className="v4-press ui-ring relative block min-h-[118px] rounded-[24px] bg-brand p-4 text-white no-underline"
                style={{ boxShadow: "0 8px 0 var(--color-brand-pressed)", ["--press" as string]: "8px" }}
                aria-label={`${hero.sec}, ${sx.subject.unitStars(hero.stars)}, ${hero.pct}%`}
                data-testid="unit-hero"
              >
                <div className="relative z-10 pr-[128px]">
                  <div className={`line-clamp-2 ${longWord(hero.sec) > 10 ? "text-[21px]" : "text-[24px]"} leading-tight font-black`} lang="uz" data-testid="unit-hero-title">
                    {hero.sec}
                  </div>
                  <Stars n={hero.stars} className="mt-1 mb-3" />
                  <ProgressBar value={hero.pct} label={ui.learn.topicProgress(hero.sec, hero.pct)} tone="gold" track="scene" height={14} className="w-full max-w-[180px]" />
                </div>
                <img src={tutorArt(tutor, "cheer_half")} alt="" width={140} height={132} className="absolute right-0 bottom-0 h-[132px] w-auto" />
              </Link>
            )}
            <div className="mt-[22px] grid grid-cols-3 gap-3" data-testid="topic-grid">
              {rest.map((u) =>
                u.locked ? (
                  <button
                    key={u.sec}
                    type="button"
                    onClick={() => setSheet(u)}
                    aria-label={sx.subject.lockedUnit(u.sec)}
                    data-state="locked"
                    className="v4-press ui-ring relative flex h-[150px] flex-col items-center justify-center gap-2.5 rounded-[22px] border-0 bg-edge px-1"
                    style={{ boxShadow: "0 8px 0 var(--color-node-lock-edge)", ["--press" as string]: "8px" }}
                  >
                    <span className="opacity-55">
                      <UnitGlyph sec={u.sec} color="var(--color-node-lock-edge)" />
                    </span>
                    <span lang="uz" className={`line-clamp-2 w-full min-w-0 text-center ${nameSize(u.sec)} leading-tight font-black hyphens-auto text-ink-2`}>
                      {u.sec}
                    </span>
                    <span aria-hidden className="absolute top-2.5 right-2.5 grid h-[30px] w-[30px] place-items-center rounded-[10px] bg-card text-faint" data-testid="topic-lock">
                      <Icon name="lock" size={14} />
                    </span>
                  </button>
                ) : (
                  <Link
                    key={u.sec}
                    href={href(u)}
                    aria-label={`${u.sec}, ${sx.subject.unitStars(u.stars)}`}
                    className="v4-press ui-ring flex h-[150px] flex-col items-center justify-center gap-2 rounded-[22px] px-1 text-white no-underline"
                    style={{ background: u.tone.top, boxShadow: `0 8px 0 ${u.tone.side}`, ["--press" as string]: "8px" }}
                  >
                    <UnitGlyph sec={u.sec} color={u.tone.side} />
                    <span lang="uz" className={`line-clamp-2 w-full min-w-0 text-center ${nameSize(u.sec)} leading-tight font-black hyphens-auto`}>
                      {u.sec}
                    </span>
                    <Stars n={u.stars} />
                  </Link>
                ),
              )}
            </div>
          </>
        )}
      </section>

      <BottomSheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        // one closing affordance (v4 Locked): the handle (+ backdrop / Esc), no ✕
        closeButton={false}
        title={sheet && needsUnit ? sx.subject.learnFirst(needsUnit.sec) : ""}
        hero={
          sheet && needsUnit ? (
            <div className="flex items-start justify-center gap-3 pt-2" aria-hidden>
              <span className="flex w-24 flex-col items-center gap-2">
                <span className="relative">
                  <UnitGlyph sec={needsUnit.sec} color={needsUnit.tone.top} size={76} />
                  <span className="absolute -right-2 -bottom-2 grid h-8 w-8 place-items-center rounded-pill border-3 border-card bg-success text-white">
                    <Icon name="play" size={14} />
                  </span>
                </span>
                <b className="text-center text-[14px] leading-tight font-black">{needsUnit.sec}</b>
              </span>
              <span className="mt-8 flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-3 w-3 rounded-[3px] bg-world-dirt" />
                ))}
              </span>
              <span className="flex w-24 flex-col items-center gap-2">
                <span className="relative">
                  <UnitGlyph sec={sheet.sec} color="var(--color-node-lock-edge)" size={76} />
                  <span className="absolute -right-2 -bottom-2 grid h-8 w-8 place-items-center rounded-pill border-3 border-card bg-faint text-white">
                    <Icon name="lock" size={13} />
                  </span>
                </span>
                <b className="text-center text-[14px] leading-tight font-black">{sheet.sec}</b>
              </span>
            </div>
          ) : null
        }
        footer={
          sheet && needsUnit ? (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <GhostButton icon={<Icon name="target" size={18} />} href={`/practice/${sheet.first}`} className="whitespace-nowrap">
                {sx.subject.test}
              </GhostButton>
              {/* one line at any unit name: "▶ Boshlash"; the unit's name is the play tile right above it (and the label) */}
              <MainButton icon={<Icon name="play" size={18} />} href={href(needsUnit)} className="min-w-0 whitespace-nowrap" aria-label={sx.subject.startUnit(needsUnit.sec)} data-testid="locked-start">
                {sx.subject.start}
              </MainButton>
            </div>
          ) : null
        }
      />
    </div>
  );
}

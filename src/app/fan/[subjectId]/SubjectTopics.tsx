"use client";
// A subject's units (design v4 Subject + Locked), e.g. /fan/matematika. A voxel-world screen: the subject's island
// floats in the sky under a back button, the subject chip and the streak; a white sheet below holds the units as
// chunky block tiles — the current unit big (name, stars, progress, the tutor cheering), the others in a 3-column
// grid (glyph + name + stars). A unit = a curriculum section; it opens its path (/tower/<slug>?course=<subject>).
// Locked unit = every skill still locked on the learner's roadmap (maths). Tapping it opens the Locked sheet:
// the unit to finish first → the locked one, "Avval … o‘rgan", [Sinov] (test out: practice the locked unit) and
// the green [▶ <first unit>]. ?locked=1 opens the sheet on the first locked unit (screenshots).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { RoundButton } from "@/components/ui/RoundButton";
import { BottomSheet } from "@/components/ui/Sheet";
import { Icon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/Progress";
import { HudStat, TopicGlyph } from "@/components/ui/v4";
import { ISLAND, tutorArt, v4Tutor } from "@/components/screens/art";
import { unitKind, unitTone } from "@/components/screens/world";
import { useStreak } from "@/components/screens/useStreak";
import { getSubject, SUBJECT_BY_ID, subjectSkills } from "@/config/subjects";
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

export default function SubjectTopics({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const { user, mastery, roadmap, load } = useMe();
  const [sheet, setSheet] = useState<Unit | null>(null);
  const streak = useStreak();
  useEffect(() => {
    void load();
  }, [load]);

  const known = !!SUBJECT_BY_ID[subjectId];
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
      {/* the sky + the subject's island */}
      <div className="relative h-[330px] overflow-hidden">
        <span aria-hidden className="absolute top-[70px] left-[250px] h-9 w-36 rounded-sm bg-sky-soft" />
        <span aria-hidden className="absolute top-[120px] -left-5 h-7 w-28 rounded-sm bg-sky-soft" />
        <img src={ISLAND} alt={sx.path.island(subject.name)} width={266} height={318} className="v4s-float absolute top-[60px] left-1/2 w-[266px] -translate-x-1/2" />
        <header className="absolute inset-x-3.5 top-[calc(14px+env(safe-area-inset-top))] flex items-center gap-2.5">
          <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={t.nav.back} onClick={() => (history.length > 1 ? router.back() : router.push("/home"))} />
          <h1 className="m-0 flex h-11 items-center gap-1.5 rounded-pill bg-card/95 pr-3.5 pl-2 text-[16px] font-black">
            <span aria-hidden className="grid h-[30px] w-[30px] place-items-center rounded-pill bg-brand text-[14px] text-white">
              {subject.id === "matematika" ? "½" : subject.icon.slice(0, 2)}
            </span>
            {subject.name}
          </h1>
          <span className="flex-1" />
          <HudStat kind="streak" value={streak} className="h-11 rounded-pill bg-card/95 px-3.5" />
        </header>
      </div>

      {/* the units sheet */}
      <section className="relative -mt-[34px] min-h-[calc(100dvh-296px)] rounded-t-[28px] bg-card px-4 pt-[18px] pb-6" aria-label={sx.subject.units}>
        {!known || units.length === 0 ? (
          <p className="m-0 p-4 text-small font-bold text-mut">{t.home.soon}</p>
        ) : (
          <>
            {hero && (
              <Link
                href={href(hero)}
                className="v4-press ui-ring relative block h-[118px] rounded-[24px] p-4 text-white no-underline"
                style={{ background: hero.tone.top, boxShadow: `0 8px 0 ${hero.tone.side}`, ["--press" as string]: "8px" }}
                aria-label={`${hero.sec}, ${sx.subject.unitStars(hero.stars)}, ${hero.pct}%`}
                data-testid="unit-hero"
              >
                <div className="text-[24px] leading-tight font-black">{hero.sec}</div>
                <Stars n={hero.stars} className="mt-1 mb-3" />
                <ProgressBar value={hero.pct} label={ui.learn.topicProgress(hero.sec, hero.pct)} tone="gold" track="scene" height={14} className="w-[180px] max-w-[52%]" />
                <img src={tutorArt(tutor, "cheer_half")} alt="" width={150} height={150} className="absolute right-0 bottom-0 h-[150px] w-auto" />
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
                      <TopicGlyph kind={unitKind(u.sec)} color="var(--color-node-lock-edge)" size={56} />
                    </span>
                    <span className="line-clamp-2 w-full min-w-0 text-center text-[15px] leading-tight font-black [overflow-wrap:anywhere] text-ink-2">{u.sec}</span>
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
                    <TopicGlyph kind={unitKind(u.sec)} color={u.tone.side} size={56} />
                    <span className="line-clamp-2 w-full min-w-0 text-center text-[15px] leading-tight font-black [overflow-wrap:anywhere]">{u.sec}</span>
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
        title={sheet && needsUnit ? sx.subject.learnFirst(needsUnit.sec) : ""}
        hero={
          sheet && needsUnit ? (
            <div className="flex items-start justify-center gap-3 pt-2" aria-hidden>
              <span className="flex w-24 flex-col items-center gap-2">
                <span className="relative">
                  <TopicGlyph kind={unitKind(needsUnit.sec)} color={needsUnit.tone.top} size={76} />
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
                  <TopicGlyph kind={unitKind(sheet.sec)} color="var(--color-node-lock-edge)" size={76} />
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
              <MainButton icon={<Icon name="play" size={18} />} href={href(needsUnit)} className="h-auto min-w-0 py-2 leading-tight [&>span]:text-center [&>span]:whitespace-normal" aria-label={needsUnit.sec}>
                {needsUnit.sec}
              </MainButton>
            </div>
          ) : null
        }
      />
    </div>
  );
}

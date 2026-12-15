"use client";
// Darslar, Buddy v5 "Playful Bento": docs/design/buddy-v5/Buddy-04-Darslar.html (CSS: components/home/home5.css).
// Layout (owner, 15 Dec 2026): the topics are one joined grid (.v5-join); from 1024 px the progress card is the left pane.
// Owner decision (9 Dec): the topic grid replaces the island path.
//   1. title "Darslar" + the subject pill ("½ Matematika ▾") that switches the subject (a sheet with the open subjects).
//   2. the sand "Joriy bo‘lim" card: the current unit, its big %, the track with its knob and "3/12 dars", island art.
//   3. filter pills Hammasi · Boshlangan · Tugagan with counts.
//   4. the 2-column topic bento (a topic = a curriculum section): glyph chip, ↗, name, stars and "x/y" lessons or
//      "Yangi". Colours mint → cyan → sand → teal-soft → sand-soft → mint-soft (no equal neighbours). A locked unit is
//      a white card with a lock. Every card opens its topic page (/tower/<slug>?course=…): the unit's lessons, locks,
//      the unit test and review (src/components/tower/TopicScreen.tsx).
import "@/components/home/home5.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BentoCard, IconChip } from "@/components/ui/Bento";
import { FilterPill } from "@/components/ui/Chip";
import { BottomSheet } from "@/components/ui/Sheet";
import { Glyph, subjectGlyph, topicGlyph } from "@/components/home/glyphs";
import { currentUnit, filterCounts, filterUnits, isFinished, subjectUnits, topicTone, withTowerLocks, type Unit, type UnitFilter } from "@/components/home/units";
import { DEFAULT_SUBJECT, getSubject, SUBJECT_BY_ID, SUBJECTS, subjectSkills } from "@/config/subjects";
import { topoOrder } from "@/data/skills";
import { useMe } from "@/lib/client/me";
import { useBoardMotion } from "@/lib/client/useBoardMotion";
import { writeSubject } from "@/lib/client/subject";
import { lessons as S, uzText } from "@/i18n/uz-v5-home";

/** the "Joriy bo‘lim" card's island (the mockup's maths island); other subjects use their Dunyo island */
const SECTION_ART: Record<string, string> = {
  matematika: "/v5/islands/matematika.webp",
  fizika: "/v5/islands/fizika.webp",
  ingliz: "/v5/islands/ingliz-tili.webp",
};

function Stars({ n }: { n: number }) {
  return (
    <span className="h5-stars" aria-hidden>
      {[0, 1, 2].map((i) => (
        <Glyph key={i} name="star" size={14} className={i < n ? "on" : undefined} />
      ))}
    </span>
  );
}

export default function SubjectTopics({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const { mastery, roadmap, load, loaded, user } = useMe();
  const [filter, setFilter] = useState<UnitFilter>("all");
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);
  // the subject the learner is on: Dunyo's lesson and the Darslar tab follow it
  useEffect(() => writeSubject(subjectId), [subjectId]);
  // ?subjects=1 opens the subject sheet (screenshots / deep link)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("subjects") === "1") setPicker(true);
  }, []);

  const known = !!SUBJECT_BY_ID[subjectId];
  const subject = getSubject(subjectId);
  const skills = useMemo(() => (known ? topoOrder(subjectSkills(subject.id)) : []), [known, subject.id]);
  const rm = subject.id === DEFAULT_SUBJECT ? roadmap : null; // the roadmap is the maths path
  const started = useMemo(() => roadmap?.nodes.filter((n) => n.started).map((n) => n.id) ?? [], [roadmap]);
  const units = useMemo(
    () => (loaded && user ? withTowerLocks(subjectUnits(skills, mastery, rm), subject.id, mastery, user.grade ?? 6, started) : subjectUnits(skills, mastery, rm)),
    [skills, mastery, rm, subject.id, loaded, user, started],
  );
  const cur = currentUnit(units, rm, skills);
  const counts = filterCounts(units);
  const shown = filterUnits(units, filter);
  const href = (u: Unit) => `/tower/${u.slug}?course=${subject.id}`;
  const openSubjects = SUBJECTS.filter((s) => s.id !== "any" && s.status !== "soon" && s.href);

  const pct = cur ? Math.round((cur.done / Math.max(1, cur.total)) * 100) : 0;
  const ready = loaded && !!user;
  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, ready);

  return (
    <div className="h5 h5-lessons" data-testid="darslar" ref={root}>
      <header className="h5-title">
        <h1>{S.title}</h1>
        <button type="button" className="v5-pill ui-ring h5-subj-pill" aria-label={S.subjectPill(subject.name)} aria-haspopup="dialog" onClick={() => setPicker(true)} data-testid="subject-pill">
          <IconChip>{subjectGlyph(subject.id, subject.icon)}</IconChip>
          {subject.name}
          <Glyph name="caretDown" size={14} />
        </button>
      </header>

      {!known || units.length === 0 ? (
        <p className="h5-empty">{S.soon}</p>
      ) : (
        <div className="h5-board">
          {cur && (
            <section className="v5-bento h5-prog" data-tone="sand" aria-label={S.currentLabel(uzText(cur.sec))} data-testid="current-unit">
              <span className="h5-lab2"><span className="h5-in">{S.current}</span></span>
              <h2>{uzText(cur.sec)}</h2>
              <div className="h5-big" aria-hidden>
                {pct}
                <small>%</small>
              </div>
              <img className="h5-island" src={SECTION_ART[subject.id] ?? SECTION_ART.matematika} width={640} height={640} alt={S.island(subject.name)} draggable={false} />
              <div
                className="h5-track"
                role="progressbar"
                aria-label={S.progressLabel(uzText(cur.sec))}
                aria-valuemin={0}
                aria-valuemax={cur.total}
                aria-valuenow={cur.done}
                aria-valuetext={S.progressValue(cur.done, cur.total)}
              >
                <i style={{ width: `${pct}%` }} />
                <b style={{ left: `clamp(11px, ${pct}%, calc(100% - 11px))` }} />
                <em aria-hidden>{S.count(cur.done, cur.total)}</em>
              </div>
            </section>
          )}

          <div className="h5-main">
          <div className="h5-filters" role="group" aria-label={S.filters}>
            <FilterPill active={filter === "all"} onClick={() => setFilter("all")}>{`${S.all} · ${counts.all}`}</FilterPill>
            <FilterPill active={filter === "started"} onClick={() => setFilter("started")}>{`${S.started} · ${counts.started}`}</FilterPill>
            <FilterPill active={filter === "finished"} onClick={() => setFilter("finished")}>{`${S.finished} · ${counts.finished}`}</FilterPill>
          </div>

          <ul className="v5-join h5-topics" aria-label={S.topics} data-testid="topic-grid">
            {shown.map((u, i) => {
              const name = uzText(u.sec);
              const isNew = u.done === 0 && !u.touched;
              const label = u.locked ? S.topicLocked(name) : isNew ? S.topicNew(name, u.total) : S.topicLabel(name, u.done, u.total, u.stars);
              return (
                <li key={u.sec}>
                  <BentoCard
                    tone={topicTone(i)}
                    locked={u.locked}
                    href={href(u)}
                    icon={topicGlyph(u.sec)}
                    className="h5-topic"
                    aria-label={label}
                    data-testid={`topic-${u.slug}`}
                  >
                    <span className="v5-bento-title h5-nm" lang="uz">
                      {name}
                    </span>
                    <span className="h5-meta" data-state={u.locked ? "locked" : isFinished(u) ? "finished" : isNew ? "new" : "started"}>
                      <Stars n={u.stars} />
                      <span>{isNew ? S.new : S.topicCount(u.done, u.total)}</span>
                    </span>
                  </BentoCard>
                </li>
              );
            })}
          </ul>
          {ready && shown.length === 0 && <p className="h5-empty">{S.emptyFilter}</p>}
          </div>
        </div>
      )}

      <BottomSheet open={picker} onClose={() => setPicker(false)} title={S.chooseSubject} closeButton="wide">
        <div className="flex flex-col gap-2.5 pb-2">
          {openSubjects.map((s) => (
            <FilterPill key={s.id} active={s.id === subject.id} href={`/fan/${s.id}`} onClick={() => setPicker(false)} icon={<IconChip solid>{subjectGlyph(s.id, s.icon)}</IconChip>} className="h-14 justify-start">
              {s.name}
            </FilterPill>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

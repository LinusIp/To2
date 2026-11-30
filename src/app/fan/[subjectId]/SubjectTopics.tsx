"use client";
// A subject's topics (Buddy UI v2, docs/mockups/v2/3-fan-mavzular.png): back · search, a flat hero with the tutor,
// "Mavzular N / M ochiq" and a 2-column grid of flat topic cards (simple SVG art). A topic = a curriculum section;
// tapping it opens the topic tower (#7, /tower/<section-slug>?course=<subject>), whose stops start the lessons. Locked = every skill of the section is
// still locked on the learner's roadmap (maths); other subjects have no roadmap yet, so all their topics are open.
// Tokens + primitives only (docs/interfaces.md §1–2); the hero fill is the subject's own colour (data).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TutorPortrait from "@/components/characters/TutorPortrait";
import TopicArt, { TOPIC_BG, topicKind } from "@/components/v2/TopicArt";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/Progress";
import { BackIcon, LockIcon, SearchIcon } from "@/components/ui/icons";
import { getSubject, SUBJECT_BY_ID, subjectSkills } from "@/config/subjects";
import { getCharacter } from "@/config/characters";
import { topoOrder } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { aaFill } from "@/lib/format/color";
import { useMe } from "@/lib/client/me";
import { sectionSlug } from "@/lib/learning/tower";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";

// TODO(round-button): use <RoundButton> from src/components/ui once To2-tokens lands it (same look: .v2-exit)
const ROUND = "v2-exit ui-ring ui-hover border-0";

export default function SubjectTopics({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const { user, mastery, roadmap, load } = useMe();
  useEffect(() => {
    void load();
  }, [load]);
  const [q, setQ] = useState<string | null>(null);

  const known = !!SUBJECT_BY_ID[subjectId];
  const subject = getSubject(subjectId);
  const ch = getCharacter(user?.characterId);
  const skills = useMemo(() => (known ? topoOrder(subjectSkills(subject.id)) : []), [known, subject.id]);
  const status = useMemo(() => new Map((roadmap?.nodes ?? []).map((n) => [n.id, n.status])), [roadmap]);

  const topics = useMemo(() => {
    const sections = [...new Set(skills.map((s) => s.section))];
    return sections.map((sec) => {
      const list = skills.filter((s) => s.section === sec);
      const done = list.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length;
      const started = list.some((s) => (mastery[s.id] ?? 0) > 0);
      const pct = Math.round((done / list.length) * 100);
      const locked = subject.id === "matematika" && roadmap ? list.every((s) => status.get(s.id) === "locked") && !started : false;
      const firstOpen = list.find((s) => (mastery[s.id] ?? 0) < MASTERED) ?? list[0];
      return { sec, n: list.length, pct, started, locked, first: firstOpen.id, titles: list.map((s) => s.title_uz).join(" ") };
    });
  }, [skills, mastery, roadmap, status, subject.id]);

  const shown = q ? topics.filter((tp) => `${tp.sec} ${tp.titles}`.toLowerCase().includes(q.toLowerCase())) : topics;
  const allSkills = skills.length;
  const pctAll = allSkills ? Math.round((skills.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length / allSkills) * 100) : 0;
  const hero = aaFill(subject.to);

  return (
    <div className="px-gutter pt-4 pb-section md:px-2 md:pt-6">
      <div className="flex h-12 items-center justify-between gap-3">
        <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push("/home"))} aria-label={t.nav.back} title={t.nav.back} className={ROUND}>
          <BackIcon />
        </button>
        {q !== null ? (
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={ui.v2.search} aria-label={ui.v2.search} className="field h-12 min-w-0 flex-1" onBlur={() => !q && setQ(null)} />
        ) : (
          <button type="button" onClick={() => setQ("")} aria-label={ui.v2.search} title={ui.v2.search} className={ROUND}>
            <SearchIcon />
          </button>
        )}
      </div>

      {/* flat hero: subject colour, the tutor on the right */}
      <section className="relative mt-4 h-42 overflow-hidden rounded-lg px-5 pt-5 text-white" style={{ background: hero }}>
        <span aria-hidden className="absolute -top-10 -right-10 h-52 w-52 rounded-pill bg-white/10" />
        <div className="relative max-w-[60%]">
          <div className="text-caption font-black tracking-widest uppercase">{ui.v2.gradeWith(user?.grade ?? skills[0]?.grade ?? 6, ch.name)}</div>
          <h1 className="t-h1 m-0 mt-1 text-white">{subject.name}</h1>
          <div className="mt-3 flex gap-2">
            <span className="rounded-pill bg-white/20 px-3 py-1.5 text-label font-black">{ui.v2.topicsCount(topics.length)}</span>
            <span className="rounded-pill bg-white/20 px-3 py-1.5 text-label font-black">{pctAll}%</span>
          </div>
        </div>
        <TutorPortrait id={ch.id} pose="wave" frame="full" alt="" className="float-img absolute right-1 -bottom-1.5 h-40 w-30" style={{ objectFit: "contain", objectPosition: "50% 100%" }} />
      </section>

      <div className="mt-section mb-stack flex items-baseline justify-between">
        <h2 className="t-h3 m-0">{ui.v2.topics}</h2>
        <span className="text-small font-extrabold text-mut">{ui.v2.topicsOpen(topics.filter((tp) => !tp.locked).length, topics.length)}</span>
      </div>

      {!known || topics.length === 0 ? (
        <Card className="t-small m-0 p-5 text-mut">{t.home.soon}</Card>
      ) : (
        <div className="stagger grid grid-cols-2 gap-3.5" data-testid="topic-grid">
          {shown.map((tp) => {
            const kind = topicKind(tp.sec);
            const meta = tp.locked ? ui.v2.lessonsLocked(tp.n) : tp.started || tp.pct > 0 ? ui.v2.lessonsPct(tp.n, tp.pct) : ui.v2.lessonsNew(tp.n);
            const body = (
              <>
                <span className={`relative block aspect-[16/11] overflow-hidden rounded-main ${tp.locked ? "bg-soft" : ""}`} style={tp.locked ? undefined : { background: TOPIC_BG[kind] }}>
                  <TopicArt kind={kind} muted={tp.locked} className={`h-full w-full ${tp.locked ? "" : "float-img"}`} />
                  {tp.locked && (
                    <span className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-pill bg-card/85 text-mut" data-testid="topic-lock">
                      <LockIcon size={14} />
                    </span>
                  )}
                </span>
                <span className="mt-2 block font-head text-h3 leading-tight font-black text-ink">{tp.sec}</span>
                <span className="block text-label font-bold text-mut">{meta}</span>
                {!tp.locked && tp.pct > 0 && <ProgressBar value={tp.pct} max={100} height={6} label={ui.learn.topicProgress(tp.sec, tp.pct)} className="mt-1.5" />}
              </>
            );
            // every topic opens its tower (#7: /tower/<section-slug>?course=<subject>); its stops start the lessons
            const href = `/tower/${sectionSlug(tp.sec)}?course=${subject.id}`;
            return tp.locked ? (
              <div key={tp.sec} aria-label={`${tp.sec}, ${meta}`} role="group" aria-disabled data-state="locked">
                {body}
              </div>
            ) : (
              <Link key={tp.sec} href={href} className="ui-ring block rounded-main no-underline transition-transform active:translate-y-0.5" aria-label={`${tp.sec}, ${meta}`}>
                {body}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

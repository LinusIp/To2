"use client";
// A subject's topics (Buddy UI v2, docs/mockups/v2/3-fan-mavzular.png): back · search, a flat hero with the tutor,
// "Mavzular N / M ochiq" and a 2-column grid of flat topic cards (simple SVG art). A topic = a curriculum section;
// tapping it opens the subject's tower (#7, /town/<id>?mavzu=<section>) — or, for towns that are practice-only so far
// (Fizika, Ingliz tili), the section's first unfinished lesson, so their lessons (and pinned demos) stay reachable. Locked = every skill of the section is
// still locked on the learner's roadmap (maths); other subjects have no roadmap yet, so all their topics are open.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "@/components/ui/AppShell";
import TutorPortrait from "@/components/characters/TutorPortrait";
import TopicArt, { TOPIC_BG, topicKind } from "@/components/v2/TopicArt";
import { BackIcon, LockIcon, SearchIcon } from "@/components/ui/icons";
import { getSubject, SUBJECT_BY_ID, subjectSkills } from "@/config/subjects";
import { getCharacter } from "@/config/characters";
import { TOWN_BY_ID } from "@/config/towns";
import { topoOrder } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { aaFill } from "@/lib/format/color";
import { useMe } from "@/lib/client/me";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";

const TOWN_OF: Record<string, string> = { matematika: "math", fizika: "physics", ingliz: "english" };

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
  const town = TOWN_OF[subject.id];

  return (
    <AppShell>
      <div className="px-4 pt-4 pb-6 md:px-2 md:pt-6">
        <div className="flex h-12 items-center justify-between gap-3">
          <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push("/home"))} aria-label={t.nav.back} title={t.nav.back} className="icon-btn bg-white shadow-[var(--shadow-1)]">
            <BackIcon />
          </button>
          {q !== null ? (
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={ui.v2.search} aria-label={ui.v2.search} className="field h-12 min-w-0 flex-1" onBlur={() => !q && setQ(null)} />
          ) : (
            <button type="button" onClick={() => setQ("")} aria-label={ui.v2.search} title={ui.v2.search} className="icon-btn bg-white shadow-[var(--shadow-1)]">
              <SearchIcon />
            </button>
          )}
        </div>

        {/* flat hero: subject colour, the tutor on the right */}
        <section className="relative mt-4 h-[168px] overflow-hidden rounded-[28px] px-5 pt-5 text-white" style={{ background: hero }}>
          <span aria-hidden className="absolute -top-10 -right-10 h-[210px] w-[210px] rounded-full bg-white/10" />
          <div className="relative max-w-[60%]">
            <div className="text-[12px] font-extrabold tracking-[0.08em] uppercase">{ui.v2.gradeWith(user?.grade ?? skills[0]?.grade ?? 6, ch.name)}</div>
            <h1 className="m-0 mt-1 text-[32px] leading-tight font-extrabold">{subject.name}</h1>
            <div className="mt-3 flex gap-2">
              <span className="rounded-full bg-black/20 px-3 py-1.5 text-[13px] font-extrabold">{ui.v2.topicsCount(topics.length)}</span>
              <span className="rounded-full bg-black/20 px-3 py-1.5 text-[13px] font-extrabold">{pctAll}%</span>
            </div>
          </div>
          <TutorPortrait id={ch.id} pose="wave" frame="full" alt="" className="float-img absolute right-1 bottom-[-6px] h-[160px] w-[120px]" style={{ objectFit: "contain", objectPosition: "50% 100%" }} />
        </section>

        <div className="mt-6 mb-3 flex items-baseline justify-between">
          <h2 className="m-0 text-[22px] font-extrabold">{ui.v2.topics}</h2>
          <span className="text-[14px] font-extrabold text-mut">{ui.v2.topicsOpen(topics.filter((tp) => !tp.locked).length, topics.length)}</span>
        </div>

        {!known || topics.length === 0 ? (
          <p className="card m-0 p-5 text-[15px] font-bold text-mut">{t.home.soon}</p>
        ) : (
          <div className="stagger grid grid-cols-2 gap-3.5" data-testid="topic-grid">
            {shown.map((tp) => {
              const kind = topicKind(tp.sec);
              const meta = tp.locked ? ui.v2.lessonsLocked(tp.n) : tp.started || tp.pct > 0 ? ui.v2.lessonsPct(tp.n, tp.pct) : ui.v2.lessonsNew(tp.n);
              const body = (
                <>
                  <span className="relative block aspect-[16/11] overflow-hidden rounded-[22px]" style={{ background: tp.locked ? "#eceae6" : TOPIC_BG[kind] }}>
                    <TopicArt kind={kind} muted={tp.locked} className="float-img h-full w-full" />
                    {tp.locked && (
                      <span className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-white/85 text-mut">
                        <LockIcon size={14} />
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block font-head text-[17px] leading-tight font-extrabold text-ink">{tp.sec}</span>
                  <span className="block text-[13px] font-bold text-mut">{meta}</span>
                  {!tp.locked && tp.pct > 0 && (
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#efe5d6]" aria-hidden>
                      <span className="block h-full rounded-full bg-cta" style={{ width: `${tp.pct}%` }} />
                    </span>
                  )}
                </>
              );
              const href = town && !TOWN_BY_ID[town]?.practiceOnly ? `/town/${town}?mavzu=${encodeURIComponent(tp.sec)}` : `/lesson/${tp.first}`;
              return tp.locked ? (
                <div key={tp.sec} aria-label={`${tp.sec}, ${meta}`} role="group" className="opacity-95">
                  {body}
                </div>
              ) : (
                <Link key={tp.sec} href={href} className="press-in block rounded-[22px] no-underline" style={{ boxShadow: "none" }} aria-label={`${tp.sec}, ${meta}`}>
                  {body}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

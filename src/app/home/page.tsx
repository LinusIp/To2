"use client";
// Dunyo (home), Buddy v5 "Playful Bento": docs/design/buddy-v5/Buddy-03-Dunyo.html (CSS: components/home/home5.css).
// Layout (owner, 15 Dec 2026): the subjects are one joined grid (.v5-join); hero and subjects fill the screen: stacked on
// phones, side by side from 1024 px.
//   1. greeting row: the avatar (initial on cyan), "Salom, <name>!", "🔥 N kunlik seriya", the XP pill.
//   2. the teal hero "Bugungi dars · 6 daqiqa": the current lesson (2 lines), "<unit> · N-dars", the screen's ONE black
//      pill (Davom etish / Boshlash → the lesson) and the learner's tutor waving on the right. Today's plan done →
//      "Xatolarni takrorlash"; no path yet → the placement test.
//   3. "Dunyolar  N / M ochiq" and the 2 × 2 subject bento with island art; coming-soon subjects are white locked cards.
// Live data replaces the mockup's sample values in the same format; numbers via Intl uz-UZ (i18n/uz-v5-home.ts).
import "@/components/home/home5.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PrimaryButton } from "@/components/ui/Button";
import { BentoCard } from "@/components/ui/Bento";
import { Icon5 } from "@/components/ui/icons5";
import { subjectGlyph } from "@/components/home/glyphs";
import { currentUnit, SUBJECT_TONES, subjectUnits } from "@/components/home/units";
import { useStreak } from "@/components/screens/useStreak";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { SUBJECTS, subjectSkills } from "@/config/subjects";
import { topoOrder } from "@/data/skills";
import { MASTERED } from "@/lib/learning/mastery";
import { LESSON_MINUTES } from "@/lib/learning/tower";
import { useMe } from "@/lib/client/me";
import { getProgress } from "@/lib/progress/client";
import { home as S, num, uzText } from "@/i18n/uz-v5-home";
import { currentLessonId, readSubject, type StartSubject } from "@/lib/client/subject";
import HomeTour from "@/components/home/HomeTour";
import InstallCard from "@/components/home/InstallCard";
import { useBoardMotion } from "@/lib/client/useBoardMotion";

/** island cut-outs from the mockup (public/v5/home); a subject without its own uses the grey "coming soon" island */
const ISLAND_ART: Record<string, string> = {
  matematika: "/v5/islands/matematika.webp",
  fizika: "/v5/islands/fizika.webp",
  ingliz: "/v5/islands/ingliz-tili.webp",
  kimyo: "/v5/islands/kimyo.webp",
};
const islandOf = (id: string) => ISLAND_ART[id] ?? ISLAND_ART.kimyo;

/** the hero's waving tutor: the mockup's render for Ziyo, the same pose for Lola / Blokbek */
/** each tutor's own wave render (the mockup's hero render is Blokbek, so Ziyo learners saw Blokbek here: QA, 9 Dec) */
const heroTutor = (id: string | null | undefined) => tutorArt(v4Tutor(id), "wave_half");

export default function HomePage() {
  const router = useRouter();
  const { user, roadmap, mastery, load, loaded } = useMe();
  const streak = useStreak();
  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, loaded);
  const [planDone, setPlanDone] = useState(false);
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
    // "all done for today" from the server; offline keeps the lesson button
    void getProgress().then((s) => s && setPlanDone(s.today.planDone));
  }, [load, router]);

  // "today" is a lesson of the learner's subject: picked in the onboarding, or the one they last opened on Darslar
  const [subject, setSubject] = useState<StartSubject>("matematika");
  useEffect(() => setSubject(readSubject()), []);
  const subjectList = useMemo(() => topoOrder(subjectSkills(subject)), [subject]);
  const cur = useMemo(() => {
    const id = user && currentLessonId(subject, { roadmap, mastery, grade: user.grade });
    const s = id ? subjectList.find((x) => x.id === id) : undefined;
    return s && { id: s.id, section: s.section, title: s.title_uz, started: !!roadmap?.nodes.find((n) => n.id === s.id)?.started };
  }, [user, subject, roadmap, mastery, subjectList]);
  // the current lesson's number inside its unit ("Geometriya · 3-dars")
  const lessonNo = useMemo(() => {
    if (!cur) return 1;
    const list = subjectList.filter((s) => s.section === cur.section);
    return Math.max(1, list.findIndex((s) => s.id === cur.id) + 1);
  }, [cur, subjectList]);
  const curStarted = !!cur && ((mastery[cur.id] ?? 0) > 0 || cur.started);

  // the worlds: open subjects first, then the coming-soon ones; the bento stays full (an even number of cards)
  const worlds = SUBJECTS.filter((s) => s.id !== "any");
  const open = worlds.filter((s) => s.status !== "soon" && s.href);
  const soon = worlds.filter((s) => !(s.status !== "soon" && s.href));
  const shown = [...open, ...soon].slice(0, Math.max(4, open.length + (open.length % 2)));

  const metaOf = (id: string, beta: boolean) => {
    const skills = topoOrder(subjectSkills(id));
    const pct = skills.length ? Math.round((skills.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length / skills.length) * 100) : 0;
    const unit = currentUnit(subjectUnits(skills, mastery, id === "matematika" ? roadmap : null), id === "matematika" ? roadmap : null, skills);
    const topic = beta ? S.beta : uzText(unit?.sec ?? "");
    return { pct, topic };
  };

  const name = user?.nickname ?? "";
  const title = cur ? uzText(cur.title) : planDone ? S.doneTitle : S.noPath;

  return (
    <div className="h5 h5-home" data-testid="home" ref={root}>
      <h1 className="sr-only">{S.title}</h1>

      <header className="h5-hi">
        <span className="h5-ava" aria-hidden>
          {(name.trim()[0] ?? "").toLocaleUpperCase("uz")}
        </span>
        <span className="h5-who">
          <b>{S.hello(name)}</b>
          <span>
            <span className="h5-in">
              <span style={{ display: "inline-block", verticalAlign: "-1px" }}>
                <Icon5 name="flame" size={13} className="text-flame" />
              </span>{" "}
              {S.streak(streak)}
            </span>
          </span>
        </span>
        <span className="h5-acts">
          <span className="v5-pill h5-xp">
            <Icon5 name="bolt" size={18} />
            <span aria-hidden>{num(user?.xp ?? 0)}</span>
            <span className="sr-only">{S.xp(user?.xp ?? 0)}</span>
          </span>
        </span>
      </header>

      <div className="h5-board">
      {!(loaded || cur) ? (
        <div className="v5-bento h5-hero" data-tone="teal" aria-hidden />
      ) : (
        <section className="v5-bento h5-hero" data-tone="teal" aria-label={S.today} data-testid="home-today">
          <span className="h5-glow" aria-hidden />
          <span className="h5-lab">
            <Icon5 name="sparkle" size={13} />
            {S.todayMeta(LESSON_MINUTES)}
          </span>
          <h2 className={title.length > 24 ? "h5-long" : undefined}>{title}</h2>
          <p>{cur && !planDone ? S.lessonOf(uzText(cur.section), lessonNo) : planDone ? S.doneMeta : S.noPathMeta}</p>
          {planDone ? (
            <PrimaryButton href="/review" block={false} end="play">
              {S.review}
            </PrimaryButton>
          ) : cur ? (
            <PrimaryButton href={`/lesson/${encodeURIComponent(cur.id)}`} block={false} end="play">
              {curStarted ? S.continue : S.start}
            </PrimaryButton>
          ) : (
            <PrimaryButton href="/diagnostic" block={false} end="play">
              {S.diagnostic}
            </PrimaryButton>
          )}
          <img className="h5-wave" src={heroTutor(user?.characterId)} width={418} height={413} alt="" fetchPriority="high" draggable={false} />
        </section>
      )}

      <section className="h5-fan" aria-labelledby="h5-worlds">
        <div className="v5-sec">
          <h2 className="v5-sec-title" id="h5-worlds">
            {S.worlds}
          </h2>
          <span className="v5-sec-link">{S.worldsOpen(open.length, worlds.length)}</span>
        </div>
        <div className="v5-join v5-cols-2 h5-worlds">
          {shown.map((s, i) => {
            const isOpen = open.includes(s);
            const art = <img className="h5-isl" src={islandOf(s.id)} alt="" width={108} height={70} loading="lazy" draggable={false} />;
            if (!isOpen)
              return (
                <BentoCard key={s.id} locked icon={subjectGlyph(s.id, s.icon)} className="h5-subj" art={art} aria-label={S.soonLabel(s.name)} data-testid={`subject-${s.id}`}>
                  <span className="v5-bento-title h5-nm">{s.name}</span>
                  <span className="v5-bento-meta"><span className="h5-in">{S.soon}</span></span>
                </BentoCard>
              );
            const { pct, topic } = metaOf(s.id, s.status === "beta");
            return (
              <BentoCard key={s.id} tone={SUBJECT_TONES[i % SUBJECT_TONES.length]} href={`/fan/${s.id}`} icon={subjectGlyph(s.id, s.icon)} className="h5-subj" art={art} aria-label={S.subjectLabel(s.name, pct, topic)} data-testid={`subject-${s.id}`}>
                <span className="v5-bento-title h5-nm">{s.name}</span>
                <span className="v5-bento-meta"><span className="h5-in">{S.subjectMeta(pct, topic)}</span></span>
              </BentoCard>
            );
          })}
        </div>
      </section>
      </div>

      <InstallCard />

      {loaded && user && <HomeTour />}
    </div>
  );
}

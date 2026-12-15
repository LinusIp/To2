"use client";
// A topic's lessons (/tower/<section-slug>[?course=…]): what a Darslar topic card opens. Owner decision (9 Dec): the
// Layout (owner, 15 Dec 2026): the lesson rows are one joined list (.v5-join); progress + CTA beside it from 1024 px.
// topic grid replaces the island path, so this page is built from the same Buddy v5 pieces as Darslar (no mockup of
// its own; CSS: components/home/home5.css):
//   back · the subject name
//   the sand progress card: "Bo‘lim · N dars", the topic name, the big %, the track with "3/12 dars", island art
//   the ONE black pill: continue the current lesson (or, for a locked topic, start the topic to finish first; when
//   every lesson is done, the unit test)
//   a locked topic: a white card "Avval «…» bo‘limini tugat" + a white "Sinov" pill (test out)
//   "Darslar": one row per lesson, state in colour + icon + word — done (mint-soft, ✓), now (cyan, ▶,
//   aria-current="step"), open (sand-soft, number), locked (white, lock; tapping says what to finish first)
//   the unit test row and "Xatolarni takrorlash" (review)
// Lesson states come from buildTower (src/lib/learning/tower.ts). Voice bus (docs/INCLUSIVE.md): keyingi / oldingi
// move along the lessons, ochish opens, orqaga goes back.
import "@/components/home/home5.css";
import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PrimaryButton } from "@/components/ui/Button";
import { ArrowCircle, IconChip } from "@/components/ui/Bento";
import { RoundButton } from "@/components/ui/RoundButton";
import { Icon } from "@/components/ui/icons";
import { Icon5 } from "@/components/ui/icons5";
import { toast } from "@/components/ui/Toast";
import { topicGlyph } from "@/components/home/glyphs";
import { useMe } from "@/lib/client/me";
import { useBoardMotion } from "@/lib/client/useBoardMotion";
import { towerArtFor } from "@/config/towers";
import { SUBJECT_BY_ID } from "@/config/subjects";
import { findCourseSection } from "@/data/curricula";
import { lockText } from "@/lib/learning/access";
import { topicLock } from "@/components/home/units";
import { PRON_UNITS } from "@/config/courses/english/pronunciation/items";

/** English "Asoslar": the pronunciation units come first (owner, 11 Dec: say it aloud before the grammar) */
const PRON_SECTION = { subject: "ingliz", section: "Asoslar", title: "Talaffuz: avval ovoz chiqarib ayt", meta: "Gapirib mashq · mikrofon" } as const;
import { buildTower, LESSON_MINUTES, LESSON_XP, sectionSlug, type TowerStop } from "@/lib/learning/tower";
import { lessons as L, topic as S, uzText } from "@/i18n/uz-v5-home";

type RowState = "done" | "now" | "next" | "locked";
const stateOf = (s: TowerStop): RowState => (s.state === "mastered" ? "done" : s.state === "current" ? "now" : s.state === "next" ? "next" : "locked");
const TONE: Record<RowState, string> = { done: "mint-soft", now: "cyan", next: "sand-soft", locked: "white" };

const ISLAND: Record<string, string> = {
  matematika: "/v5/islands/matematika.webp",
  fizika: "/v5/islands/fizika.webp",
  ingliz: "/v5/islands/ingliz-tili.webp",
};

export default function TopicScreen({ slug, course }: { slug: string; course?: string | null }) {
  const router = useRouter();
  const { user, mastery, roadmap, load, loaded } = useMe();
  useEffect(() => {
    void load(true).then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);

  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, loaded && !!user);

  const found = findCourseSection(slug, course);
  const subjectId = found?.curriculum.id === "speaking" ? "ingliz" : (found?.curriculum.id ?? course ?? "matematika");
  const subjectName = SUBJECT_BY_ID[subjectId]?.name ?? found?.curriculum.title ?? "";
  const backHref = `/fan/${SUBJECT_BY_ID[subjectId] ? subjectId : "matematika"}`;
  const started = useMemo(() => roadmap?.nodes.filter((n) => n.started).map((n) => n.id) ?? [], [roadmap]);
  const tower = useMemo(
    () => (found && loaded && user ? buildTower(found.curriculum, found.section, mastery, user.grade ?? 6, towerArtFor(slug), { started }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [found?.curriculum.id, found?.section, mastery, user, loaded, slug, started],
  );
  const lessons = useMemo(() => tower?.stops.filter((s) => s.kind === "lesson") ?? [], [tower]);
  const castle = tower?.stops.find((s) => s.kind === "castle") ?? null;
  const testOpen = !!castle && castle.state !== "locked" && !!castle.href;
  const done = lessons.filter((s) => s.state === "mastered").length;
  const total = lessons.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const now = lessons.find((s) => s.state === "current") ?? null;
  // a locked topic: every lesson locked → the topic that holds the first lesson's blocker is the one to finish first
  const { needs } = found ? topicLock(lessons, found.curriculum.skills, found.section) : { needs: null };
  const nowStarted = !!now && ((mastery[now.id] ?? 0) > 0 || started.includes(now.id));

  const goBack = () => {
    const same = typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
    if (same && window.history.length > 1) router.back();
    else router.push(backHref);
  };

  // voice bus: next / prev move along the lessons (then the unit test), open opens, back goes back
  useEffect(() => {
    const h = (e: Event) => {
      const cmd = (e as CustomEvent<{ command?: string }>).detail?.command;
      const nodes = [...document.querySelectorAll<HTMLElement>('[data-testid^="stop-"] > :is(a, button), [data-testid="unit-test"] > :is(a, button)')];
      if (!nodes.length || !cmd) return;
      const i = nodes.indexOf(document.activeElement as HTMLElement);
      const cur = nodes.findIndex((n) => n.getAttribute("aria-current") === "step");
      const from = i >= 0 ? i : Math.max(0, cur);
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

  if (loaded && !found)
    return (
      <div className="h5">
        <header className="h5-back">
          <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={S.back} tone="line" href="/fan/matematika" />
        </header>
        <p className="h5-empty">{S.notFound}</p>
      </div>
    );

  const title = uzText(found?.section ?? "");
  /** "Avval 4-darsni tugating" + "4. <title>" when the blocker is a lesson of this topic, else its title + its topic */
  const lockOf = (stop: TowerStop): { text: string; sub?: string } => {
    if (!stop.lockedBy || !found) return { text: lockText(null) };
    const k = lessons.findIndex((l) => l.id === stop.lockedBy);
    if (k >= 0) return { text: lockText({ order: k + 1, title: uzText(lessons[k].title) }), sub: `${k + 1}. ${uzText(lessons[k].title)}` };
    const sk = found.curriculum.skills.find((s) => s.id === stop.lockedBy);
    return { text: lockText({ order: 0, title: uzText(sk?.title_uz ?? "") }), sub: sk ? uzText(sk.section) : undefined };
  };
  const lockToast = (r: { text: string; sub?: string }) => toast(r.text, "info", r.sub ? 3400 : 2600, { sub: r.sub, icon: <Icon5 name="lock" size={18} /> });

  const cta = needs ? (
    <PrimaryButton href={`/tower/${sectionSlug(needs)}?course=${subjectId}`} aria-label={S.lockedStart(uzText(needs))}>
      {S.start}
    </PrimaryButton>
  ) : now?.href ? (
    <PrimaryButton href={now.href} end="play">
      {nowStarted ? S.continue : S.start}
    </PrimaryButton>
  ) : testOpen ? (
    <PrimaryButton href={castle!.href!} end="play">
      {S.test}
    </PrimaryButton>
  ) : null;

  return (
    <div className="h5 h5-topicpage" data-testid="topic" ref={root}>
      <header className="h5-back">
        <RoundButton icon={<Icon name="back" size={24} strokeWidth={2.8} />} label={S.back} tone="line" onClick={goBack} />
        <span className="v5-sec-title">{subjectName}</span>
      </header>

      <div className="h5-board">
      <div className="h5-side">
      <section className="v5-bento h5-prog h5-auto" data-tone="sand" aria-labelledby="h5-topic-title">
        <span className="h5-lab2"><span className="h5-in">{S.lab(subjectName, total)}</span></span>
        <h1 id="h5-topic-title" lang="uz">
          {title}
        </h1>
        <div className="h5-big" aria-hidden>
          {pct}
          <small>%</small>
        </div>
        <img className="h5-island" src={ISLAND[subjectId] ?? ISLAND.matematika} width={640} height={640} alt="" draggable={false} />
        <div className="h5-track" role="progressbar" aria-label={L.progressLabel(title)} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-valuetext={L.progressValue(done, total)}>
          <i style={{ width: `${pct}%` }} />
          <b style={{ left: `clamp(11px, ${pct}%, calc(100% - 11px))` }} />
          <em aria-hidden>{L.count(done, total)}</em>
        </div>
      </section>

      {needs && (
        <section className="v5-bento h5-note" data-tone="white" data-testid="topic-locked">
          <h2>{S.lockedTitle(uzText(needs))}</h2>
          <p>{S.lockedMeta}</p>
          <Link href={`/practice/${encodeURIComponent(lessons[0].id)}`} className="v5-pill ui-ring no-underline">
            <Icon5 name="sparkle" size={16} />
            {S.tryOut}
          </Link>
        </section>
      )}

      {cta && <div className="h5-cta">{cta}</div>}
      </div>

      <div className="h5-main">

      {subjectId === PRON_SECTION.subject && found?.section === PRON_SECTION.section && (
        <section aria-labelledby="h5-pron" data-testid="topic-pronunciation">
          <div className="v5-sec">
            <h2 className="v5-sec-title" id="h5-pron">
              {PRON_SECTION.title}
            </h2>
          </div>
          <ol className="v5-join h5-list">
            {PRON_UNITS.map((u, i) => (
              <li key={u.id}>
                <Link href={`/lesson/${u.id}`} className="v5-bento h5-row ui-ring no-underline" data-tone={i === 0 ? "cyan" : "sand-soft"} data-testid={`pron-${u.id}`}>
                  <IconChip>{i + 1}</IconChip>
                  <span className="h5-rtx">
                    <span className="v5-bento-title h5-nm" lang="uz">
                      {u.title}
                    </span>
                    <span className="v5-bento-meta">{PRON_SECTION.meta}</span>
                  </span>
                  <ArrowCircle />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="h5-lessonlist" aria-labelledby="h5-lessons">
        <div className="v5-sec">
          <h2 className="v5-sec-title" id="h5-lessons">
            {S.lessonsTitle}
          </h2>
          <span className="v5-sec-link">{L.topicCount(done, total)}</span>
        </div>
        <ol className="v5-join h5-list">
          {lessons.map((s, i) => {
            const st = stateOf(s);
            const why = st === "locked" ? lockOf(s) : null;
            const name = uzText(s.title);
            const label = `${S.lessonLabel(i + 1, S.state[st], name)}${why ? `. ${why.text}` : ""}`;
            const meta = why ? why.text : `${S.stateWord[st]} · ${S.minutes(LESSON_MINUTES)}${st === "done" ? "" : ` · ${S.xp(LESSON_XP)}`}`;
            const chip = st === "done" ? <Icon5 name="check" size={18} /> : st === "now" ? <Icon5 name="play" size={16} /> : i + 1;
            const inner = (
              <>
                <IconChip>{chip}</IconChip>
                <span className="h5-rtx">
                  <span className="v5-bento-title h5-nm" lang="uz">
                    {name}
                  </span>
                  <span className="v5-bento-meta">{meta}</span>
                </span>
                {why ? (
                  <span className="h5-lock" aria-hidden>
                    <Icon5 name="lock" size={16} />
                  </span>
                ) : (
                  <ArrowCircle />
                )}
              </>
            );
            const cls = "v5-bento h5-row ui-ring no-underline";
            return (
              <li key={s.id} data-testid={`stop-${i + 1}`} data-state={st}>
                {why || !s.href ? (
                  <button type="button" className={cls} data-tone={TONE[st]} aria-label={label} onClick={() => lockToast(why ?? { text: lockText(null) })}>
                    {inner}
                  </button>
                ) : (
                  <Link href={s.href} className={cls} data-tone={TONE[st]} aria-label={label} aria-current={st === "now" ? "step" : undefined}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
          {castle && (
            <li data-testid="unit-test" data-state={testOpen ? "open" : "locked"}>
              {testOpen ? (
                <Link href={castle.href!} className="v5-bento h5-row ui-ring no-underline" data-tone="teal-soft" aria-label={S.testLabel(true)}>
                  <IconChip>{topicGlyph(found?.section ?? "")}</IconChip>
                  <span className="h5-rtx">
                    <span className="v5-bento-title h5-nm">{S.test}</span>
                    <span className="v5-bento-meta">{S.testOpenMeta}</span>
                  </span>
                  <ArrowCircle />
                </Link>
              ) : (
                <button type="button" className="v5-bento h5-row ui-ring" data-tone="white" aria-label={S.testLabel(false)} onClick={() => lockToast({ text: S.testMeta })}>
                  <IconChip solid>{topicGlyph(found?.section ?? "")}</IconChip>
                  <span className="h5-rtx">
                    <span className="v5-bento-title h5-nm">{S.test}</span>
                    <span className="v5-bento-meta">{S.testMeta}</span>
                  </span>
                  <span className="h5-lock" aria-hidden>
                    <Icon5 name="lock" size={16} />
                  </span>
                </button>
              )}
            </li>
          )}
          <li>
            <Link href="/review" className="v5-bento h5-row ui-ring no-underline" data-tone="white" data-testid="topic-review">
              <IconChip solid>
                <Icon5 name="check" size={18} />
              </IconChip>
              <span className="h5-rtx">
                <span className="v5-bento-title h5-nm">{S.review}</span>
                <span className="v5-bento-meta">{S.reviewMeta}</span>
              </span>
              <ArrowCircle />
            </Link>
          </li>
        </ol>
      </section>
      </div>
      </div>
    </div>
  );
}

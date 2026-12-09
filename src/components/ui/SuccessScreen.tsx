"use client";
// Success screen (v4 "Dars tugadi!", mockup Done): white ground, the cheering tutor floats, a gold title, one green
// main button at the bottom (+ an optional secondary). Confetti is off under reduced motion / calm mode.
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import TutorPortrait from "@/components/characters/TutorPortrait";

const COLS = ["var(--color-xp)", "var(--color-brand)", "var(--color-success)", "var(--color-streak)", "var(--color-purple)"];

type Action = { label: string; href?: string; onClick?: () => void };

export default function SuccessScreen({
  title,
  subtitle,
  characterId,
  art,
  primary,
  secondary,
  extra,
}: {
  title: string;
  subtitle: string;
  characterId: string;
  /** a fixed portrait instead of `characterId`'s render (speaking-buddy is not a picker tutor) */
  art?: string;
  primary: Action;
  secondary?: Action;
  /** an optional card above the buttons (the guest's "Profil yarat" ask) */
  extra?: ReactNode;
}) {
  const conf = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 3,
        rot: Math.random() * 90,
        c: COLS[i % COLS.length],
        round: i % 3 === 0,
      })),
    [],
  );
  const btn = (a: Action, cls: string) =>
    a.href ? (
      <Link href={a.href} className={cls}>
        {a.label}
      </Link>
    ) : (
      <button type="button" className={cls} onClick={a.onClick} autoFocus>
        {a.label}
      </button>
    );
  // v4 Done: tutor on top, the title + subtitle in the middle, the buttons in the footer
  return (
    <div role="status" className="anim-in fixed inset-0 z-50 overflow-hidden bg-ground">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {conf.map((c, i) => (
          <div key={i} className="conf" style={{ left: `${c.left}%`, top: -20, background: c.c, animationDelay: `${c.delay}s`, transform: `rotate(${c.rot}deg)`, borderRadius: c.round ? "50%" : 3 }} />
        ))}
      </div>
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art} alt="" width={320} height={300} className="float-img absolute top-[8vh] left-1/2 h-[min(300px,40vh)] w-[min(320px,85vw)] -translate-x-1/2 object-contain" style={{ objectPosition: "50% 100%" }} />
      ) : (
        <TutorPortrait id={characterId} pose="cheer" frame="half" alt="" className="float-img absolute top-[8vh] left-1/2 h-[min(300px,40vh)] w-[min(320px,85vw)] -translate-x-1/2" style={{ objectPosition: "50% 100%" }} />
      )}
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-[460px] flex-col px-gutter-lg pb-[max(28px,calc(16px+env(safe-area-inset-bottom)))] text-center text-ink">
        <div className="t-display text-xp-ink">{title}</div>
        <div className="mt-2 mb-section text-body leading-snug font-extrabold text-ink-2">{subtitle}</div>
        {extra}
        <div className="flex flex-col gap-stack">
          {btn(primary, "btn btn-primary w-full")}
          {secondary && btn(secondary, "btn btn-ghost w-full")}
        </div>
      </div>
    </div>
  );
}

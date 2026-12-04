// v4 top bars (v3ds.py topbar() / stat(), v3 Subject / Settings headers, v4 classroom header):
//   <HudStat>      one HUD number: streak (flame, streak ink), XP (bolt, XP ink), hearts (amber). A link with `href`.
//   <SubjectFlag>  the subject button at the top-left of Main: a coloured ½ glyph + the subject name, 3 px edge.
//   <TopHud>       the 64 px white bar: left slot (SubjectFlag or a title) · the stats. surface "scene" = no bar (chips
//                  over a painted scene), "navy" = dark (unused since the games were removed).
//   <ScreenHeader> back · title (+ subtitle) · right slot, with a 2 px bottom line (Settings, Subject, Profil).
//   <LessonHeader> ✕ · the lesson / practice progress bar · combo flame or a right slot. surface "ground" (Q, OnbTutor)
//                  or "scene" (over the classroom: white round ✕ / ⋯ and a white 75 % track).
import Link from "next/link";
import type { CSSProperties, MouseEventHandler, ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { Icon, type IconName } from "../icons";
import { ExitButton } from "../ExitButton";
import { RoundButton } from "../RoundButton";
import { ProgressBar } from "../Progress";

export type HudKind = "streak" | "xp" | "hearts";
const HUD_ICON: Record<HudKind, IconName> = { streak: "flame", xp: "bolt", hearts: "heart" };
const HUD_LABEL: Record<HudKind, (n: number) => string> = { streak: ui.v4.streak, xp: ui.v4.xp, hearts: ui.v4.hearts };

export function HudStat({ kind, value, label, href, className = "" }: { kind: HudKind; value: number; /** screen-reader text; default "Seriya: 5 kun" / "320 XP" / "3 ta jon" */ label?: string; href?: string; className?: string }) {
  const name = label ?? HUD_LABEL[kind](value);
  const inner = (
    <>
      <Icon name={HUD_ICON[kind]} size={24} strokeWidth={2.4} />
      <span aria-hidden={!href ? undefined : true}>{value}</span>
    </>
  );
  if (href)
    return (
      <Link href={href} aria-label={name} title={name} className={`v4-stat ui-ring no-underline ${className}`} data-kind={kind}>
        {inner}
      </Link>
    );
  return (
    <span className={`v4-stat ${className}`} data-kind={kind} title={name}>
      <Icon name={HUD_ICON[kind]} size={24} strokeWidth={2.4} />
      <span aria-hidden>{value}</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}

export function SubjectFlag({ label, glyph = "½", color = "var(--color-brand)", href, onClick }: { label: string; glyph?: ReactNode; /** the subject colour (a token var) */ color?: string; href?: string; onClick?: MouseEventHandler<HTMLElement> }) {
  const style = { ["--subj" as string]: color } as CSSProperties;
  const inner = (
    <>
      <span className="v4-flag-glyph" aria-hidden>
        {glyph}
      </span>
      {label}
    </>
  );
  if (href)
    return (
      <Link href={href} onClick={onClick} aria-label={ui.v4.subject(label)} className="v4-flag v4-press ui-ring no-underline" style={style}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} aria-label={ui.v4.subject(label)} className="v4-flag v4-press ui-ring" style={style}>
      {inner}
    </button>
  );
}

export function TopHud({ left, title, streak, xp, hearts, streakHref, xpHref, right, surface = "white", className = "" }: { left?: ReactNode; /** a screen title instead of `left` (O‘yinlar) — rendered as the h1 */ title?: ReactNode; streak?: number; xp?: number; hearts?: number; streakHref?: string; xpHref?: string; right?: ReactNode; surface?: "white" | "scene" | "navy"; className?: string }) {
  return (
    <header className={`v4-hud ${surface === "white" ? "" : surface} ${className}`}>
      <div className="flex min-w-0 items-center gap-2">{left ?? (title != null && <h1 className="m-0 truncate pl-1 text-[24px] leading-tight font-black">{title}</h1>)}</div>
      <div className="flex flex-none items-center gap-0.5">
        {streak != null && <HudStat kind="streak" value={streak} href={streakHref} />}
        {xp != null && <HudStat kind="xp" value={xp} href={xpHref} />}
        {hearts != null && <HudStat kind="hearts" value={hearts} />}
        {right}
      </div>
    </header>
  );
}

export function ScreenHeader({ title, subtitle, back, backLabel = ui.v4.back, right, className = "" }: { title: ReactNode; subtitle?: ReactNode; /** a href, or a handler; omit for no back button */ back?: string | (() => void); backLabel?: string; right?: ReactNode; className?: string }) {
  return (
    <header className={`v4-header ${className}`}>
      {back != null &&
        (typeof back === "string" ? (
          <RoundButton tone="plain" icon={<Icon name="back" size={26} strokeWidth={2.6} />} label={backLabel} href={back} />
        ) : (
          <RoundButton tone="plain" icon={<Icon name="back" size={26} strokeWidth={2.6} />} label={backLabel} onClick={back} />
        ))}
      <div className={`min-w-0 flex-1 ${back == null ? "pl-1.5" : ""}`}>
        <h1 className="m-0 truncate text-[20px] leading-tight font-black">{title}</h1>
        {subtitle && <div className="truncate text-caption font-extrabold text-mut">{subtitle}</div>}
      </div>
      {right && <div className="flex flex-none items-center">{right}</div>}
    </header>
  );
}

export function LessonHeader({ value, label, exitHref, onExit, exitLabel, surface = "ground", combo, right, className = "" }: { /** 0–100 */ value: number; /** the progress bar's accessible name ("Mashq", "Dars") */ label: string; exitHref?: string; onExit?: MouseEventHandler<HTMLElement>; exitLabel?: string; surface?: "ground" | "scene"; /** shows the flame + number from 2 in a row */ combo?: number; right?: ReactNode; className?: string }) {
  const scene = surface === "scene";
  return (
    <header className={`v4-lesson-head ${scene ? "scene" : ""} ${className}`}>
      <ExitButton href={exitHref} onClick={onExit} label={exitLabel} tone={scene ? "scene" : "plain"} />
      <ProgressBar value={value} label={label} track={scene ? "scene" : "line"} height={scene ? 14 : 16} className="min-w-0 flex-1" />
      {combo != null && combo >= 2 && (
        <span className="v4-combo pop-in" role="status">
          <Icon name="flame" size={22} />
          <span aria-hidden>{combo}</span>
          <span className="sr-only">{ui.v4.combo(combo)}</span>
        </span>
      )}
      {right}
    </header>
  );
}

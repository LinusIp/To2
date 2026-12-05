"use client";
// v4 full-screen frames shared by onboarding, the placement test and the system screens (v3ds.py onb() / state()):
//   <StepFrame>   back (or ✕) + a green progress bar on top, content, a sticky footer with the screen's ONE button.
//   <TutorSays>   the tutor's round face + a speech bubble (the onboarding question).
//   <StateScreen> a centred picture + title + text, the primary button and a text button at the bottom.
import type { ReactNode } from "react";
import { RoundButton } from "@/components/ui/RoundButton";
import { ExitButton } from "@/components/ui/ExitButton";
import { ProgressBar } from "@/components/ui/Progress";
import { Icon } from "@/components/ui/icons";
import { SpeechBubble } from "@/components/ui/v4";
import { ui } from "@/i18n/uz-ui";
import type { TripoTutor } from "./art";
import { Main } from "@/components/ui/Landmark";

/** the full-body wave pose (public/characters, 600×800) that the v4 Splash / Welcome / Update mockups draw */
export const waveFull = (id: TripoTutor) => `/characters/${id}_wave_full.webp`;

export function StepFrame({
  value,
  label,
  back,
  close,
  right,
  footer,
  children,
  testId,
}: {
  /** 0–100 */
  value: number;
  /** the progress bar's accessible name */
  label: string;
  /** a back handler (‹); omit for none */
  back?: () => void;
  /** a ✕ handler instead of back */
  close?: { label: string; onClick: () => void };
  right?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <Main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid={testId}>
      <header className="v4s-top">
        {close ? (
          <ExitButton label={close.label} onClick={close.onClick} tone="plain" />
        ) : back ? (
          <RoundButton tone="plain" icon={<Icon name="back" size={26} strokeWidth={2.6} />} label={ui.v4.back} onClick={back} />
        ) : (
          <span className="w-11 flex-none" />
        )}
        <ProgressBar value={value} label={label} className="min-w-0 flex-1" />
        {right}
      </header>
      {/* pt 28 (not .v4s-body's 20): the bubble starts at y 84 as in the mockup. Tablet: the content is centred between
          the bar and the footer, so no ~550 px blank gap sits above the button (ui-audit P2-11). */}
      <div className="v4s-body pt-7! md:flex md:flex-col md:justify-center">
        <div>{children}</div>
      </div>
      {footer && <footer className="v4s-foot">{footer}</footer>}
    </Main>
  );
}

export function TutorSays({ face, name, children, size = 72, heading = false }: { face: string; name: string; children: ReactNode; size?: number; /** the bubble is the screen's h1 (onboarding steps: the question is the title) */ heading?: boolean }) {
  return (
    <SpeechBubble avatar={<img src={face} alt={name} width={size} height={size} className="v4-avatar" style={{ width: size, height: size }} />}>
      {heading ? <h1 className="m-0 [font:inherit]">{children}</h1> : children}
    </SpeechBubble>
  );
}

export function StateScreen({
  art,
  title,
  text,
  primary,
  secondary,
  testId,
  className = "",
}: {
  art: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  primary?: ReactNode;
  secondary?: ReactNode;
  testId?: string;
  className?: string;
}) {
  return (
    <Main className={`v4s-screen mx-auto w-full max-w-[640px] ${className}`} data-testid={testId}>
      <div className="flex flex-1 flex-col items-center justify-center px-8 pt-[calc(24px+env(safe-area-inset-top))] pb-20 text-center">
        {art}
        <h1 className="m-0 mt-5 text-[24px] leading-tight font-black">{title}</h1>
        {text && <p className="m-0 mt-2.5 max-w-[320px] text-[15px] leading-normal font-bold text-mut">{text}</p>}
      </div>
      {(primary || secondary) && (
        <footer className="v4s-foot plain">
          {primary}
          {secondary}
        </footer>
      )}
    </Main>
  );
}

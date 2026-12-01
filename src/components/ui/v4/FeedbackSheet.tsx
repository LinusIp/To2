// v4 answer feedback (v3 practice() QRight / QWrong, v4 LessonRight / LessonHint): a coloured sheet pinned to the
// bottom of the screen (or of a lesson panel) that slides up.
//   kind "right" → success-soft, a white circle with a green check (pops in), the green "Davom etish".
//   kind "wrong" → wrong-soft (amber, never red), the tutor's face, "To‘g‘ri javob: 5/7" + why, the amber "Tushundim".
//   kind "hint"  → wrong-soft, a brain icon, "Yana bir urinib ko‘r", the amber "Qayta urinish".
// The title + detail are a polite live region, so they are read out when the sheet appears. `onReport` adds the flag
// (report this answer) at the top-right.
import type { ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { Icon } from "../icons";
import { MainButton } from "../Button";

export type FeedbackKind = "right" | "wrong" | "hint";

export function FeedbackSheet({
  kind,
  title,
  detail,
  avatar,
  action,
  onReport,
  reportLabel = ui.v4.report,
  className = "",
}: {
  kind: FeedbackKind;
  title: ReactNode;
  detail?: ReactNode;
  /** the tutor's face for "wrong" (an <img>); right shows a check, hint a brain */
  avatar?: ReactNode;
  action: { label: string; onClick?: () => void; href?: string };
  onReport?: () => void;
  reportLabel?: string;
  className?: string;
}) {
  const badge =
    kind === "right" ? (
      <span className="v4-feedback-badge pop-in">
        <Icon name="check" size={28} strokeWidth={3.4} />
      </span>
    ) : kind === "hint" || !avatar ? (
      <span className="v4-feedback-badge">
        <Icon name="brain" size={24} />
      </span>
    ) : (
      <span className="v4-feedback-badge">{avatar}</span>
    );
  return (
    <footer className={`v4-feedback sheet-up ${className}`} data-kind={kind}>
      <div className={`mb-3.5 flex gap-3 ${kind === "right" ? "items-center" : "items-start"}`}>
        {badge}
        <div className="min-w-0 flex-1" role="status" aria-live="polite">
          <div className={`font-black ${kind === "right" ? "text-[22px]" : "text-[20px]"} leading-tight`}>{title}</div>
          {detail && <div className="mt-0.5 text-small leading-snug font-extrabold">{detail}</div>}
        </div>
        {onReport && (
          <button type="button" className="v4-feedback-report ui-ring" aria-label={reportLabel} title={reportLabel} onClick={onReport}>
            <Icon name="flag" size={24} />
          </button>
        )}
      </div>
      <MainButton tone={kind === "right" ? "green" : "amber"} onClick={action.onClick} href={action.href}>
        {action.label}
      </MainButton>
    </footer>
  );
}

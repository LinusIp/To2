"use client";
// "Xabar berish": a small, low-key button under a tutor answer. Tapping it opens an INLINE picker (no modal:
// no modals during a lesson) with 4 reasons + an optional short comment, then thanks the learner.
// POST /api/report stores the flagged text with NO personal data (src/lib/report/schema.ts).
import { useId, useState } from "react";
import { t } from "@/i18n/uz";
import { COMMENT_MAX, REPORT_REASONS, type ReportKind, type ReportReason } from "@/lib/report/schema";

export interface ReportTarget {
  kind: ReportKind;
  skillId: string;
  answer: string;
  segmentId?: string;
  source?: string;
  tutor?: string;
  question?: string;
}

const FlagIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 21V4" />
    <path d="M5 4h11l-2 4 2 4H5" />
  </svg>
);

const THANKS_MS = 4000;

type Phase = "closed" | "open" | "sending" | "sent" | "failed";

/**
 * `target` is what gets reported. `onOpenChange` lets a host keep the target fixed while the picker is open
 * (the lesson keeps playing; the reported line must not change under the learner's finger).
 */
export default function ReportButton({ target, onOpenChange, className = "" }: { target: ReportTarget; onOpenChange?: (open: boolean) => void; className?: string }) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [comment, setComment] = useState("");
  const [nudge, setNudge] = useState(false);
  const uid = useId();

  const open = (v: boolean) => {
    setPhase(v ? "open" : "closed");
    if (!v) {
      setReason(null);
      setComment("");
      setNudge(false);
    }
    onOpenChange?.(v);
  };

  const send = async () => {
    if (!reason) return setNudge(true);
    setPhase("sending");
    try {
      const r = await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: target.kind,
          skillId: target.skillId,
          answer: target.answer.slice(0, 2000),
          reason,
          ...(target.segmentId ? { segmentId: target.segmentId.slice(0, 64) } : {}),
          ...(target.source ? { source: target.source } : {}),
          ...(target.tutor ? { tutor: target.tutor } : {}),
          ...(target.question ? { question: target.question.slice(0, 500) } : {}),
          ...(comment.trim() ? { comment: comment.trim().slice(0, COMMENT_MAX) } : {}),
        }),
      });
      setPhase(r.ok ? "sent" : "failed");
      // keep the thanks on screen a moment before the host lets the button follow the lesson again
      if (r.ok) setTimeout(() => onOpenChange?.(false), THANKS_MS);
    } catch {
      setPhase("failed");
    }
  };

  if (phase === "sent")
    return (
      <p role="status" data-report="thanks" className={`m-0 rounded-[16px] bg-[#e4efe1] px-3.5 py-2.5 text-[14px] font-extrabold text-ink ${className}`}>
        {t.report.thanks}
      </p>
    );

  if (phase === "closed")
    return (
      <div className={`flex ${className}`}>
        <button
          type="button"
          data-report="open"
          aria-label={t.report.buttonAria}
          title={t.report.buttonAria}
          aria-expanded={false}
          onClick={() => open(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold text-mut hover:bg-[#f3eadb] focus-visible:bg-[#f3eadb]"
        >
          <FlagIcon />
          {t.report.button}
        </button>
      </div>
    );

  const busy = phase === "sending";
  return (
    <section aria-labelledby={`${uid}-t`} data-report="picker" className={`rounded-[20px] border-2 border-line bg-white px-4 py-3.5 ${className}`}>
      <h2 id={`${uid}-t`} className="m-0 text-[15px] font-black text-ink">
        {t.report.title}
      </h2>
      <p className="m-0 mt-1 line-clamp-2 text-[13px] font-bold text-mut">
        {t.report.quoted} «{target.answer}»
      </p>
      <div role="radiogroup" aria-labelledby={`${uid}-t`} className="mt-3 grid grid-cols-2 gap-2">
        {REPORT_REASONS.map((r) => {
          const on = reason === r;
          return (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setReason(r);
                setNudge(false);
              }}
              className={`min-h-[44px] rounded-[14px] border-2 px-2.5 py-2 text-[14px] leading-tight font-extrabold ${on ? "border-ink bg-[#fff3d1] text-ink" : "border-line bg-white text-ink"}`}
            >
              {t.report.reasons[r]}
            </button>
          );
        })}
      </div>
      <label htmlFor={`${uid}-c`} className="mt-3 block text-[13px] font-extrabold text-ink">
        {t.report.comment}
      </label>
      <input
        id={`${uid}-c`}
        value={comment}
        maxLength={COMMENT_MAX}
        onChange={(e) => setComment(e.target.value)}
        aria-describedby={`${uid}-h`}
        className="mt-1 min-h-[44px] w-full rounded-[14px] border-2 border-line bg-white px-3 text-[15px] font-bold text-ink outline-none focus:border-ink"
      />
      <p id={`${uid}-h`} className="m-0 mt-1 text-[12px] font-bold text-mut">
        {t.report.commentHint}
      </p>
      {(nudge || phase === "failed") && (
        <p role="status" className="m-0 mt-2 text-[13px] font-extrabold text-[#8a4b00]">
          {nudge ? t.report.pickReason : t.report.failed}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-secondary min-h-[44px] flex-1 px-3 text-[15px]" onClick={() => void send()} disabled={busy} aria-busy={busy}>
          {busy ? t.report.sending : t.report.send}
        </button>
        <button type="button" className="btn btn-ghost min-h-[44px] px-3 text-[15px]" onClick={() => open(false)} disabled={busy}>
          {t.report.cancel}
        </button>
      </div>
    </section>
  );
}

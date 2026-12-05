"use client";
// v4 Report — "Nima noto‘g‘ri?": a bottom sheet over the lesson / practice / ask-tutor screen. A flag title (the
// mockup's 40 px wrong-soft tile; no ✕ on phones), four
// reason tiles (Noto‘g‘ri · Tushunarsiz · Bolalarga emas · Boshqa), an optional comment (the mockup's dashed
// "Ovozli izoh" — written, not recorded: STT would spend credits and store a child's voice), and the blue "Yuborish".
// Posts to /api/report exactly like ReportButton (no personal data; the server scrubs phones / e-mails).
import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/ui/Sheet";
import { MainButton } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import { COMMENT_MAX, type ReportReason } from "@/lib/report/schema";
import type { ReportTarget } from "@/components/report/ReportButton";
import { sx } from "@/i18n/uz-screens";
import { t } from "@/i18n/uz";

const REASONS: { id: ReportReason; label: string; icon: IconName }[] = [
  { id: "math", label: sx.report.reasons.wrong, icon: "x" },
  { id: "unclear", label: sx.report.reasons.unclear, icon: "brain" },
  { id: "inappropriate", label: sx.report.reasons.notForKids, icon: "shield" },
  { id: "offtopic", label: sx.report.reasons.other, icon: "more" },
];

export default function ReportSheet({ open, onClose, target }: { open: boolean; onClose: () => void; target: ReportTarget | null }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [comment, setComment] = useState("");
  const [writing, setWriting] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) {
      setReason(null);
      setComment("");
      setWriting(false);
    }
  }, [open]);

  const send = async () => {
    if (!reason || !target) return;
    setBusy(true);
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
      if (r.ok) {
        toast(sx.report.sent, "success");
        onClose();
      } else toast(t.report.failed);
    } catch {
      toast(t.report.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      // one closing affordance on phones (handle + backdrop + Esc); the ✕ only on the centred tablet dialog (v4 Report)
      closeButton="wide"
      title={
        <span className="flex items-center gap-2.5">
          <span className="grid size-10 flex-none place-items-center rounded-[12px] bg-wrong-soft text-wrong" aria-hidden>
            <Icon name="flag" size={22} strokeWidth={2.5} />
          </span>
          {sx.report.title}
        </span>
      }
      footer={
        <MainButton tone="blue" onClick={() => void send()} disabled={!reason || busy} data-testid="report-send">
          {sx.report.send}
        </MainButton>
      }
    >
      <div role="radiogroup" aria-label={sx.report.title} className="grid grid-cols-2 gap-3" data-testid="report-sheet">
        {REASONS.map((r) => (
          <OptionRow key={r.id} layout="tile" selected={reason === r.id} onClick={() => setReason(r.id)} icon={r.icon} label={<b className="text-[15px] font-black">{r.label}</b>} />
        ))}
      </div>
      {writing ? (
        <label className="mt-3 block">
          <span className="sr-only">{t.report.comment}</span>
          <input autoFocus className="v4s-input text-[16px]" maxLength={COMMENT_MAX} value={comment} placeholder={t.report.comment} onChange={(e) => setComment(e.target.value)} />
          <span className="mt-1.5 block text-[12px] font-extrabold text-mut">{t.report.privacy}</span>
        </label>
      ) : (
        <button type="button" onClick={() => setWriting(true)} className="ui-ring mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-tile border-2 border-dashed border-edge bg-card text-[15px] font-black text-ink-2">
          <Icon name="mic" size={18} />
          {sx.report.voice}
        </button>
      )}
    </BottomSheet>
  );
}

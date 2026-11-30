"use client";
// The lesson's "Xabar berish" mount (ONE line in LessonPlayer.tsx, under the speech bubble). Reads the lesson
// store: the line on screen (a lesson step, or an answer to the learner's question on the note track) and
// what it answered. While the picker is open the reported line is pinned, so the lesson can keep playing.
import { useState } from "react";
import { useLesson } from "@/lib/lesson/engine";
import ReportButton, { type ReportTarget } from "./ReportButton";

const BUSY = new Set(["idle", "listening", "paused", "thinking"]);

export function useLessonReportTarget(): ReportTarget | null {
  // one primitive/stable value per selector: the store also changes every animation frame (board progress)
  const track = useLesson((s) => s.track);
  const seg = useLesson((s) => (s.track === "note" ? s.note[s.noteIndex] : s.main[s.mainIndex]));
  const caption = useLesson((s) => s.caption);
  const status = useLesson((s) => s.player.status);
  const hinting = useLesson((s) => s.feedback?.kind === "wrong");
  const skillId = useLesson((s) => s.skillId);
  const tutor = useLesson((s) => s.characterId);
  const source = useLesson((s) => s.answerSource);
  const asked = useLesson((s) => (s.track === "note" ? [...s.transcript].reverse().find((it) => it.who === "me")?.text : undefined));
  // an answer to the learner's question is reported whole (its lines so far, without the "Davom etamizmi?" check)
  const noteText = useLesson((s) => (s.track === "note" ? s.note.slice(0, s.noteIndex + 1).filter((g) => g.type !== "check").map((g) => g.say).join(" ") : ""));
  if (!seg || !caption || BUSY.has(status)) return null;
  // the line itself, or the tutor's hint after a wrong answer (shown in place of it)
  if (caption !== seg.say && !hinting) return null;
  const note = track === "note";
  return {
    kind: note ? "note" : "lesson",
    skillId,
    segmentId: seg.id,
    answer: (note && noteText) || caption,
    tutor,
    ...(note && source ? { source } : {}),
    ...(note && asked ? { question: asked } : {}),
  };
}

export default function LessonReport() {
  const live = useLessonReportTarget();
  const [pinned, setPinned] = useState<ReportTarget | null>(null);
  const target = pinned ?? live;
  if (!target) return null;
  return (
    <ReportButton
      // a new line → a fresh button (and a fresh "thanks" state)
      key={`${target.kind}:${target.segmentId}:${target.answer}`}
      target={target}
      onOpenChange={(open) => setPinned(open ? target : null)}
      className="-mt-2 justify-end"
    />
  );
}

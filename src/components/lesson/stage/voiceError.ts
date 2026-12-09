// What the one voice error screen says for a runner error (STT or LLM, question or answer). Pure (voiceAsk.test.ts).
import type { RunnerError } from "@/lib/lesson/runner";
import { lessonUz as L } from "@/i18n/uz-lesson";

export interface ErrorView {
  title: string;
  text: string;
  /** «Qayta so‘rash» / «Qayta gapirish» */
  retry: string;
  /** «Yozib so‘rash» / «Yozib javob berish» */
  type: string;
  /** «Darsga qaytish»: dismiss, the lesson goes on where it paused */
  back: string;
}

export function errorView(e: RunnerError, tutor: string): ErrorView {
  const E = L.voiceErr;
  const [title, text] =
    e.reason === "empty-transcript"
      ? [E.heardTitle(tutor), E.heardText]
      : e.reason === "stt-failed"
        ? [E.sttTitle, E.sttText]
        : e.reason === "stt-timeout"
          ? [E.slowTitle, E.slowText]
          : e.reason === "stt-busy"
            ? [E.busyTitle, E.busyText]
            : e.reason === "offline"
              ? [E.offlineTitle, E.offlineText]
              : e.reason === "llm-timeout"
                ? [E.lateTitle(tutor), E.lateText]
                : [E.failTitle(tutor), E.failText];
  const answer = e.context === "answer";
  return { title, text, retry: answer ? E.retrySpeak : E.retryAsk, type: answer ? E.typeAnswer : E.typeAsk, back: E.back };
}

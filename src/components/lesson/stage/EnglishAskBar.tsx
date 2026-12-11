"use client";
// English-only controls over the talk bar (phase 2):
//   a pronunciation ask  → «Tinglash» (the item in the English voice, /api/english/say) · what the tutor heard,
//                          word by word (green = right, orange = close, grey = missing) · «O‘tkazib yuborish»
//   a conversation turn  → «Darsga qaytish» (leave the talk; the tutor says the outro and the lesson goes on)
// Text and colour together, never colour alone (CLAUDE.md §10 rule 5).
import { useRef, useState } from "react";
import { GhostButton } from "@/components/ui/Button";
import type { PronCheck } from "@/config/courses/english/pronunciation/check";

export const EN_ASK_UI = {
  listen: "Tinglash",
  listening: "Eshityapsan…",
  skip: "O‘tkazib yuborish",
  backToLesson: "Darsga qaytish",
  heard: "Eshitganim:",
  mark: { heard: "to‘g‘ri", near: "yaqin", missing: "eshitilmadi" },
  verdict: { right: "To‘g‘ri!", close: "Juda yaqin", miss: "Boshqacha eshitildi", silent: "Eshitmadim" },
} as const;

const TONE: Record<"heard" | "near" | "missing", string> = { heard: "text-[#178a5a]", near: "text-[#c76a00]", missing: "text-mut line-through" };
const VERDICT_TONE: Record<PronCheck["verdict"], string> = { right: "text-[#178a5a]", close: "text-[#c76a00]", miss: "text-mut", silent: "text-mut" };

export default function EnglishAskBar({ mode, phrase, heard, onSkip }: { mode: "pronounce" | "talk"; phrase?: string; heard?: PronCheck | null; onSkip: () => void }) {
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const listen = () => {
    if (!phrase) return;
    audio.current?.pause();
    const a = new Audio(`/api/english/say?text=${encodeURIComponent(phrase)}`);
    audio.current = a;
    setPlaying(true);
    a.onended = a.onerror = () => setPlaying(false);
    a.play().catch(() => setPlaying(false));
  };
  return (
    <div className="mb-2 flex flex-col gap-2" data-testid={`en-ask-${mode}`}>
      {mode === "pronounce" && heard ? (
        <p className="text-[15px] font-bold" role="status" data-testid="en-heard" data-verdict={heard.verdict}>
          <span className="mr-1 text-mut">{EN_ASK_UI.heard}</span>
          {heard.words?.length ? (
            heard.words.map((w, i) => (
              <span key={i} className={`mr-1 ${TONE[w.mark]}`} aria-label={`${w.word}: ${EN_ASK_UI.mark[w.mark]}`}>
                {w.word}
              </span>
            ))
          ) : (
            <span className={VERDICT_TONE[heard.verdict]}>{EN_ASK_UI.verdict[heard.verdict]}</span>
          )}
        </p>
      ) : null}
      <div className="flex gap-2">
        {mode === "pronounce" && phrase ? (
          <GhostButton block onClick={listen} aria-pressed={playing} data-testid="en-listen">
            {playing ? EN_ASK_UI.listening : EN_ASK_UI.listen}
          </GhostButton>
        ) : null}
        <GhostButton block tone="text" onClick={onSkip} data-testid="en-skip">
          {mode === "talk" ? EN_ASK_UI.backToLesson : EN_ASK_UI.skip}
        </GhostButton>
      </div>
    </div>
  );
}

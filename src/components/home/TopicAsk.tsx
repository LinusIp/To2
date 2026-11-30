"use client";
// "Istalgan mavzu" (beta): type or say any school topic → a short LLM board lesson with the same
// tutor and chalkboard (/lesson/t:<topic>). Guardrails: cleanTopic() here + on the server, and the
// prompt refuses non-school topics.
// v2 (user decision 30 Nov): kept on Home, but small and quiet under "Bugungi dars": a white card with a 2 px line, a
// pill input, a mic and an ink go-button — never green (the screen has ONE green button) and no error red.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ui } from "@/i18n/uz-ui";
import { cleanTopic, topicSkillId } from "@/data/skills";
import { micSupported, startRecording, stopRecording } from "@/lib/audio/recorder";
import { ArrowIcon, MicIcon } from "@/components/ui/icons";
import { Card } from "@/components/ui/Card";

const S = ui.home;
const ROUND = "ui-ring grid h-tap w-tap flex-none place-items-center rounded-pill border-0 transition-transform active:scale-95 disabled:opacity-55";

export default function TopicAsk() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [rec, setRec] = useState<"idle" | "rec" | "stt">("idle");
  const [err, setErr] = useState("");
  const [canMic, setCanMic] = useState(false);
  useEffect(() => setCanMic(micSupported()), []);

  const go = (value = text) => {
    const id = topicSkillId(value);
    if (!id) {
      setErr(S.askInvalid);
      return;
    }
    router.push(`/lesson/${encodeURIComponent(id)}`);
  };

  const mic = async () => {
    setErr("");
    if (rec === "rec") {
      setRec("stt");
      const r = await stopRecording().catch(() => null);
      if (!r) return setRec("idle");
      try {
        const fd = new FormData();
        fd.append("audio", r.blob, "topic.webm");
        const j = (await (await fetch("/api/stt", { method: "POST", body: fd })).json()) as { text?: string };
        const said = (j.text ?? "").trim();
        if (!said) throw new Error("empty");
        setText(said);
        if (cleanTopic(said)) go(said);
        else setErr(S.askInvalid);
      } catch {
        setErr(S.askSttFailed);
      }
      setRec("idle");
      return;
    }
    try {
      await startRecording();
      setRec("rec");
    } catch {
      setErr(S.askMicDenied);
    }
  };

  return (
    <Card tone="line" className="rounded-md p-3.5">
      <form
        id="istalgan-mavzu"
        aria-describedby="topic-hint"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <div className="flex items-center gap-2">
          <label htmlFor="topic-input" className="t-small font-black text-ink">
            {S.askQuestion}
          </label>
          <span className="rounded-pill bg-tan-soft px-2 py-0.5 text-caption font-black text-ink">{S.askBeta}</span>
        </div>
        <p id="topic-hint" className="m-0 mt-0.5 text-caption font-bold text-mut">
          {S.askHint}
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <input
            id="topic-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setErr("");
            }}
            maxLength={80}
            placeholder={S.askPlaceholder}
            className="ui-ring h-tap min-w-0 flex-1 rounded-pill border-2 border-line bg-paper px-4 text-small font-bold text-ink outline-none focus:border-ink"
          />
          {canMic && (
            <button
              type="button"
              onClick={() => void mic()}
              aria-label={rec === "rec" ? S.askMicStop : S.askMicStart}
              aria-pressed={rec === "rec"}
              title={rec === "rec" ? S.askMicStop : S.askMicStart}
              disabled={rec === "stt"}
              className={`${ROUND} ${rec === "rec" ? "bg-gold text-ink" : "bg-soft text-ink"}`}
            >
              <MicIcon size={20} />
            </button>
          )}
          <button type="submit" aria-label={S.askGo} title={S.askGo} className={`${ROUND} bg-ink text-white`}>
            <ArrowIcon size={18} />
          </button>
        </div>
        {rec !== "idle" && (
          <div className="mt-1.5 text-caption font-extrabold text-mut" aria-live="polite">
            {rec === "rec" ? S.askListening : ui.loading}
          </div>
        )}
        {err && (
          <div role="alert" className="mt-1.5 rounded-sm bg-hint-soft px-3 py-1.5 text-caption font-extrabold text-hint-soft-ink">
            {err}
          </div>
        )}
      </form>
    </Card>
  );
}

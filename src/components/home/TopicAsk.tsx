"use client";
// "Istalgan mavzu" (beta): type or say any school topic → a short LLM board lesson with the same
// tutor and chalkboard (/lesson/t:<topic>). Guardrails: cleanTopic() here + on the server, and the
// prompt refuses non-school topics.
// v2 (user decision 30 Nov): kept on Home, but small and quiet under "Bugungi dars": a white card with a 2 px line, a
// pill input and two RoundButtons (mic toggle, go) — never green (the screen has ONE green button) and no error red.
// Enter in the field submits the form (implicit submission: one text field), the go button does the same on tap.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ui } from "@/i18n/uz-ui";
import { cleanTopic, topicSkillId } from "@/data/skills";
import { micSupported, startRecording, stopRecording } from "@/lib/audio/recorder";
import { ArrowIcon, MicIcon } from "@/components/ui/icons";
import { Card } from "@/components/ui/Card";
import { RoundButton } from "@/components/ui/RoundButton";

const S = ui.home;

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
        fd.append("audio", r.blob, `topic.${r.ext}`);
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
            <RoundButton
              icon={<MicIcon size={20} />}
              label={rec === "rec" ? S.askMicStop : S.askMicStart}
              pressed={rec === "rec"}
              onClick={() => {
                if (rec !== "stt") void mic();
              }}
              // recording = gold (the "listening" colour), never red
              className={`flex-none ${rec === "rec" ? "bg-gold!" : ""} ${rec === "stt" ? "opacity-55" : ""}`}
            />
          )}
          <RoundButton icon={<ArrowIcon size={18} />} label={S.askGo} onClick={() => go()} className="flex-none" testId="topic-go" />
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

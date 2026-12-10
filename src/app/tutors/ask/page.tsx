"use client";
// "Ustozdan so‘rash" (design v4 AskTutor): a chat with the chosen tutor. Header: back · face · name · "onlayn".
// The learner's questions are blue bubbles on the right, the tutor's answers white bubbles on the left with its face
// and a "Xabar berish" flag (→ the Report sheet). Bottom: the text field + the green mic / send button.
// Answers come from /api/tutor (mode "interrupt", the current skill as context): the says of the streamed segments,
// without the closing "Tushunarli bo‘ldimi?" check. Voice: record → /api/stt (15 s limit) → the text is sent like a
// typed one; every voice failure (mic blocked / broken, too short, nothing heard, STT error / timeout / 429) says
// why in one line above the field. Leaving the page mid-recording lets go of the mic. (Spoken replies: not yet.)
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { RoundButton } from "@/components/ui/RoundButton";
import ReportSheet from "@/components/screens/ReportSheet";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { readTutorStream } from "@/lib/lesson/sse";
import { getMic, MicStartError, micSupported } from "@/lib/audio/recorder";
import { transcribe, type SttFailure } from "@/lib/audio/transcribe";
import type { ReportTarget } from "@/components/report/ReportButton";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";
import { Main } from "@/components/ui/Landmark";

interface Msg {
  from: "me" | "tutor";
  text: string;
  id: number;
  q?: string;
}

export default function AskTutorPage() {
  const router = useRouter();
  const { user, roadmap, load } = useMe();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  /** starting: the mic is opening (the permission prompt may be up) · rec: recording · stt: being transcribed */
  const [rec, setRec] = useState<"idle" | "starting" | "rec" | "stt">("idle");
  /** why the last voice question didn't go through (null = none) */
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  /** bumped on unmount / a new recording: a late result from an old one does nothing */
  const voiceGen = useRef(0);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [canMic, setCanMic] = useState(false); // read after mount (the server can't know): no hydration mismatch
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const asked = useRef(false);
  const tutor = v4Tutor(user?.characterId);
  const name = getCharacter(tutor).name;
  const face = tutorArt(tutor, "idle_face");
  const skillId = roadmap?.currentId ?? "frac-add-unlike";

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    setBusy(true);
    const history = msgs.slice(-6).map((m) => ({ role: m.from === "me" ? "user" : "tutor", text: m.text.slice(0, 600) }));
    setMsgs((m) => [...m, { from: "me", text: question, id: ++seq.current }]);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "interrupt", skillId, characterId: tutor, grade: user?.grade ?? 6, question, history }),
      });
      const says: string[] = [];
      await readTutorStream(res, { onSegment: (s) => s.type !== "check" && says.push(s.say) });
      setMsgs((m) => [...m, { from: "tutor", text: says.join(" ") || sx.ask.error, id: ++seq.current, q: question }]);
    } catch {
      setMsgs((m) => [...m, { from: "tutor", text: sx.ask.error, id: ++seq.current, q: question }]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load().then(() => {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get("q");
      // Ustoz's ask bar: the keyboard circle opens the chat ready for typing (?kb=1)
      if (sp.get("kb") === "1") field.current?.focus();
      if (q && !asked.current) {
        asked.current = true;
        void ask(q);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);
  useEffect(() => setCanMic(micSupported()), []);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  // leaving the page mid-recording never keeps the mic on
  useEffect(
    () => () => {
      voiceGen.current++;
      if (getMic().isBusy()) getMic().release();
    },
    [],
  );

  const sttMsg: Record<SttFailure, string> = sx.ask.voiceErr;
  const mic = async () => {
    const m = getMic();
    if (rec === "starting") {
      // a second tap while the mic is opening: cancel (nothing was recorded)
      voiceGen.current++;
      void m.stop();
      return setRec("idle");
    }
    if (rec === "rec") {
      const g = voiceGen.current;
      setRec("stt");
      const r = await m.stop().catch(() => null);
      if (g !== voiceGen.current) return;
      if (!r) {
        setVoiceErr(sx.ask.voiceErr.short);
        return setRec("idle");
      }
      const res = await transcribe(r, { name: "ask" });
      if (g !== voiceGen.current) return;
      setRec("idle");
      if (res.ok) void ask(res.text);
      else setVoiceErr(sttMsg[res.reason]);
      return;
    }
    if (rec !== "idle") return;
    const g = ++voiceGen.current;
    setVoiceErr(null);
    setRec("starting");
    try {
      await m.start();
      if (g !== voiceGen.current) return;
      setRec(m.isRecording() ? "rec" : "idle");
    } catch (e) {
      if (g !== voiceGen.current) return;
      setRec("idle");
      setVoiceErr(e instanceof MicStartError ? sx.ask.voiceErr.broken : sx.ask.voiceErr.blocked);
    }
  };

  const send = text.trim().length > 0 || !canMic;

  return (
    <Main className="v4s-screen mx-auto h-dvh min-h-0 w-full max-w-[640px]" data-testid="ask-tutor-chat">
      <header className="v4-header flex-none">
        <RoundButton tone="plain" icon={<Icon name="back" size={26} strokeWidth={2.6} />} label={ui.v4.back} onClick={() => (history.length > 1 ? router.back() : router.push("/tutors"))} />
        <img src={face} alt="" width={36} height={36} className="v4-avatar" style={{ width: 36, height: 36 }} />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-[17px] leading-tight font-black">{name}</h1>
          <span className="block text-[12px] font-extrabold text-success">{sx.ask.online}</span>
        </div>
      </header>

      <div ref={list} className="scroll-contain flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label={sx.tutors.ask(name)}>
        {msgs.length === 0 && <TutorBubble face={face}>{sx.ask.hello(name)}</TutorBubble>}
        {msgs.map((m) =>
          m.from === "me" ? (
            <p key={m.id} className="m-0 ml-auto max-w-[80%] rounded-[18px] bg-brand px-4 py-3 text-[15px] leading-snug font-black text-white shadow-[0_4px_0_var(--color-brand-pressed)]">
              {m.text}
            </p>
          ) : (
            <TutorBubble key={m.id} face={face} onReport={() => setReport({ kind: "note", skillId, answer: m.text, question: m.q, source: "ask", tutor })}>
              {m.text}
            </TutorBubble>
          ),
        )}
        {busy && (
          <TutorBubble face={face}>
            <span className="text-mut">{sx.ask.thinking}</span>
          </TutorBubble>
        )}
      </div>

      {(voiceErr || rec !== "idle") && (
        <p className="m-0 flex-none border-t-2 border-line px-4 pt-2.5 text-[13px] font-extrabold text-mut" role="status" aria-live="polite" data-testid="ask-voice-status">
          {rec === "starting" ? sx.ask.voiceStarting : rec === "rec" ? sx.ask.voiceRecording : rec === "stt" ? sx.ask.voiceSending : voiceErr}
        </p>
      )}
      <form
        className="flex flex-none items-center gap-2.5 border-t-2 border-line px-4 pt-3 pb-[max(16px,calc(8px+env(safe-area-inset-bottom)))]"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(text);
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">{sx.ask.placeholder}</span>
          <input ref={field} value={text} onChange={(e) => (setText(e.target.value.slice(0, 500)), setVoiceErr(null))} placeholder={sx.ask.placeholder} className="v4s-input h-[56px] rounded-[18px] text-[16px] font-extrabold" data-testid="ask-input" />
        </label>
        {send ? (
          <button type="submit" disabled={busy || !text.trim()} aria-label={sx.ask.send} title={sx.ask.send} className="v4-press ui-ring grid h-14 w-14 flex-none place-items-center rounded-[18px] border-0 bg-cta text-white shadow-[0_4px_0_var(--color-cta-pressed)] disabled:opacity-60">
            <Icon name="play" size={22} />
          </button>
        ) : (
          <button type="button" onClick={() => void mic()} aria-pressed={rec === "rec" || rec === "starting"} aria-busy={rec === "starting" || rec === "stt"} aria-label={rec === "rec" ? sx.ask.voiceStop : sx.ask.voice} title={rec === "rec" ? sx.ask.voiceStop : sx.ask.voice} disabled={rec === "stt" || busy} data-state={rec} data-testid="ask-mic" className="v4-press ui-ring grid h-14 w-14 flex-none place-items-center rounded-[18px] border-0 bg-cta text-white shadow-[0_4px_0_var(--color-cta-pressed)] aria-pressed:bg-streak-ink data-[state=starting]:opacity-70">
            <Icon name="mic" size={24} />
          </button>
        )}
      </form>
      <ReportSheet open={!!report} onClose={() => setReport(null)} target={report} />
    </Main>
  );
}

function TutorBubble({ face, children, onReport }: { face: string; children: React.ReactNode; onReport?: () => void }) {
  return (
    <div className="flex max-w-[88%] items-end gap-2.5">
      <img src={face} alt="" width={32} height={32} className="v4-avatar mb-6" style={{ width: 32, height: 32 }} />
      <div className="min-w-0">
        <div className="v4s-card px-4 py-3 text-[15px] leading-normal font-extrabold shadow-none!">{children}</div>
        {onReport ? (
          <button type="button" onClick={onReport} className="ui-ring mt-1 inline-flex min-h-tap items-center gap-1.5 rounded-sm border-0 bg-transparent px-1 text-[12px] font-extrabold text-mut">
            <Icon name="flag" size={14} />
            {sx.ask.report}
          </button>
        ) : (
          <span className="block h-6" />
        )}
      </div>
    </div>
  );
}

"use client";
// "Ustozdan so‘rash": a ChatGPT-style chat with the chosen tutor (owner, 15 Dec 2026; CSS: components/v5-tutor/ask-chat.css).
//   empty: the tutor's face, "Qaysi mavzu qiyin bo‘lyapti?", the composer and four suggestions in the middle
//   chat: the question is a soft bubble on the right; the answer is plain text that grows as its segments stream in, with
//     copy and "Xabar berish" (→ the Report sheet) under it; the composer docks at the bottom; "Yangi suhbat" clears it
//   composer: Enter sends, Shift+Enter starts a new line; the round button is the mic while empty, send (↑) with text
// Answers come from /api/tutor (mode "interrupt", the current skill as context): the says of the streamed segments,
// without the closing "Tushunarli bo‘ldimi?" check. Voice: record → /api/stt (15 s limit) → the text is sent like a
// typed one; every voice failure (mic blocked / broken, too short, nothing heard, STT error / timeout / 429) says
// why in one line above the field. Leaving the page mid-recording lets go of the mic. (Spoken replies: not yet.)
import "@/components/v5-tutor/ask-chat.css";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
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
import { tv } from "@/i18n/uz-v5-tutor";
import { Main } from "@/components/ui/Landmark";
import { toast } from "@/components/ui/Toast";
import { TutorIcon } from "@/components/v5-tutor/icons";

interface Msg {
  from: "me" | "tutor";
  /** the question, or the answer's paragraphs (one per streamed segment) */
  text: string[];
  id: number;
  q?: string;
  /** the answer is still coming in */
  live?: boolean;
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
  const field = useRef<HTMLTextAreaElement>(null);
  const seq = useRef(0);
  const asked = useRef(false);
  /** bumped by "Yangi suhbat" and on leaving: an answer to an older chat is dropped */
  const chat = useRef(0);
  const tutor = v4Tutor(user?.characterId);
  const name = getCharacter(tutor).name;
  const face = tutorArt(tutor, "idle_face");
  const skillId = roadmap?.currentId ?? "frac-add-unlike";

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    setBusy(true);
    const my = chat.current;
    const history = msgs.slice(-6).map((m) => ({ role: m.from === "me" ? "user" : "tutor", text: m.text.join(" ").slice(0, 600) }));
    const id = (seq.current += 2);
    setMsgs((m) => [...m, { from: "me", text: [question], id: id - 1 }, { from: "tutor", text: [], id, q: question, live: true }]);
    const answer = (f: (m: Msg) => Msg) => my === chat.current && setMsgs((all) => all.map((m) => (m.id === id ? f(m) : m)));
    let got = 0;
    // nothing new for 35 s (the server's own budget is 28 s) → stop waiting; never an endless "O‘ylayapti…"
    const stop = new AbortController();
    const wait = () => setTimeout(() => stop.abort(), 35_000);
    let timer = wait();
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        signal: stop.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "interrupt", skillId, characterId: tutor, grade: user?.grade ?? 6, question, history }),
      });
      await readTutorStream(res, {
        onSegment: (s) => {
          if (s.type === "check") return;
          got++;
          clearTimeout(timer);
          timer = wait();
          answer((m) => ({ ...m, text: [...m.text, s.say] }));
        },
      });
    } catch {
      /* what arrived stays; nothing at all → the error line below */
    } finally {
      clearTimeout(timer);
    }
    answer((m) => ({ ...m, live: false, text: got ? m.text : [sx.ask.error] }));
    if (my === chat.current) setBusy(false);
  };

  const newChat = () => {
    chat.current++;
    setMsgs([]);
    setBusy(false);
    setText("");
    setVoiceErr(null);
    field.current?.focus();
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
  // a new question or paragraph: keep the end in view and let it settle in (transform only, see useBoardMotion)
  const shown = useRef(new WeakSet<Element>());
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const calm = document.documentElement.hasAttribute("data-calm") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fresh = [...el.querySelectorAll(".ask-me, .ask-re p, .ask-dots")].filter((x) => !shown.current.has(x));
    fresh.forEach((x) => shown.current.add(x));
    el.scrollTo({ top: el.scrollHeight, behavior: calm ? "auto" : "smooth" });
    if (fresh.length && !calm) gsap.from(fresh, { y: 12, duration: 0.4, stagger: 0.05, ease: "power3.out", clearProps: "transform" });
  }, [msgs]);
  // the field grows with its text (up to 6 lines, then it scrolls)
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, msgs.length]);

  // leaving the page mid-recording never keeps the mic on
  useEffect(
    () => () => {
      voiceGen.current++;
      chat.current++;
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
  const empty = msgs.length === 0;
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    void ask(text);
  };
  const copy = (m: Msg) =>
    void navigator.clipboard
      ?.writeText(m.text.join("\n\n"))
      .then(() => toast(sx.ask.copied, "success"))
      .catch(() => {});

  const composer = (
    <div className="ask-col">
      {(voiceErr || rec !== "idle") && (
        <p className="ask-voice" role="status" aria-live="polite" data-testid="ask-voice-status">
          {rec === "starting" ? sx.ask.voiceStarting : rec === "rec" ? sx.ask.voiceRecording : rec === "stt" ? sx.ask.voiceSending : voiceErr}
        </p>
      )}
      <form className="ask-box" onSubmit={submit}>
        <label>
          <span className="sr-only">{sx.ask.placeholder}</span>
          <textarea
            ref={field}
            rows={1}
            value={text}
            enterKeyHint="send"
            onChange={(e) => (setText(e.target.value.slice(0, 500)), setVoiceErr(null))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
            }}
            placeholder={sx.ask.placeholder}
            data-testid="ask-input"
          />
        </label>
        {send ? (
          <button type="submit" disabled={busy || !text.trim()} aria-label={sx.ask.send} title={sx.ask.send} className="ask-go ui-ring" data-testid="ask-send">
            <Line d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
          </button>
        ) : (
          <button type="button" onClick={() => void mic()} aria-pressed={rec === "rec" || rec === "starting"} aria-busy={rec === "starting" || rec === "stt"} aria-label={rec === "rec" ? sx.ask.voiceStop : sx.ask.voice} title={rec === "rec" ? sx.ask.voiceStop : sx.ask.voice} disabled={rec === "stt" || busy} data-state={rec} data-testid="ask-mic" className="ask-go ui-ring">
            <TutorIcon name="mic" size={21} />
          </button>
        )}
      </form>
    </div>
  );

  return (
    <Main className="ask" data-testid="ask-tutor-chat" data-empty={empty ? "" : undefined}>
      <header className="ask-top">
        <RoundButton tone="plain" icon={<Icon name="back" size={24} strokeWidth={2.4} />} label={ui.v4.back} onClick={() => (history.length > 1 ? router.back() : router.push("/tutors"))} />
        <h1>{name}</h1>
        {!empty && <RoundButton tone="plain" icon={<Line d="M12 20h8M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4z" />} label={sx.ask.newChat} onClick={newChat} testId="ask-new" />}
      </header>

      {empty ? (
        <div className="ask-mid">
          <div className="ask-col ask-hello">
            <img src={face} alt="" width={92} height={92} />
            <h2>{sx.ask.hello(name)}</h2>
          </div>
          {composer}
          <ul className="ask-col ask-chips" aria-label={tv.tutor.askAny}>
            {tv.tutor.chips.map((c) => (
              <li key={c.q}>
                <button type="button" className="ui-ring" onClick={() => void ask(c.q)}>
                  {"camera" in c && c.camera && <TutorIcon name="camera" size={16} />}
                  {c.q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div ref={list} className="ask-log scroll-contain" role="log" aria-live="polite" aria-label={sx.tutors.ask(name)} tabIndex={0}>
            <div className="ask-col">
              {msgs.map((m) =>
                m.from === "me" ? (
                  <p key={m.id} className="ask-me">
                    {m.text[0]}
                  </p>
                ) : (
                  <div key={m.id} className="ask-re" data-testid="ask-answer" data-live={m.live ? "" : undefined}>
                    <img src={face} alt="" width={32} height={32} />
                    <div className="ask-re-body">
                      {m.text.map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                      {m.live ? (
                        <span className="ask-dots" role="img" aria-label={sx.ask.thinking}>
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <div className="ask-acts">
                          <button type="button" className="ui-ring" aria-label={sx.ask.copy} title={sx.ask.copy} onClick={() => copy(m)}>
                            <Line size={18} d="M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM4 15V4a1 1 0 0 1 1-1h11" />
                          </button>
                          <button type="button" className="ui-ring" aria-label={sx.ask.report} title={sx.ask.report} onClick={() => setReport({ kind: "note", skillId, answer: m.text.join(" "), question: m.q, source: "ask", tutor })}>
                            <Icon name="flag" size={18} strokeWidth={2.2} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
          <div className="ask-dock">
            {composer}
            <p className="ask-note">{sx.ask.note}</p>
          </div>
        </>
      )}
      <ReportSheet open={!!report} onClose={() => setReport(null)} target={report} />
    </Main>
  );
}

/** a thin line glyph (send ↑, copy, new chat) */
function Line({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

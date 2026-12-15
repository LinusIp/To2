"use client";
// "Ustoz" tab — Buddy v5 (docs/design/buddy-v5/Buddy-05-Ustoz.html; CSS: src/components/v5-tutor/v5-tutor.css).
// Layout (owner, 15 Dec 2026): the tutor cards are one joined grid (.v5-join); two panes from 1024 px.
//   title "Ustoz" + the history circle (→ the chat);
//   the mint stage: the chosen tutor's render (public/v5/tutor/<id>-stand.webp), the speech bubble with their greeting
//     and, while they talk, "Gapiryapti" with a moving equaliser; the speaker circle stops the voice while they talk and
//     replays the greeting otherwise (the voice preview);
//   "Istalgan savolni ber": four chips in two rows ("Uy vazifamni tekshir" leads with a camera) → /tutors/ask?q=… (the
//     chat asks it at once);
//   "Ustozing": Ziyo · Lola · Blokbek cards — choosing saves at once (PATCH /api/user), the tutor hops and says hello;
//     the chosen card has a 3 px ink ring and a black tick;
//   the black ask bar "<Tutor>dan so‘rash" (mic in a teal circle → the chat; the keyboard circle → the chat, typing).
// The tutor introduces themself the first time the tab opens in a session and on every choice. Voice: the static
// greeting file, else the production cache; never a new TTS line from here (captions only then).
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RoundButton } from "@/components/ui/RoundButton";
import { Icon5 } from "@/components/ui/icons5";
import { toast } from "@/components/ui/Toast";
import { TutorIcon } from "@/components/v5-tutor/icons";
import { v5Face, v5Stand, V5_TUTORS, V5_TUTOR_TONE } from "@/components/v5-tutor/art";
import { v4Tutor, type TripoTutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { useBoardMotion } from "@/lib/client/useBoardMotion";
import { readPref } from "@/lib/client/prefs";
import { speak, unlockAudio, type Speech } from "@/lib/audio/player";
import { greetingApiAllowed, greetingClip } from "@/lib/audio/greetings";
import type { PublicUser } from "@/lib/server/repo";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { tv } from "@/i18n/uz-v5-tutor";
import "@/components/v5-tutor/v5-tutor.css";

const INTRO_KEY = "to2:tutor-intro";
const EQ = [6, 12, 8, 14, 5];

export default function TutorsPage() {
  const { user, load, setUser } = useMe();
  const [busy, setBusy] = useState(false);
  const [hop, setHop] = useState(0);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const turn = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  useBoardMotion(root, !!user);
  useEffect(() => {
    void load();
  }, [load]);
  const tutor = v4Tutor(user?.characterId);
  const ch = getCharacter(tutor);

  /** hop + say hello (the voice when there is a cached one; the bubble always shows the line) */
  const introduce = useCallback((id: TripoTutor) => {
    unlockAudio();
    setHop((h) => h + 1);
    const my = ++turn.current;
    const c = getCharacter(id);
    const muted = readPref("sound", "1") === "0";
    void greetingClip(c.id).then((clip) => {
      if (my !== turn.current) return;
      const s = muted ? speak(c.hi, c.id, { muted: true }) : clip ? speak(c.hi, c.id, { clip }) : greetingApiAllowed(c.id) ? speak(c.hi, c.id, { emotion: "happy" }) : speak(c.hi, c.id, { muted: true });
      setSpeech((old) => {
        old?.stop();
        return s;
      });
      void s.ended.then(() => my === turn.current && setSpeech(null));
    });
  }, []);

  const hush = () => {
    turn.current++;
    setSpeech((old) => {
      old?.stop();
      return null;
    });
  };

  // the first visit in a session: the tutor introduces themself
  useEffect(() => {
    if (!user) return;
    let first = true;
    try {
      first = sessionStorage.getItem(INTRO_KEY) !== "1";
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* storage blocked: introduce anyway */
    }
    if (first) introduce(v4Tutor(user.characterId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!user]);
  useEffect(() => () => speech?.stop(), [speech]);

  const choose = async (id: TripoTutor) => {
    if (!user || busy || id === tutor) return;
    introduce(id);
    setBusy(true);
    setUser({ ...user, characterId: id });
    try {
      const r = await fetch("/api/user", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ characterId: id }) });
      const j = (await r.json()) as { error?: string; user?: PublicUser };
      if (!r.ok || !j.user) throw new Error(j.error ?? t.common.error);
      setUser(j.user);
      toast(ui.tutorSaved(getCharacter(id).name), "success");
    } catch (e) {
      setUser(user);
      toast(e instanceof Error ? e.message : t.common.error);
    } finally {
      setBusy(false);
    }
  };

  const talking = !!speech;
  return (
    <div className="v5t v5t-tutor" ref={root}>
      <header className="v5t-title">
        <h1>{tv.tutor.title}</h1>
        <RoundButton tone="line" icon={<TutorIcon name="history" size={20} />} label={tv.tutor.history} href="/tutors/ask" />
      </header>

      <div className="v5t-board">
      <section className="v5-bento v5t-stage" data-tone="mint" aria-label={tv.tutor.stage(ch.name)}>
        <span className="v5t-floor" aria-hidden />
        <img key={`${tutor}-${hop}`} className="v5t-stand" data-hop={hop > 1 ? "" : undefined} src={v5Stand(tutor)} height={572} alt={ch.name} fetchPriority="high" data-testid="tutor-hero" />
        <p className="v5t-speech" aria-live="polite" data-testid="greeting-bubble">
          {ch.hi}
          {talking && (
            <span className="v5t-live">
              <span className="v5t-eq" aria-hidden>
                {EQ.map((h, i) => (
                  <i key={i} style={{ height: h }} />
                ))}
              </span>
              {tv.tutor.live}
            </span>
          )}
        </p>
        <RoundButton
          tone="line"
          className="v5t-mute"
          icon={<TutorIcon name="speaker" size={20} />}
          label={talking ? tv.tutor.mute : tv.tutor.hear(ch.name)}
          onClick={() => (talking ? hush() : introduce(tutor))}
          testId="tutor-hear"
        />
      </section>

      <div className="v5t-side">
      <section className="v5t-ask" aria-labelledby="tutor-chips">
        <div className="v5-sec">
          <h2 id="tutor-chips" className="v5-sec-title">
            {tv.tutor.askAny}
          </h2>
        </div>
        <ul className="v5t-chips" aria-labelledby="tutor-chips" data-testid="tutor-chips">
          {tv.tutor.chips.map((c) => (
            <li key={c.q}>
              <Link href={`/tutors/ask?q=${encodeURIComponent(c.q)}`} className={`v5t-chip v5t-tone-${c.tone} ui-ring`} data-testid="tutor-chip">
                {"camera" in c && c.camera && <TutorIcon name="camera" size={16} />}
                {c.q}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="v5t-who" aria-labelledby="tutor-pick">
        <div className="v5-sec">
          <h2 id="tutor-pick" className="v5-sec-title">
            {tv.tutor.yours}
          </h2>
        </div>
        <div role="radiogroup" aria-labelledby="tutor-pick" className="v5-join v5t-trio">
          {V5_TUTORS.map((id) => {
            const on = id === tutor;
            return (
              <button key={id} type="button" role="radio" aria-checked={on} onClick={() => void choose(id)} className="v5-bento v5t-tmini ui-ring" data-tone={V5_TUTOR_TONE[id]}>
                <span className="v5t-face">
                  <img src={v5Face(id)} width={212} height={212} alt="" />
                </span>
                <b translate="no">{getCharacter(id).name}</b>
                <span className="v5t-trait">{tv.tutor.trait[id]}</span>
                {on && (
                  <span className="v5t-tick" aria-hidden>
                    <Icon5 name="check" size={12} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      </div>
      </div>

      {/* the one black pill: talk to the tutor (the chat); the keyboard opens it ready for typing */}
      <div className="v5t-talk">
        <Link href="/tutors/ask" className="v5t-talk-main ui-ring" data-testid="ask-tutor">
          <span className="v5t-mic" aria-hidden>
            <TutorIcon name="mic" size={22} />
          </span>
          <span>{tv.tutor.ask(ch.name)}</span>
        </Link>
        <Link href="/tutors/ask?kb=1" className="v5t-kb ui-ring" aria-label={tv.tutor.type} title={tv.tutor.type}>
          <TutorIcon name="keyboard" size={20} />
        </Link>
      </div>
    </div>
  );
}

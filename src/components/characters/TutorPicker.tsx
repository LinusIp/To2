"use client";
// Tutor picker (Buddy UI v2, docs/mockups/v2/11-ustoz-tanlash.png), used by /tutors and /onboarding:
// - hero: a flat sky card; #4's live 3D <TutorHero/> (idle · waves on select · lip-sync to the greeting) stands on the
//   painted grass block (public/art/tutor-base.webp — the one painted asset here). The greeting bubble is top-left,
//   beside the head, never over the face; "Eshit" (hear) is a dark pill top-right. Only the hero has a canvas.
// - the playable tutors in a row of cards, the selected one outlined in ink with a tick.
// - "TEZ ORADA": the locked tutors as small lock tiles; a tap shakes the tile and plays its greeting (static file or
//   captions only — greet() never asks /api/tts for a line that isn't cached), the words shown under the row.
import { useEffect, useRef, useState } from "react";
import { CHARACTERS, CHARACTER_BY_ID, getCharacter, isUnlocked, lockText, type CharacterConfig, type CharacterId } from "@/config/characters";
import { speak, unlockAudio, type Speech } from "@/lib/audio/player";
import { greetingApiAllowed, greetingClip } from "@/lib/audio/greetings";
import { readPref } from "@/lib/client/prefs";
import { t } from "@/i18n/uz";
import TutorPortrait from "./TutorPortrait";
import TutorHero from "./TutorHero";
import { CheckIcon, LockIcon, SpeakerIcon } from "@/components/ui/icons";
import { ui } from "@/i18n/uz-ui";
import { Burst } from "@/components/ui/Celebrate";


export default function TutorPicker({ value, onChange, xp, streak }: { value: CharacterId; onChange: (id: CharacterId) => void; xp: number; streak: number }) {
  const sel = getCharacter(value);
  const [shake, setShake] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  /** the greeting being said now (shown in a bubble until it ends) */
  const [saying, setSaying] = useState<{ id: string; text: string } | null>(null);
  /** the Speech of the greeting playing now — the hero's mouth follows it */
  const [speech, setSpeech] = useState<{ id: string; s: Speech } | null>(null);
  const current = useRef<Speech | null>(null);
  const turn = useRef(0);

  // the selected tutor's greeting file loads ahead, so a tap plays at once
  useEffect(() => {
    void greetingClip(value);
  }, [value]);
  useEffect(() => () => current.current?.stop(), []);

  /** Say tutor `id`'s greeting. Called from a tap, so audio is allowed; a newer tap stops the older one. */
  const greet = (id: CharacterId) => {
    // CHARACTER_BY_ID, not getCharacter(): that one falls back to Blokbek for "Tez orada" tutors
    const c = CHARACTER_BY_ID[id] ?? getCharacter(id);
    unlockAudio();
    current.current?.stop();
    current.current = null;
    setSpeech(null);
    const my = ++turn.current;
    setSaying({ id: c.id, text: c.hi });
    const start = (s: Speech) => {
      if (my !== turn.current) return s.stop();
      current.current = s;
      setSpeech({ id: c.id, s });
      void s.ended.then(() => {
        if (my !== turn.current) return;
        setSaying(null);
        setSpeech(null);
      });
    };
    if (readPref("sound", "1") === "0") return start(speak(c.hi, c.id, { muted: true }));
    void greetingClip(c.id).then((clip) => {
      if (my !== turn.current) return;
      if (clip) start(speak(c.hi, c.id, { clip }));
      else if (greetingApiAllowed(c.id)) start(speak(c.hi, c.id, { emotion: "happy" }));
      else start(speak(c.hi, c.id, { muted: true })); // uncached voice: captions only, never generate here
    });
  };
  const talking = saying !== null && saying.id === sel.id;
  const bubble = talking ? saying.text : null;

  const open = CHARACTERS.filter((c) => c.status !== "soon" && isUnlocked(c.id, xp, streak));
  const locked = CHARACTERS.filter((c) => !open.includes(c));
  const lockedSaying = saying && locked.some((c) => c.id === saying.id) ? CHARACTER_BY_ID[saying.id as CharacterId] : null;
  const nameOf = (c: CharacterConfig) => (c.status !== "soon" && c.unlock === "streak" && !isUnlocked(c.id, xp, streak) ? "???" : c.name);

  const pick = (id: CharacterId) => {
    onChange(id);
    setBump((b) => b + 1);
    greet(id);
  };
  const tapLocked = (id: CharacterId) => {
    setShake(id);
    setTimeout(() => setShake(null), 350);
    greet(id);
  };

  return (
    <div>
      {/* hero: flat sky, the tutor on the painted grass block */}
      <section aria-label={`${t.tutors.title}: ${sel.name}`} className="relative mt-2 h-[350px] overflow-hidden rounded-[30px] bg-[#d7ebfa]" data-testid="tutor-hero">
        <span aria-hidden className="absolute -bottom-24 -left-16 h-[260px] w-[420px] rounded-[50%] bg-[#c4e0f6]" />
        <Burst fire={bump} count={14} />
        <img src="/art/tutor-base.webp" alt="" width={600} height={600} className="absolute bottom-0 left-[57%] h-[300px] w-[300px] -translate-x-1/2 select-none" draggable={false} />
        <div className="absolute bottom-[126px] left-[57%] h-[184px] w-[138px] -translate-x-1/2" data-testid="hero-tutor">
          <TutorHero id={value} speaking={speech?.id === sel.id ? speech.s : null} wave={bump} className="h-full w-full" />
        </div>
        <h2 className="sr-only">{`${sel.name} — ${sel.tag}`}</h2>
        <div aria-live="polite" className="absolute top-[64px] left-3 w-[43%]">
          {bubble && (
            <p key={bubble} className="bounce-in relative m-0 rounded-[14px] bg-white px-3.5 py-2.5 text-[14px] leading-snug font-bold text-ink shadow-[0_4px_14px_rgba(30,40,80,.12)]" data-testid="greeting-bubble">
              {/* tail → the tutor's head, on the right */}
              <span aria-hidden className="absolute top-5 -right-1.5 h-3.5 w-3.5 rotate-45 rounded-[3px] bg-white" />
              <span className="relative">{bubble}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => greet(sel.id)}
          className="absolute top-3 right-3 flex h-12 items-center gap-2 rounded-full bg-ink px-4 text-[15px] font-extrabold text-white transition-transform duration-100 active:translate-y-[2px]"
        >
          <SpeakerIcon size={18} /> {talking ? "…" : ui.v2.hear}
        </button>
      </section>

      {/* the playable tutors; the selected one is outlined and ticked */}
      <div className="stagger mt-4 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label={t.tutors.title} data-testid="tutor-grid">
        {open.map((c) => {
          const on = c.id === sel.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${c.name}, ${c.tag}`}
              onClick={() => pick(c.id)}
              className={`relative flex h-[150px] flex-col items-center justify-end overflow-hidden rounded-[22px] bg-white pb-2.5 ${on ? "shadow-[0_0_0_3px_var(--color-ink)]" : "shadow-[0_0_0_2px_var(--color-line)]"}`}
            >
              <TutorPortrait id={c.id} pose="wave" frame="full" alt="" className="absolute top-2 left-1/2 h-[92px] w-[70px] -translate-x-1/2" style={{ objectFit: "contain", objectPosition: "50% 100%" }} />
              <b className="relative font-head text-[16px] leading-tight font-extrabold">{c.name}</b>
              <span className="relative max-w-full truncate px-1.5 text-[12px] font-bold text-mut">{c.tag}</span>
              {on && (
                <span className="bounce-in absolute top-2 right-2 grid h-7 w-7 place-items-center rounded-full bg-ink text-white">
                  <CheckIcon size={14} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* locked tutors: small lock tiles, tap = shake + greeting */}
      {locked.length > 0 && (
        <div className="mt-5">
          <h2 className="m-0 mb-2.5 text-[13px] font-extrabold tracking-[0.08em] text-mut uppercase">{ui.v2.soonTutors}</h2>
          <div className="grid grid-cols-5 gap-2" data-testid="tutor-locked">
            {locked.map((c) => {
              const name = nameOf(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`${name}, yopiq: ${lockText(c, xp)}. Salomini eshitish`}
                  onClick={() => tapLocked(c.id)}
                  className="flex min-w-0 flex-col items-center gap-1.5 bg-transparent"
                  style={shake === c.id ? { animation: "shake .35s" } : undefined}
                >
                  <span className={`grid aspect-square w-full max-w-[56px] place-items-center rounded-[16px] text-[#8a8174] ${saying?.id === c.id ? "bg-tan-soft shadow-[0_0_0_2px_var(--color-ink)]" : "bg-[#efe5d6]"}`}>
                    <LockIcon size={16} />
                  </span>
                  <span className="max-w-full truncate text-[12px] font-bold text-mut">{name.replace("Agent ", "")}</span>
                </button>
              );
            })}
          </div>
          <div aria-live="polite" className="mt-2 min-h-[24px]">
            {lockedSaying && (
              <p key={lockedSaying.id} className="bounce-in m-0 rounded-2xl bg-white px-3.5 py-2.5 text-[14px] leading-snug font-bold text-ink shadow-[var(--shadow-1)]" data-testid="card-greeting-bubble">
                <b>{nameOf(lockedSaying)}:</b> {lockedSaying.hi}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

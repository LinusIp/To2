"use client";
// Tutor picker (Buddy UI v2, docs/mockups/v2/11-ustoz-tanlash.png), used by /tutors and /onboarding.
// Presentation: To2-ui-ux/profile (Phase B). Tokens only — no raw hex / px font sizes in this file.
// - hero: a flat sky card; #4's live 3D <TutorHero/> (idle · waves on select · lip-sync to the greeting) stands on the
//   painted grass block (public/art/tutor-base.webp — the one painted asset here). The selected tutor's greeting is
//   always in the bubble top-left (above the head, never over the face); "Eshit" (hear) is a dark pill top-right.
//   Only the hero has a canvas.
// - the playable tutors in a row of cards with one short trait each; the selected one comes first (the order is frozen
//   at the first tap, so cards never jump under the finger), outlined in ink with a tick.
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

const traitOf = (c: CharacterConfig) => ui.profile.traits[c.id] ?? c.tag;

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
  /** the tutor shown first: the selection on arrival; frozen at the first tap */
  const [lead, setLead] = useState<CharacterId | null>(null);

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
  // the bubble always says hello (mockup 11); while the greeting plays it shows the words being spoken
  const bubble = talking ? saying.text : sel.hi;

  const leadId = lead ?? value;
  const playable = CHARACTERS.filter((c) => c.status !== "soon" && isUnlocked(c.id, xp, streak));
  const open = [...playable.filter((c) => c.id === leadId), ...playable.filter((c) => c.id !== leadId)];
  const locked = CHARACTERS.filter((c) => !playable.includes(c));
  const lockedSaying = saying && locked.some((c) => c.id === saying.id) ? CHARACTER_BY_ID[saying.id as CharacterId] : null;
  const nameOf = (c: CharacterConfig) => (c.status !== "soon" && c.unlock === "streak" && !isUnlocked(c.id, xp, streak) ? "???" : c.name);

  const pick = (id: CharacterId) => {
    if (lead === null) setLead(leadId);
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
      {/* TODO(sky-token): bg-blue-100 / bg-blue-50 → bg-sky / bg-sky-hill once To2-tokens lands them */}
      {/* The bubble is in the flow and the stage (h-62) sits under it, so bigger text (125 / 150 %) makes the card taller
          instead of covering the tutor's face. */}
      <section aria-label={`${t.tutors.title}: ${sel.name}`} className="relative mt-1 flex min-h-82 flex-col overflow-hidden rounded-lg bg-blue-100" data-testid="tutor-hero">
        <span aria-hidden className="absolute -bottom-24 -left-16 h-64 w-104 rounded-[50%] bg-blue-50" />
        <Burst fire={bump} count={14} />
        <img src="/art/tutor-base.webp" alt="" width={600} height={600} className="absolute -bottom-2 left-[58%] size-66 -translate-x-1/2 select-none" draggable={false} />
        <div className="absolute bottom-27 left-[58%] h-40 w-30 -translate-x-1/2" data-testid="hero-tutor">
          <TutorHero id={value} speaking={speech?.id === sel.id ? speech.s : null} wave={bump} className="h-full w-full" />
        </div>
        <h2 className="sr-only">{`${sel.name} — ${sel.tag}`}</h2>
        <div aria-live="polite" className="relative mt-3 ml-3 w-[54%]">
          <p key={bubble} className="bounce-in m-0 rounded-tile bg-card px-3.5 py-2.5 text-small leading-snug font-bold text-ink shadow-1" data-testid="greeting-bubble">
            {bubble}
          </p>
        </div>
        <div aria-hidden className="h-62 flex-none" />
        <button
          type="button"
          onClick={() => greet(sel.id)}
          className="ui-ring absolute top-3 right-3 flex h-12 items-center gap-2 rounded-pill bg-ink px-4 font-head text-pill font-black text-white transition-transform duration-100 active:translate-y-0.5"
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
              className={`ui-ring relative flex min-h-36 flex-col items-center justify-end overflow-hidden rounded-md border-3 bg-card px-1 pt-2 pb-2.5 ${on ? "border-ink" : "border-line"}`}
            >
              <TutorPortrait id={c.id} pose="wave" frame="full" alt="" className="h-22 w-17 flex-none" style={{ objectFit: "contain", objectPosition: "50% 100%" }} />
              <b className="max-w-full font-head text-body leading-tight font-black wrap-break-word">{c.name}</b>
              <span className="max-w-full text-center text-caption leading-tight font-bold text-mut wrap-break-word">{traitOf(c)}</span>
              {on && (
                <span className="bounce-in absolute top-2 right-2 grid size-7 place-items-center rounded-pill bg-ink text-white">
                  <CheckIcon size={14} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* locked tutors: small lock tiles, tap = shake + greeting */}
      {locked.length > 0 && (
        <div className="mt-section">
          <h2 className="v2-label m-0 mb-2.5">{ui.v2.soonTutors}</h2>
          <div className="grid grid-cols-5 gap-2" data-testid="tutor-locked">
            {locked.map((c) => {
              const name = nameOf(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`${name}, yopiq: ${lockText(c, xp)}. Salomini eshitish`}
                  onClick={() => tapLocked(c.id)}
                  className="ui-ring flex min-w-0 flex-col items-center gap-1.5 rounded-tile bg-transparent"
                  style={shake === c.id ? { animation: "shake .35s" } : undefined}
                >
                  <span className={`grid aspect-square w-full max-w-13 place-items-center rounded-tile text-faint ${saying?.id === c.id ? "bg-tan-soft outline-2 outline-ink" : "bg-soft2"}`}>
                    <LockIcon size={16} />
                  </span>
                  <span className="max-w-full truncate text-caption font-bold text-mut">{name.replace("Agent ", "")}</span>
                </button>
              );
            })}
          </div>
          <div aria-live="polite" className="mt-2 min-h-6">
            {lockedSaying && (
              <p key={lockedSaying.id} className="bounce-in m-0 rounded-tile bg-card px-3.5 py-2.5 text-small leading-snug font-bold text-ink shadow-1" data-testid="card-greeting-bubble">
                <b>{nameOf(lockedSaying)}:</b> {lockedSaying.hi}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

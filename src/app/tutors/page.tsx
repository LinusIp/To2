"use client";
// "Ustoz" tab (design v4 Tutors): the title bar; the chosen tutor LIVE in 3D (TutorHero: idle, waves, lip-syncs) on a
// sky panel, introducing themself — the greeting in a bubble and in their own voice; "Ustozing" — the three tutors as
// cards (choosing saves at once, PATCH /api/user, and the new tutor waves + says hello); "Istalgan savolni ber" — ready
// question chips that open /tutors/ask?q=… (the chat asks them at once); the ONE green
// "<Name>dan so‘rash". The tutor introduces themself the first time the tab opens in a session and on every choice;
// the speaker button replays it. Voice: the static greeting file, else the production cache (Ziyo's "happy" line is
// cached, 0 credits); never a new TTS line from here — captions only then.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MainButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { TopHud } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import TutorHero from "@/components/characters/TutorHero";
import { tutorArt, v4Tutor, type TripoTutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { readPref } from "@/lib/client/prefs";
import { speak, unlockAudio, type Speech } from "@/lib/audio/player";
import { greetingApiAllowed, greetingClip } from "@/lib/audio/greetings";
import type { PublicUser } from "@/lib/server/repo";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";

const ORDER: TripoTutor[] = ["ziyo", "lola", "blokbek"];
const INTRO_KEY = "to2:tutor-intro";

export default function TutorsPage() {
  const { user, load, setUser } = useMe();
  const [busy, setBusy] = useState(false);
  const [wave, setWave] = useState(0);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const turn = useRef(0);
  useEffect(() => {
    void load();
  }, [load]);
  const tutor = v4Tutor(user?.characterId);
  const ch = getCharacter(tutor);

  /** wave + say hello (the voice when there is a cached one; the bubble always shows the line) */
  const introduce = useCallback((id: TripoTutor) => {
    unlockAudio();
    setWave((w) => w + 1);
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

  return (
    <div>
      <TopHud title={sx.tutors.title} className="sticky top-0 z-20" />
      {/* the stage: the live tutor, the greeting bubble, replay */}
      {/* ≈ 260 px (v4 Tutors: a 250 px hero), down to 216 px on short phones, so the question chips + the tutor cards sit
          above the sticky CTA (360×800 included) */}
      <section className="relative h-[clamp(216px,calc(100dvh-584px),260px)] overflow-hidden bg-sky-soft" aria-label={sx.tutors.chosen(ch.name)}>
        <span aria-hidden className="absolute top-[40px] right-[-12px] h-8 w-32 rounded-sm bg-card/70" />
        <span aria-hidden className="absolute top-[150px] left-[-16px] h-6 w-24 rounded-sm bg-card/70" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[34px] bg-world-grass shadow-[inset_0_6px_0_var(--color-node-now-grass)]" />
        <div className="absolute right-[4%] bottom-[8px] aspect-[3/4] h-[calc(100%-24px)]" data-testid="tutor-hero">
          <TutorHero id={tutor} speaking={speech} wave={wave} className="h-full w-full" />
        </div>
        <div className="absolute top-4 left-3 max-w-[52%]" aria-live="polite">
          <p className="pop-in m-0 rounded-tile border-2 border-line bg-card px-3.5 py-2.5 text-[14px] leading-snug font-extrabold text-ink" data-testid="greeting-bubble">
            {ch.hi}
          </p>
        </div>
        <button type="button" onClick={() => introduce(tutor)} aria-label={sx.onb.hear(ch.name)} title={sx.onb.hear(ch.name)} className="v4s-icon-btn v4-press ui-ring absolute top-3 right-3" data-testid="tutor-hear">
          <Icon name="speaker" size={20} />
        </button>
      </section>
      <div className="px-4 pt-4 pb-4">
        {/* "Istalgan savolni ber": a few ready questions (each opens the chat and asks it at once) */}
        <h2 id="tutor-chips" className="m-0 text-[18px] font-black">
          {sx.tutors.askAny}
        </h2>
        <ul aria-labelledby="tutor-chips" className="m-0 mt-2.5 flex list-none flex-wrap gap-2 p-0" data-testid="tutor-chips">
          {sx.tutors.chips.map((q) => (
            <li key={q}>
              <Link
                href={`/tutors/ask?q=${encodeURIComponent(q)}`}
                className="v4-press ui-ring flex min-h-tap items-center rounded-[14px] border-2 border-edge bg-card px-3 py-2 text-[14px] leading-tight font-extrabold max-[374px]:text-[13px] text-ink no-underline shadow-2"
                data-testid="tutor-chip"
              >
                {q}
              </Link>
            </li>
          ))}
        </ul>
        <h2 id="tutor-pick" className="m-0 mt-5 text-[18px] font-black">
          {sx.tutors.yours}
        </h2>
        <div role="radiogroup" aria-labelledby="tutor-pick" className="mt-3 grid grid-cols-3 gap-2.5">
          {ORDER.map((id) => {
            const on = id === tutor;
            return (
              <button key={id} type="button" role="radio" aria-checked={on} onClick={() => void choose(id)} className="v4s-pick v4-press ui-ring flex-col gap-1 px-2 py-3 text-center">
                <img src={tutorArt(id, "idle_face")} alt="" width={68} height={68} className="v4-avatar" style={{ width: 68, height: 68 }} />
                <b className="v4s-pick-name text-[16px] font-black">{getCharacter(id).name}</b>
                <span className="text-[12px] leading-tight font-extrabold text-mut max-[374px]:text-[11px]">{sx.tutors.short[id]}</span>
              </button>
            );
          })}
        </div>
        {/* QA #6: the ONE button never hides behind the tab bar — on short phones it sticks just above it. The band is the
            page's ground with a short fade on top (B P2-5), so it never reads as a white box over the cards / grey tablet ground */}
        <div className="relative -mx-4 mt-4 bg-ground px-4 pt-1 pb-1 before:pointer-events-none before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-linear-to-t before:from-ground before:to-transparent max-md:sticky max-md:bottom-[calc(var(--tabbar-h,84px)+4px)] md:bg-transparent md:before:hidden">
          <MainButton href="/tutors/ask" icon={<Icon name="mic" size={20} />} data-testid="ask-tutor">
            {sx.tutors.ask(ch.name)}
          </MainButton>
        </div>
      </div>
    </div>
  );
}

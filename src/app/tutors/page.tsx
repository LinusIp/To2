"use client";
// "Ustoz" tab (design v4 Tutors): the title bar; the chosen tutor LIVE in 3D (TutorHero: idle, waves, lip-syncs) on a
// sky panel, introducing themself — the greeting in a bubble and in their own voice; "Ustozing" — the three tutors as
// cards (choosing saves at once, PATCH /api/user, and the new tutor waves + says hello); the ONE green
// "<Name>dan so‘rash". The tutor introduces themself the first time the tab opens in a session and on every choice;
// the speaker button replays it. Voice: the static greeting file, else the production cache (Ziyo's "happy" line is
// cached, 0 credits); never a new TTS line from here — captions only then.
import { useCallback, useEffect, useRef, useState } from "react";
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
      <section className="relative h-[372px] overflow-hidden bg-sky-soft" aria-label={sx.tutors.chosen(ch.name)}>
        <span aria-hidden className="absolute top-[48px] right-[-12px] h-8 w-32 rounded-sm bg-card/70" />
        <span aria-hidden className="absolute top-[92px] left-[-16px] h-6 w-24 rounded-sm bg-card/70" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[46px] bg-world-grass shadow-[inset_0_8px_0_var(--color-node-now-grass)]" />
        <div className="absolute right-[2%] bottom-[10px] h-[330px] w-[248px]" data-testid="tutor-hero">
          <TutorHero id={tutor} speaking={speech} wave={wave} className="h-full w-full" />
        </div>
        <div className="absolute top-14 left-3 max-w-[48%]" aria-live="polite">
          <p className="pop-in m-0 rounded-tile border-2 border-line bg-card px-3.5 py-2.5 text-[14px] leading-snug font-extrabold text-ink" data-testid="greeting-bubble">
            {ch.hi}
          </p>
        </div>
        <button type="button" onClick={() => introduce(tutor)} aria-label={sx.onb.hear(ch.name)} title={sx.onb.hear(ch.name)} className="v4s-icon-btn v4-press ui-ring absolute top-3 right-3" data-testid="tutor-hear">
          <Icon name="speaker" size={20} />
        </button>
      </section>
      <div className="px-5 pt-4 pb-4">
        <h2 id="tutor-pick" className="m-0 text-[19px] font-black">
          {sx.tutors.yours}
        </h2>
        <div role="radiogroup" aria-labelledby="tutor-pick" className="mt-3 grid grid-cols-3 gap-2.5">
          {ORDER.map((id) => {
            const on = id === tutor;
            return (
              <button key={id} type="button" role="radio" aria-checked={on} onClick={() => void choose(id)} className="v4s-pick v4-press ui-ring flex-col gap-1 px-2 py-3 text-center">
                <img src={tutorArt(id, "idle_face")} alt="" width={68} height={68} className="v4-avatar" style={{ width: 68, height: 68 }} />
                <b className="v4s-pick-name text-[16px] font-black">{getCharacter(id).name}</b>
                <span className="text-[12px] font-extrabold text-mut">{sx.tutors.short[id]}</span>
              </button>
            );
          })}
        </div>
        {/* QA #6: the ONE button never hides behind the tab bar — on short phones it sticks just above it */}
        <div className="-mx-5 mt-4 bg-card px-5 pt-1 pb-1 max-md:sticky max-md:bottom-[calc(var(--tabbar-h,84px)+4px)]">
          <MainButton href="/tutors/ask" icon={<Icon name="mic" size={20} />} data-testid="ask-tutor">
            {sx.tutors.ask(ch.name)}
          </MainButton>
        </div>
      </div>
    </div>
  );
}

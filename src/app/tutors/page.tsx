"use client";
// "Ustoz" tab (design v4 Tutors): the title bar, the chosen tutor waving on a sky panel, "Istalgan savolni ber" with
// ready questions (→ Ustozdan so‘rash), "Ustozing" — the three tutors as cards (choosing saves at once, PATCH
// /api/user) — and the ONE green "<Name>dan so‘rash" with a mic.
import { useEffect, useState } from "react";
import Link from "next/link";
import { MainButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { TopHud } from "@/components/ui/v4";
import { toast } from "@/components/ui/Toast";
import { TRIPO, tutorArt, v4Tutor, type TripoTutor } from "@/components/screens/art";
import { useGreeting } from "@/components/screens/useGreeting";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import type { PublicUser } from "@/lib/server/repo";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { sx } from "@/i18n/uz-screens";

const ORDER: TripoTutor[] = ["ziyo", "lola", "blokbek"];

export default function TutorsPage() {
  const { user, load, setUser } = useMe();
  const hello = useGreeting();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void load();
  }, [load]);
  const tutor = v4Tutor(user?.characterId);
  const name = getCharacter(tutor).name;

  const choose = async (id: TripoTutor) => {
    if (!user || busy || id === tutor) return;
    hello(id);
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
      <div className="relative h-[210px] overflow-hidden bg-sky-soft">
        <img src={tutorArt(tutor, "wave_half")} alt={sx.tutors.chosen(name)} width={260} height={250} className="v4s-float absolute bottom-0 left-1/2 h-[210px] w-auto -translate-x-1/2" />
      </div>
      <div className="px-5 pt-4 pb-4">
        <h2 className="m-0 text-[19px] font-black">{sx.tutors.askAny}</h2>
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-2.5 p-0">
          {sx.tutors.chips.map((c) => (
            <li key={c}>
              <Link href={`/tutors/ask?q=${encodeURIComponent(c)}`} className="v4-press ui-ring flex min-h-tap items-center rounded-[14px] border-2 border-edge bg-card px-3.5 text-[14px] font-black text-ink no-underline shadow-[0_3px_0_var(--color-edge)]">
                {c}
              </Link>
            </li>
          ))}
        </ul>
        <h2 id="tutor-pick" className="m-0 mt-5 text-[19px] font-black">
          {sx.tutors.yours}
        </h2>
        <div role="radiogroup" aria-labelledby="tutor-pick" className="mt-3 grid grid-cols-3 gap-2.5">
          {ORDER.filter((id) => (TRIPO as readonly string[]).includes(id)).map((id) => {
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
            {sx.tutors.ask(name)}
          </MainButton>
        </div>
      </div>
    </div>
  );
}

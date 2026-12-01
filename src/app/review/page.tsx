"use client";
// "Takrorlash" (design v4 Review): back · title, the tutor's bubble ("Bu 3 ta savolda adashgansan…"), the missed
// questions (what you said · the right answer) and the amber "Takrorlashni boshlash" → a quick review practice of the
// first item's skill. The queue is filled by practice on a 2nd miss (src/lib/client/progress.ts, device-local STUB).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MainButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { ScreenHeader } from "@/components/ui/v4";
import { TutorSays } from "@/components/screens/Frame";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { getReviewQueue, type ReviewItem } from "@/lib/client/progress";
import { uzDecimal } from "@/lib/format/uzNum";
import { sx } from "@/i18n/uz-screens";

export default function ReviewPage() {
  const router = useRouter();
  const { user, load } = useMe();
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  useEffect(() => {
    void load();
    setItems(getReviewQueue());
  }, [load]);
  const tutor = v4Tutor(user?.characterId);
  const list = items ?? [];

  return (
    <main className="v4s-screen mx-auto w-full max-w-[640px]" data-testid="review">
      <ScreenHeader title={sx.review.title} back={() => (history.length > 1 ? router.back() : router.push("/profile"))} className="sticky top-0 z-20 bg-ground" />
      <div className="v4s-body">
        <TutorSays face={tutorArt(tutor, "idle_face")} name={getCharacter(tutor).name} size={60}>
          {items && (list.length ? sx.review.intro(list.length) : sx.review.empty)}
        </TutorSays>
        <ul className="m-0 mt-6 flex list-none flex-col gap-3 p-0">
          {list.map((it) => (
            <li key={it.at} className="v4s-card flex items-center gap-3.5 px-4 py-3.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-wrong-soft text-wrong-ink" aria-hidden>
                <Icon name="back" size={18} strokeWidth={3} />
              </span>
              <span className="min-w-0">
                <b className="block truncate text-[17px] font-black">{uzDecimal(it.q.replace(/\s*=\s*\?$/, ""))}</b>
                <span className="block text-[13px] font-extrabold text-wrong-ink">{sx.review.said(uzDecimal(it.given || "—"), uzDecimal(it.answer))}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {list.length > 0 && (
        <footer className="v4s-foot plain">
          <MainButton tone="amber" icon={<Icon name="target" size={20} />} href={`/practice/${list[0].skillId}?mode=review`} data-testid="review-start">
            {sx.review.start}
          </MainButton>
        </footer>
      )}
    </main>
  );
}

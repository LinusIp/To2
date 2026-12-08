"use client";
// The soft, skippable "Yutuqlaringni saqlaymizmi? Profil yarat" card on the lesson-end screen (owner decision 8 Dec 2026).
// Only for a guest, only while accounts are on (an email provider is set), from the first finished lesson on, at most 3 times, never again within 3 days of "Keyinroq", never
// inside a lesson. It is a card with a blue button, so the screen's ONE green main button stays the lesson's own.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMe } from "@/lib/client/me";
import { accountsOn, markSaveAskShown, shouldAskToSave, snoozeSaveAsk } from "@/lib/client/auth";
import { ax } from "@/i18n/uz-auth";

export default function SaveCard({ next }: { next: string }) {
  const { user, account, loaded, load } = useMe();
  const [show, setShow] = useState(false);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!loaded || !user || !shouldAskToSave(!account)) return;
    let live = true;
    // no email provider (production) → accounts are off: don't invite to something that can't work
    void accountsOn().then((on) => {
      if (!live || !on) return;
      setShow(true);
      markSaveAskShown();
    });
    return () => {
      live = false;
    };
  }, [loaded, user, account]);
  if (!show) return null;
  return (
    <section className="v4s-card mb-4 px-4 py-3.5 text-left" aria-labelledby="save-card-title" data-testid="save-card">
      <h2 id="save-card-title" className="m-0 text-[17px] leading-snug font-black text-ink">
        {ax.save.title}
      </h2>
      <p className="m-0 mt-1 text-[14px] leading-snug font-bold text-ink-2">{ax.save.text}</p>
      <div className="mt-3 flex items-center gap-3">
        <Link href={`/profil-yarat?next=${encodeURIComponent(next)}`} onClick={() => snoozeSaveAsk()} className="v2-main blue ui-ring ui-hover no-underline w-auto! flex-1 px-5" data-testid="save-card-create">
          <span>{ax.save.cta}</span>
        </Link>
        <button
          type="button"
          className="v2-ghost text ui-ring min-h-tap px-3"
          onClick={() => {
            snoozeSaveAsk();
            setShow(false);
          }}
          data-testid="save-card-later"
        >
          {ax.save.later}
        </button>
      </div>
    </section>
  );
}

"use client";
// "Ustozingni tanla" (Buddy UI v2, docs/mockups/v2/11-ustoz-tanlash.png): back · title, then the TutorPicker
// (3D hero on the grass block, playable tutors, "Tez orada" lock tiles). Choosing saves at once (PATCH /api/user).
import { useEffect, useState } from "react";
import { t } from "@/i18n/uz";
import { ScreenTop } from "@/components/ui/AppShell";
import { Hint } from "@/components/ui/Hint";
import TutorPicker from "@/components/characters/TutorPicker";
import { getCharacter, type CharacterId } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import type { PublicUser } from "@/lib/server/repo";
import { toast } from "@/components/ui/Toast";
import { ui } from "@/i18n/uz-ui";

export default function TutorsPage() {
  const { user, load, setUser } = useMe();
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    void load();
  }, [load]);
  const value = getCharacter(user?.characterId).id;

  const choose = async (id: CharacterId) => {
    setErr(null);
    if (!user) return;
    setUser({ ...user, characterId: id });
    const r = await fetch("/api/user", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ characterId: id }) });
    const j = (await r.json()) as { error?: string; user?: PublicUser };
    if (!r.ok || !j.user) {
      setErr(j.error ?? t.common.error);
      setUser(user);
    } else {
      setUser(j.user);
      toast(ui.tutorSaved(getCharacter(id).name), "success");
      void import("@/components/characters/glbTutor").then((m) => m.preloadGlb(id));
    }
  };

  return (
    <>
      <ScreenTop title={ui.v2.chooseTutor} back="/home" />
      <div className="px-gutter pb-section md:px-2">
        {err && (
          <Hint tone="soft" role="alert" className="mb-3">
            {err}
          </Hint>
        )}
        <TutorPicker value={value} onChange={(id) => void choose(id)} xp={user?.xp ?? 0} streak={user?.streak ?? 0} />
      </div>
    </>
  );
}

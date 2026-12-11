"use client";
// After "Google bilan davom etish": the server already logged this device in (and merged a guest) or created the account
// (the guest became it). Say hello and go on to ?next= (a same-site path; default /home) — no extra tap, so the onboarding
// lands straight in the first lesson. ?new=1 = a new account ("Profil tayyor"), ?xp= = XP merged from this device's guest.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMe } from "@/lib/client/me";
import { afterLogin } from "@/components/auth/Login";
import { safeNext } from "@/lib/auth/next";
import { toast } from "@/components/ui/Toast";
import { ax } from "@/i18n/uz-auth";

export default function Page() {
  const router = useRouter();
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const xp = Number(q.get("xp")) || 0;
    const next = safeNext(q.get("next"));
    const fresh = q.get("new") === "1";
    void useMe
      .getState()
      .load(true)
      .then(async (u) => {
        if (fresh) toast(ax.google.newWelcome(u?.nickname ?? ""), "success", 2600, { sub: ax.google.newSub });
        else await afterLogin(u?.nickname ?? "", xp);
      })
      .then(() => router.replace(next));
  }, [router]);
  return <main className="v4s-screen" aria-busy="true" />;
}

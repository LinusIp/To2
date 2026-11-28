"use client";
import Link from "next/link";
import { useEffect } from "react";
import { t } from "@/i18n/uz";
import { useMe } from "@/lib/client/me";
import { ArrowIcon } from "@/components/ui/icons";
import { ui } from "@/i18n/uz-ui";

/** Splash buttons: "Boshlash" (new) / "Davom etish" (returning) + "Kirish". */
export default function SplashCta() {
  const { user, load } = useMe();
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <Link href={user ? "/home" : "/onboarding"} className="btn btn-primary w-full text-[18px]">
        <ArrowIcon size={22} /> {user ? t.splash.cont : ui.v2.start}
      </Link>
      <Link href={user ? "/home" : "/onboarding"} className="px-4 py-2 text-[16px] font-extrabold text-ink underline underline-offset-4">
        {user ? `${user.nickname} · ${t.common.grade(user.grade)}` : ui.v2.haveAccount}
      </Link>
    </div>
  );
}

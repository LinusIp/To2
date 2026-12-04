"use client";
// The games (O'yinlar) were removed when Buddy refocused on the tutor (chore/focus-core-tutor). Old links — the
// installed Android app, bookmarks, notifications — land here and go home instead of a 404.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";

export default function GamesGone() {
  const router = useRouter();
  useEffect(() => router.replace("/home"), [router]);
  return <div className="p-8 text-center font-extrabold text-mut">{t.common.loading}</div>;
}

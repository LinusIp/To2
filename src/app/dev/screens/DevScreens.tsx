"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AIErrorScreen, AllDoneScreen, LessonLoading, OfflineScreen, UpdateScreen } from "@/components/screens/System";
import ReportSheet from "@/components/screens/ReportSheet";
import { sx } from "@/i18n/uz-screens";

const NAMES = ["Loading", "Report", "Offline", "AIError", "AllDone", "Update"] as const;

export default function DevScreens() {
  const [s, setS] = useState<string | null>(null);
  useEffect(() => setS(new URLSearchParams(window.location.search).get("s")), []);
  const noop = () => {};
  switch (s) {
    case "Loading":
      return <LessonLoading tutorId="ziyo" progress={62} />;
    case "Report":
      return (
        <main className="relative min-h-dvh bg-ground-2">
          <img src="/ui/class_ziyo.webp" alt="" className="absolute inset-x-0 top-0 h-[504px] w-full object-cover object-top" />
          <ReportSheet open onClose={noop} target={{ kind: "lesson", skillId: "mult-basic", answer: "Doskaga qara: uchta guruh, har birida beshtadan kubik bor.", source: "lesson" }} />
        </main>
      );
    case "Offline":
      return <OfflineScreen />;
    case "AIError":
      return <AIErrorScreen tutorId="ziyo" speak={{ label: sx.system.aiSpeak, onClick: noop }} type={{ label: sx.system.aiType, onClick: noop }} />;
    case "AllDone":
      return <AllDoneScreen tutorId="ziyo" />;
    case "Update":
      return <UpdateScreen tutorId="ziyo" update={{ label: sx.system.update, onClick: noop }} />;
    default:
      return (
        <main className="p-6">
          <h1 className="text-h2 font-black">/dev/screens</h1>
          <ul>
            {NAMES.map((n) => (
              <li key={n}>
                <Link href={`/dev/screens?s=${n}`} onClick={() => setS(n)} className="ui-ring inline-flex min-h-tap items-center text-brand underline">
                  {n}
                </Link>
              </li>
            ))}
          </ul>
        </main>
      );
  }
}

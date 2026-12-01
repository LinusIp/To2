"use client";
// /diagnostic — the re-check ("Qayta tekshiruv", from Sozlamalar / an empty path on Dunyo): the same v4 placement test
// as onboarding (src/components/screens/PlacementQuiz.tsx). When it ends the roadmap is rebuilt and Dunyo opens.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import PlacementQuiz from "@/components/screens/PlacementQuiz";
import { useMe } from "@/lib/client/me";

export default function Diagnostic() {
  const router = useRouter();
  const { load } = useMe();
  useEffect(() => {
    void load().then((u) => {
      if (!u) router.replace("/onboarding");
    });
  }, [load, router]);
  return (
    <PlacementQuiz
      onExit={() => (history.length > 1 ? router.back() : router.replace("/home"))}
      onDone={() => {
        void load(true).then(() => router.replace("/home"));
      }}
    />
  );
}

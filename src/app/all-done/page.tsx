"use client";
// "Bugungi reja bajarildi" (design v4 AllDone): shown after the streak screen when today's plan is done.
import { useEffect } from "react";
import { AllDoneScreen } from "@/components/screens/System";
import { useMe } from "@/lib/client/me";

export default function AllDonePage() {
  const { user, load } = useMe();
  useEffect(() => {
    void load();
  }, [load]);
  return <AllDoneScreen tutorId={user?.characterId} />;
}

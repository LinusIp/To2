"use client";
// After "Google bilan kirish": the server already logged this device in (and merged a guest); say hello and go home.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMe } from "@/lib/client/me";
import { afterLogin } from "@/components/auth/Login";

export default function Page() {
  const router = useRouter();
  useEffect(() => {
    const xp = Number(new URLSearchParams(window.location.search).get("xp")) || 0;
    void useMe
      .getState()
      .load(true)
      .then((u) => afterLogin(u?.nickname ?? "", xp))
      .then(() => router.replace("/home"));
  }, [router]);
  return <main className="v4s-screen" aria-busy="true" />;
}

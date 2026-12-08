"use client";
// The "Emailni tasdiqlash" link (/email-tasdiqlash?t=…): confirms the address once, then offers the way home.
import { useEffect, useState } from "react";
import { MainButton } from "@/components/ui/Button";
import { authCall } from "@/lib/client/auth";
import { ax } from "@/i18n/uz-auth";

export default function Page() {
  const [state, setState] = useState<"working" | "ok" | "bad">("working");
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    if (!t) return setState("bad");
    void authCall("/api/auth/verify", { token: t }).then((r) => setState(r.ok ? "ok" : "bad"));
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-[460px] flex-col justify-center px-6 text-center" data-testid="verify">
      <h1 className="m-0 text-[24px] font-black">{ax.verify.title}</h1>
      <p role="status" className="m-0 mt-3 text-[16px] font-bold text-ink-2">
        {state === "working" ? ax.verify.working : state === "ok" ? ax.verify.ok : ax.verify.bad}
      </p>
      <MainButton className="mt-8" href="/home">
        {ax.done.cta}
      </MainButton>
    </main>
  );
}

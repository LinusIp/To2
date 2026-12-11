"use client";
// DEV ONLY: stands in for Google's account picker when no GOOGLE_CLIENT_ID is set on the dev server (src/lib/auth/google.ts).
// In a production build /api/auth/google/start never sends anyone here, and the callback refuses "mock:" codes.
import { useEffect, useState } from "react";
import { MainButton } from "@/components/ui/Button";
import { TextField } from "@/components/auth/Fields";

export default function Page() {
  const [email, setEmail] = useState("test.bola@gmail.com");
  const [name, setName] = useState("Aziz Karimov");
  const [ready, setReady] = useState(false); // hydrated (e2e waits for it before typing)
  useEffect(() => setReady(true), []);
  const go = () => {
    const state = new URLSearchParams(window.location.search).get("state") ?? "";
    // "mock:<email>|<name>": the name stands in for Google's `name` claim (src/lib/auth/google.ts)
    window.location.assign(`/api/auth/google/callback?state=${encodeURIComponent(state)}&code=${encodeURIComponent(`mock:${email.trim()}|${name.trim()}`)}`);
  };
  return (
    <main className="mx-auto max-w-[420px] px-4 py-10" data-testid="google-mock" data-ready={ready ? "1" : undefined}>
      <h1 className="text-[22px] font-black">Google (dev mock)</h1>
      <p className="text-[14px] font-bold text-mut">Faqat dev serverda. Haqiqiy Google uchun GOOGLE_CLIENT_ID va GOOGLE_CLIENT_SECRET kerak.</p>
      <TextField label="Google email" type="email" value={email} onChange={setEmail} testId="google-mock-email" />
      <TextField label="Google ism" value={name} onChange={setName} testId="google-mock-name" />
      <MainButton className="mt-4" onClick={go} data-testid="google-mock-continue">
        Davom etish
      </MainButton>
    </main>
  );
}

// "Profil yaratish" — Duolingo-style sign-up (src/components/auth/CreateProfile.tsx).
import { Suspense } from "react";
import CreateProfile from "@/components/auth/CreateProfile";

export default function Page() {
  return (
    <Suspense fallback={<main className="v4s-screen" />}>
      <CreateProfile />
    </Suspense>
  );
}

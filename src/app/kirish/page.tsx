// "Kirish" — log in with Google or email + password (src/components/auth/Login.tsx).
import { Suspense } from "react";
import Login from "@/components/auth/Login";

export default function Page() {
  return (
    <Suspense fallback={<main className="v4s-screen" />}>
      <Login />
    </Suspense>
  );
}

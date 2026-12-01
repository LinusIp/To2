// Onboarding (design v4, canvas page "onboard"): the steps live in src/components/screens/Onboarding.tsx.
import { Suspense } from "react";
import Onboarding from "@/components/screens/Onboarding";

export default function OnboardingPage() {
  return (
    <Suspense fallback={<main className="v4s-screen" />}>
      <Onboarding />
    </Suspense>
  );
}

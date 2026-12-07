// /dev/speaking — test bench for the speaking tutor's animations (dev only; 404 in production builds).
import { notFound } from "next/navigation";
import DevSpeaking from "./DevSpeaking";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevSpeaking />;
}

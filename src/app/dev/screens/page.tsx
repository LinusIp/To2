// /dev/screens?s=<Screen> — the v4 screens that only appear in a state (Loading, Report, Offline, AIError, AllDone,
// Update), shown on their own for screenshots and review (dev only; 404 in production builds).
import { notFound } from "next/navigation";
import DevScreens from "./DevScreens";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevScreens />;
}

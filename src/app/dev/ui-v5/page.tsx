// /dev/ui-v5 — the Buddy v5 "Playful Bento" shared look on one page: tokens + every shared component in its states, at
// phone width (dev only; 404 in production builds). Screen sessions build the six v5 screens from what is shown here.
import { notFound } from "next/navigation";
import DevUiV5 from "./DevUiV5";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevUiV5 />;
}

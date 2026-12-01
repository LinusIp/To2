// /dev/stage — the v4 classroom stage bench (dev only; 404 in production builds): pick a tutor, run a
// short scripted demo (say → walk to the board → write "1/2 + 1/3" → push in → reset), toggle calm mode.
import { notFound } from "next/navigation";
import DevStage from "./DevStage";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevStage />;
}

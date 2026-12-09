// /dev/ui-v5/match — proof that the shared v5 layer reproduces the mockups 1:1 (docs/design/buddy-v5/README.md, "Match
// the mockups exactly"). Two 390 × 844 frames, ?f=dunyo | darslar, built ONLY from the shared components and placed with
// the mockup's own positions, so scripts/ui-v5-match.cjs can shoot mockup | app side by side and pixel-diff them.
// Dev only (404 in production builds). Not a screen: the screen sessions build /home and /fan/* from these parts.
import { notFound } from "next/navigation";
import Match from "./Match";

export default async function Page({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { f } = await searchParams;
  return <Match frame={f === "darslar" ? "darslar" : "dunyo"} />;
}

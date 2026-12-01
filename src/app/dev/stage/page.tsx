// /dev/stage — the v4 classroom stage bench (dev only; 404 in production builds): pick a tutor, run a
// short scripted demo (say → walk to the board → write "1/2 + 1/3" → push in → reset), toggle calm mode.
// /dev/stage?proto=1 — the prototype's own lesson (3 × 5) on the real v4 lesson screen, for side-by-sides with
// docs/design/buddy-design-v4/prototype/index.html (scripts/proto-compare.mjs).
import { notFound } from "next/navigation";
import DevStage from "./DevStage";
import StageLesson from "@/components/lesson/stage/StageLesson";
import { PROTO_SCRIPT } from "./protoScript";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  if (sp.proto) return <StageLesson script={PROTO_SCRIPT} skillId={PROTO_SCRIPT.skillId} backHref="/dev/stage" speed={Math.min(4, Math.max(1, Number(sp.speed) || 1))} />;
  return <DevStage />;
}

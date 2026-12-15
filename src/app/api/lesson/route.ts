// POST /api/lesson {skillId, finished}
//   finished:false → a bundled lesson was opened: a lesson row (generated lessons get theirs from /api/tutor)
//   finished:true  → close the lesson row and give the completion bonus (once per opened lesson)
import { z } from "zod";
import { bad, json, userIdFor } from "@/lib/server/session";
import { getSkill, isTopicSkill } from "@/data/skills";
import { addXp, bumpMastery, finishLessonRow, startLessonRow } from "@/lib/server/repo";

const Body = z.object({ skillId: z.string().max(128), finished: z.boolean() });
const BONUS = 20;

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("So'rov noto'g'ri");
  const { skillId, finished } = b.data;
  const userId = await userIdFor(req);
  if (!userId || isTopicSkill(skillId) || !getSkill(skillId)) return json({ ok: true, xp: 0 });
  if (!finished) {
    await startLessonRow(userId, skillId);
    return json({ ok: true, xp: 0 });
  }
  const first = await finishLessonRow(userId, skillId);
  if (first) {
    await addXp(userId, BONUS);
    await bumpMastery(userId, skillId);
  }
  return json({ ok: true, xp: first ? BONUS : 0 });
}

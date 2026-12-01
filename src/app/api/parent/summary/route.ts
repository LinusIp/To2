// GET /api/parent/summary → the parent dashboard (ParentDash): week minutes, streak, skills mastered/weak, recent days,
// the weakest skill for the tutor's tip. Needs an unlocked parent session (PIN). No personal data beyond the nickname.
import { progressDb } from "@/lib/progress/d1";
import { parentSummary } from "@/lib/progress/server";
import { parentUnlocked } from "@/lib/progress/parentSession";
import { bad, json, userIdFor } from "@/lib/server/session";

export async function GET(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return bad("Foydalanuvchi topilmadi", 401);
  if (!(await parentUnlocked(req, uid))) return bad("PIN kerak", 403);
  const summary = await parentSummary(await progressDb(), uid, Date.now());
  if (!summary) return bad("Foydalanuvchi topilmadi", 404);
  return json({ summary });
}

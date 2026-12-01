// POST /api/progress/goal-shown → GoalDone ("Kunlik maqsad bajarildi") was shown today; snapshot.today.goalShown = true.
import { progressDb } from "@/lib/progress/d1";
import { markGoalShown } from "@/lib/progress/server";
import { json, userIdFor } from "@/lib/server/session";

export async function POST(req: Request) {
  const uid = await userIdFor(req);
  if (uid) await markGoalShown(await progressDb(), uid, Date.now());
  return json({ ok: true });
}

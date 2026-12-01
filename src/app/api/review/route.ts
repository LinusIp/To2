// GET /api/review → the review queue ("Xatolarni takrorlash"): items due by the end of today + counts.
import { progressDb } from "@/lib/progress/d1";
import { listReview } from "@/lib/progress/server";
import { json, userIdFor } from "@/lib/server/session";

export async function GET(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return json({ review: { today: [], dueToday: 0, later: 0, nextDueAt: null } });
  return json({ review: await listReview(await progressDb(), uid, Date.now()) });
}

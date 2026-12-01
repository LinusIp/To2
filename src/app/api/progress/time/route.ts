// POST /api/progress/time {ms, key?} → add active learning time to today (lesson/practice/game screens ping it).
// One ping adds ≤ 10 min and a day ≤ 4 h (src/lib/progress/activity.ts); a repeated key is ignored.
import { TimeBody } from "@/lib/progress/types";
import { progressDb } from "@/lib/progress/d1";
import { noteActivity } from "@/lib/progress/server";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";

export async function POST(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return json({ ok: false });
  if (!(await rateLimit(`time:${clientKey(req, uid)}`, 30))) return bad("Juda ko'p so'rov", 429);
  const b = TimeBody.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("So'rov noto'g'ri");
  const progress = await noteActivity(await progressDb(), uid, { ms: b.data.ms, key: b.data.key ? `t:${b.data.key}` : undefined }, Date.now());
  return json({ ok: true, progress });
}

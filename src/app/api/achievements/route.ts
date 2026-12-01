// GET /api/achievements → badge catalogue with progress + unlock dates.
// POST /api/achievements {event:"race-win"} | {event:"tower", floors} → game counters → newly unlocked badges.
// POST /api/achievements {event:"seen", ids?} → the learner saw these new badges (all unseen when ids is empty).
import { BADGE_IDS, type BadgeId } from "@/lib/progress/achievements";
import { GameEventBody } from "@/lib/progress/types";
import { progressDb } from "@/lib/progress/d1";
import { getBadges, markBadgesSeen, noteGame } from "@/lib/progress/server";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";

export async function GET(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return json({ badges: null });
  return json({ badges: await getBadges(await progressDb(), uid, Date.now()) });
}

export async function POST(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return json({ newBadges: [] });
  if (!(await rateLimit(`badges:${clientKey(req, uid)}`, 20))) return bad("Juda ko'p so'rov", 429);
  const b = GameEventBody.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("So'rov noto'g'ri");
  const db = await progressDb();
  const now = Date.now();
  if (b.data.event === "seen") {
    const ids = b.data.ids.filter((x): x is BadgeId => (BADGE_IDS as readonly string[]).includes(x));
    await markBadgesSeen(db, uid, ids, now);
    return json({ ok: true, newBadges: [] });
  }
  const newBadges = await noteGame(db, uid, b.data.event === "race-win" ? { kind: "race-win" } : { kind: "tower", floors: b.data.floors }, now);
  return json({ ok: true, newBadges });
}

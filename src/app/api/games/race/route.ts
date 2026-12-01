// GET/POST /api/games/race — Tezkor hisob: the learner's race record (best time, wins, stars) in the D1 kv_store
// (never KV: 1,000 writes/day), and the finish line, which pays the race XP once:
// 10 + 2 per right answer + 5 for a win + 5 for a new record (×2 when Tezkor hisob is today's "Kun o'yini").
import { RaceFinishBody, settleRace, type RaceRecord } from "@/lib/games/raceRecord";
import { dailyMultiplier } from "@/lib/games/hub";
import { bad, json, rateLimit, userIdFor } from "@/lib/server/session";
import { storeGetJson, storePut } from "@/lib/server/store";
import { addXp } from "@/lib/server/repo";

const key = (uid: string) => `games:race:${uid}`;

export async function GET(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return json({ record: null });
  return json({ record: await storeGetJson<RaceRecord>(key(uid)) });
}

export async function POST(req: Request) {
  const b = RaceFinishBody.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("So'rov noto'g'ri");
  const uid = await userIdFor(req);
  const s = settleRace(uid ? await storeGetJson<RaceRecord>(key(uid)) : null, b.data, dailyMultiplier("speed"));
  if (!uid) return json({ ...s, xp: 0, saved: false });
  // a race takes ≥ 6 s; more than 6 finishes a minute is not racing
  if (!(await rateLimit(`race:${uid}`, 6))) return json({ error: "Biroz kuting" }, { status: 429 });
  const saved = await storePut(key(uid), JSON.stringify(s.rec));
  if (s.xp > 0) await addXp(uid, s.xp, { key: b.data.raceId ? `race:${b.data.raceId}` : undefined });
  return json({ ...s, saved });
}

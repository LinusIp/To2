// GET /api/progress → the v4 progress snapshot (goal + today, streak + best + week, settings, badges, placement).
// PATCH /api/progress {goalId?, reminder?, avatarColor?, withParent?} → saved settings.
// Guests without a profile get { snapshot: null } (the screens show their local defaults).
import { SettingsPatch } from "@/lib/progress/types";
import { progressDb } from "@/lib/progress/d1";
import { snapshot, updateSettings } from "@/lib/progress/server";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";
import { getUser } from "@/lib/server/repo";

export async function GET(req: Request) {
  const user = await getUser(await userIdFor(req));
  if (!user) return json({ snapshot: null });
  return json({ snapshot: await snapshot(await progressDb(), user.id, Date.now()) });
}

export async function PATCH(req: Request) {
  const user = await getUser(await userIdFor(req));
  if (!user) return bad("Foydalanuvchi topilmadi", 401);
  if (!(await rateLimit(`progress:${clientKey(req, user.id)}`, 30))) return bad("Juda ko'p so'rov", 429);
  const b = SettingsPatch.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("Ma'lumotlar noto'g'ri");
  return json({ settings: await updateSettings(await progressDb(), user.id, b.data, Date.now()) });
}

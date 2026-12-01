// POST /api/parent/unlock {pin} → ok (opens the parent panel for 15 min) | wrong (+ tries left / lock) | locked | no-pin.
// After 5 wrong PINs the panel locks for 1 min, then 5, 15, 60 min (src/lib/progress/pin.ts).
import { PinBody, type UnlockResult } from "@/lib/progress/types";
import { progressDb } from "@/lib/progress/d1";
import { tryPin } from "@/lib/progress/server";
import { openParentSession } from "@/lib/progress/parentSession";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";

export async function POST(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return bad("Foydalanuvchi topilmadi", 401);
  if (!(await rateLimit(`pin:${clientKey(req, uid)}`, 10))) return bad("Juda ko'p urinish", 429);
  const b = PinBody.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("PIN 4 ta raqam bo'lishi kerak");
  const r = await tryPin(await progressDb(), uid, b.data.pin, Date.now());
  let out: UnlockResult;
  if (r.result === "ok") return json({ result: "ok" } satisfies UnlockResult, { cookie: await openParentSession(req, uid) });
  if (r.result === "wrong") out = { result: "wrong", triesLeft: r.triesLeft, lockedUntil: r.lockedUntil };
  else if (r.result === "locked") out = { result: "locked", lockedUntil: r.lockedUntil };
  else out = { result: "no-pin" };
  return json(out, { status: r.result === "no-pin" ? 404 : r.result === "locked" ? 423 : 403 });
}

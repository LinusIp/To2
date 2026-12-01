// GET  /api/parent/pin → { hasPin, locked, lockedUntil, triesLeft, unlocked }
// POST /api/parent/pin {pin, currentPin?} → set the PIN (first time) or change it (needs the current PIN, same lockout).
// The PIN is stored only as a salted PBKDF2 hash (src/lib/progress/pin.ts).
import { SetPinBody, type PinStatus } from "@/lib/progress/types";
import { progressDb } from "@/lib/progress/d1";
import { pinStatus, setPin } from "@/lib/progress/server";
import { openParentSession, parentUnlocked } from "@/lib/progress/parentSession";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";

export async function GET(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return bad("Foydalanuvchi topilmadi", 401);
  const s = await pinStatus(await progressDb(), uid, Date.now());
  const out: PinStatus = { ...s, unlocked: s.hasPin && (await parentUnlocked(req, uid)) };
  return json(out);
}

export async function POST(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return bad("Foydalanuvchi topilmadi", 401);
  if (!(await rateLimit(`pin:${clientKey(req, uid)}`, 10))) return bad("Juda ko'p urinish", 429);
  const b = SetPinBody.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("PIN 4 ta raqam bo'lishi kerak");
  const r = await setPin(await progressDb(), uid, b.data.pin, Date.now(), b.data.currentPin);
  if (!r.ok) return json(r, { status: r.reason === "locked" ? 423 : r.reason === "bad-pin" ? 400 : 403 });
  // setting the PIN is done by the parent: the panel opens right away
  return json({ ok: true }, { cookie: await openParentSession(req, uid) });
}

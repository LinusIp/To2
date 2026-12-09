// DELETE /api/auth/account — { confirm: true }. Deletes the logged-in account and everything about it, on every device
// (in the app: Sozlamalar → Hisob; on the web: /hisobni-ochirish). Only a hashed audit line stays (src/lib/auth/accounts.ts).
import { z } from "zod";
import { currentSession, json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { deleteAccount, getAccount } from "@/lib/auth/accounts";
import { fail, readJson, refuseCrossSite } from "@/lib/auth/http";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ confirm: z.literal(true), from: z.enum(["app", "web"]).optional() });

export async function DELETE(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("confirm", ax.errors.generic);
  const cur = await currentSession(req);
  const db = await authDb();
  if (!cur || !(await getAccount(db, cur.userId))) return fail("not-logged-in", ax.errors.notLoggedIn, 401);
  await deleteAccount(db, cur.userId, parsed.data.from === "web" ? "web" : "user");
  return json({ ok: true }, { cookie: "to2_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" });
}

// POST /api/auth/verify — { token } from the "Emailni tasdiqlash" link.
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { verifyEmail } from "@/lib/auth/accounts";
import { fail, readJson, refuseCrossSite } from "@/lib/auth/http";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ token: z.string() });

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-token", ax.verify.bad);
  const r = await verifyEmail(await authDb(), parsed.data.token);
  return r === "ok" ? json({ ok: true }) : fail("bad-token", ax.verify.bad);
}

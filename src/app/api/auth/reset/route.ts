// POST /api/auth/reset — { token, password } from the reset link. Every device is logged out; this one is not logged in
// automatically (the learner logs in with the new password, which also merges a guest on this device if there is one).
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { passwordProblem } from "@/lib/auth/crypto";
import { resetPassword } from "@/lib/auth/accounts";
import { fail, ipOf, readJson, refuseCrossSite, throttled } from "@/lib/auth/http";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ token: z.string(), password: z.string() });

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-body", ax.errors.generic);
  const pw = passwordProblem(parsed.data.password);
  if (pw) return fail(`password-${pw}`, pw === "short" ? ax.errors.passwordShort : ax.errors.passwordLong);
  const limited = await throttled([["resetIp", ipOf(req)]]);
  if (limited) return limited;
  const userId = await resetPassword(await authDb(), parsed.data.token, parsed.data.password);
  if (!userId) return fail("bad-token", ax.forgot.bad, 400);
  return json({ ok: true });
}

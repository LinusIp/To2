// POST /api/auth/forgot — { email } → a reset link by email (1 hour, single use). Always the same answer, so it can't tell
// whether an email has an account — except when a real send fails (502), which only an outage can cause.
// 503 when production has no email provider. Limits: 3 / hour per email, 10 / hour per IP.
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { normalizeEmail } from "@/lib/auth/crypto";
import { requestPasswordReset } from "@/lib/auth/accounts";
import { emailFailed, fail, ipOf, originOf, readJson, refuseCrossSite, refuseWithoutEmail, throttled } from "@/lib/auth/http";
import { sendResetEmail } from "@/lib/auth/flow";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ email: z.string() });

export async function POST(req: Request) {
  const refused = refuseCrossSite(req) ?? refuseWithoutEmail();
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  const email = parsed.success ? normalizeEmail(parsed.data.email) : null;
  if (!email) return fail("email", ax.errors.email);
  const limited = await throttled([
    ["resetIp", ipOf(req)],
    ["resetEmail", email],
  ]);
  if (limited) return limited;
  const r = await requestPasswordReset(await authDb(), email);
  if (r && !(await sendResetEmail({ to: email, name: r.account.display_name, token: r.token, origin: originOf(req) })).ok) return emailFailed();
  return json({ ok: true });
}

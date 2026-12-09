// GET /api/auth/config — what the sign-up / log-in screens may offer.
//   google: real | mock (dev server, no client id) | off
//   email:  real | mock (dev server: links at /dev/mail) | off (production without a provider → accounts are "tez orada")
import { json } from "@/lib/server/session";
import { googleMode } from "@/lib/auth/google";
import { emailMode } from "@/lib/auth/email/sender";
import { authEnv } from "@/lib/auth/http";

export async function GET() {
  const env = authEnv();
  return json({ google: googleMode(env), email: emailMode(env) });
}

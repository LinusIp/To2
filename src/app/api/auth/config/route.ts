// GET /api/auth/config — what the sign-up / log-in screens may offer.
//   google: real | mock (dev server, no client id) | off (no client id in production, or a host other than GOOGLE_HOSTS)
//   email:  real | mock (dev server: links at /dev/mail) | off (production without a provider, or EMAIL_ACCOUNTS false)
// Accounts are Google-only for now (src/config/auth.ts): email is "off" until an email provider is set and the flag flips.
import { json } from "@/lib/server/session";
import { googleModeFor } from "@/lib/auth/google";
import { emailMode } from "@/lib/auth/email/sender";
import { authEnv } from "@/lib/auth/http";
import { EMAIL_ACCOUNTS } from "@/config/auth";

export async function GET(req: Request) {
  const env = authEnv();
  return json({ google: googleModeFor(env, req), email: EMAIL_ACCOUNTS ? emailMode(env) : "off" });
}

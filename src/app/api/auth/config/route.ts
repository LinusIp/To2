// GET /api/auth/config — what the sign-up / log-in screens may offer. google: real | mock (dev server, no client id) | off.
import { json } from "@/lib/server/session";
import { googleMode } from "@/lib/auth/google";
import { authEnv } from "@/lib/auth/http";

export async function GET() {
  return json({ google: googleMode(authEnv()) });
}

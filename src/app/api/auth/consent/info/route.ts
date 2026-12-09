// POST /api/auth/consent/info — { token } → what the parent's page shows: the child's name and age, or why the link is dead.
// POST (not GET) so the token stays out of URLs in logs; the parent's page reads it from its own address.
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { consentForToken } from "@/lib/auth/accounts";
import { ageFromBirthYear } from "@/lib/auth/consent";
import { readJson, refuseCrossSite } from "@/lib/auth/http";

const Body = z.object({ token: z.string() });

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return json({ state: "missing" });
  const { state, account } = await consentForToken(await authDb(), parsed.data.token);
  if (state !== "ok" || !account) return json({ state });
  return json({ state, child: { name: account.display_name, age: ageFromBirthYear(account.birth_year) } });
}

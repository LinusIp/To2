// Runs before every page and API route (vinext supports Next 16's proxy.ts). One job: one address for the site.
// www.buddyapp.uz → https://buddyapp.uz and http://buddyapp.uz → https, 301, same path and query (src/lib/server/canonical.ts),
// so Google sign-in only ever starts and returns on https://buddyapp.uz. Every other host passes through untouched.
import { canonicalRedirect } from "@/lib/server/canonical";

export function proxy(req: Request): Response | undefined {
  const to = canonicalRedirect(req.url);
  return to ? Response.redirect(to, 301) : undefined;
}

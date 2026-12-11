// www.buddyapp.uz → buddyapp.uz (src/proxy.ts). Pure, so it is unit-tested without a server.
import { CANONICAL_REDIRECTS } from "@/config/auth";

/** The URL to send this request to (https, the canonical host, same path + query), or null when it is already fine. */
export function canonicalRedirect(url: string): string | null {
  const u = new URL(url);
  const host = CANONICAL_REDIRECTS[u.hostname.toLowerCase()];
  if (!host) return null;
  return `https://${host}${u.pathname}${u.search}`;
}

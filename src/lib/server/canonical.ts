// One address for the site (src/proxy.ts): www.buddyapp.uz → buddyapp.uz, and plain http on buddyapp.uz → https, so Google
// sign-in always starts and returns on https://buddyapp.uz (its redirect URI is built from the request origin and must match
// the one registered with Google exactly). Pure, so it is unit-tested without a server.
import { CANONICAL_REDIRECTS, GOOGLE_HOSTS } from "@/config/auth";

/** The URL to send this request to (https, the canonical host, same path + query), or null when it is already fine. */
export function canonicalRedirect(url: string): string | null {
  const u = new URL(url);
  const h = u.hostname.toLowerCase();
  const host = CANONICAL_REDIRECTS[h] ?? (u.protocol === "http:" && GOOGLE_HOSTS.includes(h) ? h : null);
  if (!host) return null;
  return `https://${host}${u.pathname}${u.search}`;
}

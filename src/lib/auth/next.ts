// "?next=" after sign-up / log-in: only a path on our own site, never another site (open redirect). Browsers read "/\evil.com"
// like "//evil.com", and the URL parser drops tabs/newlines ("/\t/evil.com" → "//evil.com"), so: no backslash, no control
// character, and the parsed result must keep our origin. Returns the normalised path, or "/home".
const BASE = "https://buddy.invalid";

export function safeNext(v: string | null | undefined, fallback = "/home"): string {
  if (!v || v.length > 512 || !v.startsWith("/") || v.startsWith("//") || /[\\\x00-\x1f\x7f]/.test(v)) return fallback;
  try {
    const u = new URL(v, BASE);
    if (u.origin !== BASE) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}

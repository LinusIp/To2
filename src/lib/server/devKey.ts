// Team-only gate for /dev pages that show other learners' data (/dev/reports). Every visitor gets a guest
// session, so a session check alone protects nothing.
//   production: open only with the secret DEV_REPORTS_KEY, sent as an `x-dev-key` header or `?key=`.
//               No secret configured → always closed (the route answers 404, as if it did not exist).
//               Set it by hand: `pnpm wrangler secret put DEV_REPORTS_KEY` (never in git / .dev.vars.example).
//   dev server (pnpm dev, mock or not): open, so local runs and e2e need no key.

/**
 * true in the built Worker (vite replaces NODE_ENV at build time), false under `pnpm dev` and vitest.
 * Fails closed: anything that is not clearly the dev server or a test counts as production.
 */
export function isProductionBuild(): boolean {
  const mode = typeof process === "undefined" ? undefined : process.env.NODE_ENV;
  return mode !== "development" && mode !== "test";
}

/** the key the request carries: `x-dev-key` header first, then `?key=` */
export function providedDevKey(req: Request): string | null {
  return req.headers.get("x-dev-key") || new URL(req.url).searchParams.get("key");
}

/** compare without an early exit, so response time does not reveal how much of the key was right */
function sameKey(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** May this request see the team-only page? */
export function devKeyAllows(req: Request, configured: string | undefined, production = isProductionBuild()): boolean {
  if (!production) return true;
  const key = configured?.trim();
  const given = providedDevKey(req);
  // a short key is as good as none: refuse to open on a guessable secret
  return !!key && key.length >= 16 && !!given && sameKey(given, key);
}

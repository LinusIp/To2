// The /dev/* pages and routes (/dev/stage, /dev/reports, …) exist only on the dev server: a production build answers
// 404 there by design. Tests that need them are tagged "@dev" in their title and skip themselves on a built app with
// a clear reason, so the full suite is green on `pnpm build` + `pnpm start` and the @dev ones run on `pnpm dev`:
//   E2E_BASE=http://localhost:5181 pnpm e2e --grep @dev     (against `pnpm dev --port 5181`, mock mode)
// E2E_DEV_ROUTES=1 / 0 forces the answer (no probe).
import type { APIRequestContext } from "@playwright/test";

export const DEV_ONLY = "needs the /dev/* routes: a production build answers 404 there by design — run `pnpm e2e --grep @dev` against `pnpm dev` (docs/HANDOFF.md §2)";

let probed: Promise<boolean> | null = null;

/** does this server have the /dev/* routes? (probed once per worker: GET /dev/ui is 404 on a production build) */
export function hasDevRoutes(request: APIRequestContext): Promise<boolean> {
  const forced = process.env.E2E_DEV_ROUTES;
  if (forced === "1" || forced === "0") return Promise.resolve(forced === "1");
  probed ??= request.get("/dev/ui", { maxRedirects: 0 }).then(
    (r) => r.status() !== 404,
    () => false,
  );
  return probed;
}

// GET /dev/reports[?limit=N] → the latest "Xabar berish" reports (flagged tutor answers): kind, skill, segment,
// answer_log id, source, tutor, question, answer, reason, comment. The list is EVERY learner's reports, so:
//   production: 404 unless the request carries the team secret DEV_REPORTS_KEY (`x-dev-key` header or `?key=`);
//               with no secret set it is always 404 (src/lib/server/devKey.ts).
//   dev server: open with an app session in this browser (same rule as /dev/answers).
import { getEnv } from "@/lib/env";
import { devKeyAllows, isProductionBuild } from "@/lib/server/devKey";
import { listReports } from "@/lib/server/reports";
import { userIdFor } from "@/lib/server/session";

const NO_STORE = { "cache-control": "no-store" };

export async function GET(req: Request) {
  if (isProductionBuild()) {
    if (!devKeyAllows(req, getEnv().DEV_REPORTS_KEY, true)) return new Response("Not found", { status: 404, headers: NO_STORE });
  } else if (!(await userIdFor(req))) {
    return Response.json({ error: "no session: open the app in this browser first" }, { status: 401, headers: NO_STORE });
  }
  const n = Number(new URL(req.url).searchParams.get("limit") ?? 100);
  const rows = await listReports(Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), 500) : 100);
  return Response.json(
    { count: rows.length, reports: rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() })) },
    { headers: { ...NO_STORE, "x-robots-tag": "noindex" } },
  );
}

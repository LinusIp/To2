// GET /dev/reports[?limit=N] → the latest "Xabar berish" reports (flagged tutor answers): kind, skill, segment,
// answer_log id, source, tutor, question, answer, reason, comment. Same access rule as /dev/answers: only with
// an app session in this browser. Reports hold no personal data (no user id), so the list is everyone's.
import { listReports } from "@/lib/server/reports";
import { userIdFor } from "@/lib/server/session";

export async function GET(req: Request) {
  const userId = await userIdFor(req);
  if (!userId) return Response.json({ error: "no session: open the app in this browser first" }, { status: 401, headers: { "cache-control": "no-store" } });
  const n = Number(new URL(req.url).searchParams.get("limit") ?? 100);
  const rows = await listReports(Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), 500) : 100);
  return Response.json(
    { count: rows.length, reports: rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() })) },
    { headers: { "cache-control": "no-store" } },
  );
}

// POST /api/report — "Xabar berish": a learner flags a tutor answer (lesson line, answer to their question,
// practice hint) with a reason and an optional short comment. Stored in D1 `ai_reports` WITHOUT any personal
// data; the team reads them on /dev/reports. Rate-limited in memory (per isolate), 8 per minute.
import { getSkill } from "@/data/skills";
import { reportInput } from "@/lib/report/schema";
import { findAnswerLogId, saveReport } from "@/lib/server/reports";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";

export const REPORTS_PER_MINUTE = 8;

export async function POST(req: Request) {
  const userId = await userIdFor(req).catch(() => null);
  if (!(await rateLimit(`report:${clientKey(req, userId)}`, REPORTS_PER_MINUTE))) return bad("Juda ko'p xabar, biroz kuting", 429);
  const body = await req.json().catch(() => null);
  const p = reportInput.safeParse(body);
  if (!p.success) return bad("Noto'g'ri so'rov");
  if (!getSkill(p.data.skillId)) return bad("Bunday mavzu yo'q");
  // a live answer to the learner's question → link its answer_log row (found via the session, not stored)
  const answerLogId = p.data.kind === "note" && userId ? await findAnswerLogId(userId, p.data.skillId) : null;
  try {
    const row = await saveReport({ ...p.data, answerLogId });
    return json({ ok: true, id: row.id });
  } catch (e) {
    console.warn("[report] write failed", (e as Error).message);
    return bad("Saqlab bo'lmadi", 500);
  }
}

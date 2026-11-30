// "Xabar berish": flagged tutor answers in D1 `ai_reports` (drizzle/0001_ai_reports.sql, bootstrapped in
// src/db/client.ts). NO personal data is stored: no user id, nickname, IP or voice.
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { getEnv } from "@/lib/env";
import type { ReportInput } from "@/lib/report/schema";

export async function saveReport(r: ReportInput & { answerLogId?: number | null }) {
  const db = await getDb();
  const row = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    kind: r.kind,
    skillId: r.skillId,
    segmentId: r.segmentId ?? null,
    answerLogId: r.answerLogId ?? null,
    source: r.source || null,
    tutor: r.tutor || null,
    question: r.question ?? null,
    answer: r.answer,
    reason: r.reason,
    comment: r.comment ?? null,
  };
  await db.insert(schema.aiReports).values(row);
  return row;
}

export async function listReports(limit = 100) {
  const db = await getDb();
  return db.select().from(schema.aiReports).orderBy(desc(schema.aiReports.createdAt)).limit(limit);
}

/**
 * The answer_log row of a live answer this learner just got for this skill (last 15 min), so a report can
 * point at it. The session is only read to find the row; the report itself never stores who sent it.
 */
export async function findAnswerLogId(userId: string, skillId: string): Promise<number | null> {
  try {
    const r = await getEnv()
      .DB.prepare("SELECT id FROM answer_log WHERE user_id = ? AND skill = ? AND at > ? ORDER BY id DESC LIMIT 1")
      .bind(userId, skillId, Date.now() - 15 * 60_000)
      .first<{ id: number }>();
    return r?.id ?? null;
  } catch {
    return null;
  }
}

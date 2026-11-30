// "Xabar berish" (report a bad AI answer): the request body of POST /api/report, shared by the client
// button and the route. NO personal data is accepted: no user id, nickname or voice; free text is scrubbed
// of phone numbers and e-mail addresses before it is stored (docs/pitch/legal.md).
import { z } from "zod";

export const REPORT_REASONS = ["math", "unclear", "offtopic", "inappropriate"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** where the flagged text was shown: a lesson line, an answer to the learner's question, a practice hint */
export const REPORT_KINDS = ["lesson", "note", "practice"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const COMMENT_MAX = 300;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
// a run of digits/spaces/dashes/brackets holding ≥ 7 digits (+998 90 123 45 67, 901234567 …)
const PHONE = /[+(]?\d[\d\s().-]{5,}\d/g;

/** Drop what looks like contact details from learner-typed text (comment, question). */
export function scrub(text: string): string {
  return text
    .replace(EMAIL, "…")
    .replace(PHONE, (m) => ((m.match(/\d/g)?.length ?? 0) >= 7 ? "…" : m))
    .trim();
}

const line = (max: number) => z.string().trim().min(1).max(max);
/** metadata is cleaned, never a reason to lose a report (an LLM may invent odd segment ids) */
const tag = (max: number) =>
  z
    .string()
    .max(200)
    .transform((v) => v.replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, max) || undefined)
    .optional();

export const reportInput = z
  .object({
    kind: z.enum(REPORT_KINDS),
    skillId: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_.:-]+$/),
    segmentId: tag(64),
    source: tag(24),
    tutor: tag(32),
    question: z.string().trim().max(500).optional(),
    answer: line(2000),
    reason: z.enum(REPORT_REASONS),
    comment: z.string().trim().max(COMMENT_MAX).optional(),
  })
  .strict()
  .transform((r) => ({
    ...r,
    question: r.question ? scrub(r.question) || undefined : undefined,
    comment: r.comment ? scrub(r.comment) || undefined : undefined,
  }));
export type ReportInput = z.infer<typeof reportInput>;

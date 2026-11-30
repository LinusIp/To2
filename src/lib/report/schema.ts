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
// Phone-shaped text only, so big numbers in a maths comment survive (1234567, 123 456 789, 2026-11-30):
//   +998 / 998 then 9 digits, separators optional:  +998 90 123 45 67 · 998901234567 · +998(90)123-45-67
//   a local number in 2-3-2-2 groups WITH separators:  90 123 45 67 · (90) 123-45-67 · 90-123-45-67
//   any other international number: "+" then ≥ 10 digits:  +7 701 123 4567
const PHONE_UZ = /(?:\+|(?<!\d))998[\s.-]?\(?\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g;
const PHONE_LOCAL = /(?<![\d+])\(?\d{2}\)?[\s.-]?\d{3}[\s.-]\d{2}[\s.-]\d{2}(?!\d)/g;
const PHONE_INTL = /\+\d[\d\s().-]{8,}\d(?!\d)/g;

/** Drop what looks like contact details from learner-typed text (comment, question). */
export function scrub(text: string): string {
  return text
    .replace(EMAIL, "…")
    .replace(PHONE_UZ, "…")
    .replace(PHONE_LOCAL, "…")
    .replace(PHONE_INTL, (m) => ((m.match(/\d/g)?.length ?? 0) >= 10 ? "…" : m))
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

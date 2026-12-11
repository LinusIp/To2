// POST /api/converse — one conversation turn the script did not expect (owner decision, 11 Dec 2026: live AI ON,
// only for unexpected answers, ≤ 2 sentences, on topic, credit cap respected). The browser plays scripted turns by
// itself (src/lib/lesson/runner.ts → converseTurn); it calls this only when hear() says "unclear".
//   body: { skillId, stepId, state, transcript }   → TurnResult (src/lib/lesson/converse.ts)
// The conversation spec is looked up HERE (the lesson's bundled script or the Speaking scenes), never taken from the
// request. The AI runs only when: not MOCK_AI, under the per-learner rate limit, and today's credits are under the
// daily warning cap; otherwise (or on any AI failure) the scripted stuck path answers. Every AI turn is logged in
// credits_log (model "llm-turn"), so it counts toward the same daily caps as TTS.
import { z } from "zod";
import { getAI } from "@/lib/ai";
import { ConverseStateSchema, converseTurn } from "@/lib/lesson/converse";
import { SPEAKING_PERSONA } from "@/config/courses/english/speaking/persona";
import { CONVERSE_PER_MINUTE, findConversation } from "@/lib/server/converse";
import { DAILY_CAP, logCredits, todayCredits } from "@/lib/server/credits";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";

const Body = z.object({
  skillId: z.string().trim().min(1).max(64),
  stepId: z.string().trim().regex(/^[a-z0-9-]+$/).max(64),
  scriptId: z.string().max(64).optional(),
  state: ConverseStateSchema,
  transcript: z.string().trim().max(300),
});

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("So'rov noto'g'ri");
  const { skillId, stepId, state, transcript } = b.data;
  const spec = findConversation(skillId, stepId);
  if (!spec) return bad("Suhbat topilmadi", 404);
  if (state.turn >= spec.turns.length) return bad("So'rov noto'g'ri");

  const ai = getAI();
  const userId = await userIdFor(req);
  const live = !ai.mock && (await rateLimit(`conv:${clientKey(req, userId)}`, CONVERSE_PER_MINUTE)) && (await todayCredits()) < DAILY_CAP;
  const r = await converseTurn(spec, state, transcript, live ? { llm: ai.llm } : {});
  if (r.source === "llm" || r.source === "fallback") {
    // the AI was asked (a fallback = it answered badly twice): either way the turn cost credits
    if (live) void logCredits({ tutor: SPEAKING_PERSONA.id, source: "converse", model: "llm-turn", chars: 1, text: transcript });
  }
  return json(r, { headers: { "cache-control": "no-store" } });
}

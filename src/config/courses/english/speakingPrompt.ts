// Free role-play for the SPEAKING section (next to prompt.ts, the board-lesson prompt).
// The tutor (`speaking-buddy`) plays the other person in the unit's situation (a classmate, a cashier…), keeps his
// English short, suggests a better phrase when the learner's line can be improved, and explains in Uzbek only when
// needed. No board.
//
//   const reply = await rolePlayTurn({ unit, history, learnerText, step, llm, mock });
//
// - mock (MOCK_AI=1) or no llm → mockRolePlayReply(): canned, deterministic, walks the unit's own dialogue and
//   checks the learner's line with matchSpoken (so the mock gives real hints, recasts and fixes).
// - live → llm.complete(json) → zod (RolePlayReply) → one retry with the error → else the canned reply.
import { z } from "zod";
import type { LLM, Msg } from "@/lib/ai/types";
import { Cue, type LearnerTurn, type SpeakingUnit } from "./speaking/schema";
import { SPEAKING_BUDDY, WORKING_NAME, reaction } from "./speaking/character";
import { SITUATIONS, speakingMistake } from "./speaking";
import { containsRun, matchSpoken, words } from "./speaking/match";
import { firstSentences } from "./speaking/lesson";
import { SPEAKING_CUES } from "./speaking/cues";

/** What the LLM returns for one learner line (JSON object only). */
export const RolePlayReply = z.object({
  /** Buddy's line IN ROLE, English, 1–2 short sentences */
  reply: z.string().trim().min(1).max(200),
  /** Uzbek caption of `reply` */
  reply_uz: z.string().trim().max(300).optional(),
  cue: Cue.catch("talk_casual"),
  /** a better way to say what the learner said (null when it was already fine) */
  better: z
    .object({
      try: z.string().trim().min(1).max(120),
      why_uz: z.string().trim().min(1).max(240),
    })
    .nullable()
    .optional(),
  /** a short Uzbek explanation, only when the learner is lost or asked in Uzbek */
  tip_uz: z.string().trim().max(240).nullable().optional(),
  /** true when the scene has reached its natural end */
  done: z.boolean().optional(),
});
export type RolePlayReply = z.infer<typeof RolePlayReply>;

export interface RolePlayTurn {
  role: "buddy" | "learner";
  text: string;
}

export interface RolePlayContext {
  unit: SpeakingUnit;
  /** learner's grade (5–9) */
  grade?: number;
  /** the tutor's display name (TBD by the owner) */
  name?: string;
}

const maxWords = (u: SpeakingUnit) => (u.level === "pre-A1" ? 8 : 12);

/** the system prompt for free role-play in one unit */
export function speakingRolePlayPrompt({ unit, grade = 6, name = WORKING_NAME }: RolePlayContext): string {
  const situation = SITUATIONS.find((s) => s.id === unit.situationId);
  const phrases = unit.phrases.map((p) => `- ${p.en} (${p.register}; ${p.uz})`).join("\n");
  const mistakes = unit.mistakes
    .map((id) => speakingMistake(id))
    .filter((m) => !!m)
    .map((m) => `- "${m!.wrong}" → "${m!.right}"`)
    .join("\n");
  return [
    `You are ${name}, a friendly, upbeat American teenager. You help an Uzbek kid (grade ${grade}, level ${unit.level}) practise SPEAKING English.`,
    `Personality: ${SPEAKING_BUDDY.personality_en}`,
    ``,
    `ROLE-PLAY. Situation: ${situation?.title_en ?? unit.situationId} — "${unit.title_en}". Scene: ${unit.dialogue.setting_uz}`,
    `You play: ${unit.dialogue.partner}. Stay in that role and keep the scene going; ask ONE simple question per turn so the learner speaks again.`,
    `Goal for the learner (Uzbek): ${unit.goal_uz}`,
    ``,
    `Phrases the learner is practising (nudge them to use these):`,
    phrases,
    ``,
    `Typical mistakes of Uzbek speakers in this unit:`,
    mistakes,
    ``,
    `RULES`,
    ...SPEAKING_BUDDY.rules.map((r) => `- ${r}`),
    `- "reply": English only, AT MOST 2 SENTENCES (count them; a third sentence is cut off), at most ${maxWords(unit)} words each. Simple words.`,
    `- The learner's text is a speech-to-text transcript: ignore missing punctuation, capitals and small spelling slips.`,
    `- If the meaning is clear but the English can be better, keep the scene going AND fill "better" ({"try": the natural phrase, "why_uz": one short Uzbek sentence}). Only one fix per turn. Otherwise "better": null.`,
    `- "better" is ONLY about the learner's LAST line. If that line is already correct (or is one of the practice phrases), "better" MUST be null. Never repeat an earlier fix.`,
    `- If the learner writes in Uzbek, is lost, or asks what something means, answer in "tip_uz" (one or two short Uzbek sentences) and give them the English phrase to say.`,
    `- "reply_uz": the Uzbek meaning of your reply (caption).`,
    `- If the learner goes off-topic or says something unsafe, give one friendly sentence and bring them back to the scene. Never ask for personal data.`,
    `- "cue": one animation cue from: ${SPEAKING_CUES.join(", ")}.`,
    `- "done": true when the scene has naturally ended (about ${unit.dialogue.lines.filter((l) => l.kind === "learner").length + 2} learner turns).`,
    ``,
    `Answer with ONE JSON object only, no other text:`,
    `{"reply":"…","reply_uz":"…","cue":"talk_casual","better":null,"tip_uz":null,"done":false}`,
  ].join("\n");
}

/** messages for one role-play turn: system + the conversation so far + the learner's new line */
export function speakingRolePlayMessages(ctx: RolePlayContext, history: RolePlayTurn[], learnerText: string): Msg[] {
  return [
    { role: "system", content: speakingRolePlayPrompt(ctx) },
    ...history.slice(-10).map((t): Msg => ({ role: t.role === "buddy" ? "assistant" : "user", content: t.text })),
    { role: "user", content: learnerText.trim() || "(silence)" },
  ];
}

/** Buddy's first line(s) of the scene, before the learner's first turn */
export function rolePlayOpening(unit: SpeakingUnit): RolePlayReply {
  const lines = unit.dialogue.lines;
  const first = lines.findIndex((l) => l.kind === "learner");
  const opening = lines.slice(0, first < 0 ? 1 : first).filter((l) => l.kind === "buddy");
  const last = opening.at(-1);
  return {
    reply: opening.map((l) => l.en).join(" ") || reaction("greet").en,
    reply_uz: opening.map((l) => l.uz).join(" ") || reaction("greet").uz,
    cue: last && last.kind === "buddy" ? last.cue : "wave",
    better: null,
    tip_uz: null,
    done: false,
  };
}

const learnerTurns = (unit: SpeakingUnit) => unit.dialogue.lines.filter((l): l is LearnerTurn => l.kind === "learner");

/** Buddy's line(s) right after learner turn `k` in the scripted dialogue */
function buddyAfter(unit: SpeakingUnit, k: number) {
  const lines = unit.dialogue.lines;
  const at = lines.findIndex((l) => l.id === learnerTurns(unit)[k]?.id);
  const out = [];
  for (let i = at + 1; i < lines.length && lines[i].kind === "buddy"; i++) out.push(lines[i]);
  return out.filter((l) => l.kind === "buddy");
}

/**
 * Canned role-play reply (MOCK_AI=1, and the fallback when the LLM fails twice). `step` = how many learner lines
 * were already accepted (0 = the first learner turn of the dialogue). The caller advances `step` when the reply
 * moved on (`better` / plain success) and keeps it on a miss.
 */
export function mockRolePlayReply(unit: SpeakingUnit, step: number, learnerText: string): RolePlayReply & { advanced: boolean } {
  const turns = learnerTurns(unit);
  const turn = turns[Math.min(Math.max(step, 0), turns.length - 1)];
  if (step >= turns.length) {
    const bye = reaction("goodbye", step);
    return { reply: bye.en, reply_uz: bye.uz, cue: bye.cue, better: null, tip_uz: null, done: true, advanced: false };
  }
  const heard = matchSpoken(turn, learnerText);
  const model = turn.model.replace("{name}", "").replace(/\s+([.!?,])/g, "$1").trim();
  if (heard.silent) {
    const r = reaction("silent", step);
    return { reply: r.en, reply_uz: r.uz, cue: r.cue, better: null, tip_uz: turn.hint_uz, done: false, advanced: false };
  }
  if (!heard.ok) {
    const r = reaction("correct", step, model);
    return { reply: r.en, reply_uz: r.uz, cue: r.cue, better: null, tip_uz: turn.hint_uz, done: false, advanced: false };
  }
  const next = buddyAfter(unit, turns.indexOf(turn));
  const done = turns.indexOf(turn) === turns.length - 1;
  const mistake = heard.mistake ? speakingMistake(heard.mistake) : undefined;
  const reply = next.map((l) => l.en).join(" ") || reaction("praise", step).en;
  const reply_uz = next.map((l) => l.uz).join(" ") || reaction("praise", step).uz;
  const cue = mistake ? mistake.cue : (next.at(-1)?.cue ?? "thumbs_up");
  return {
    reply: mistake ? `${mistake.fix_en} ${reply}` : reply,
    reply_uz: mistake ? `${mistake.fix_uz} ${reply_uz}` : reply_uz,
    cue,
    better: mistake ? { try: mistake.right, why_uz: mistake.why_uz } : null,
    tip_uz: null,
    done,
    advanced: true,
  };
}

/** pull the first JSON object out of an LLM answer (it may wrap it in ```json fences or chatter) */
/**
 * Guards on an LLM reply (live check 8 Dec: 5 of 13 replies had 3 sentences; 2 "better" fixes were for lines that were
 * already right): keep the first 2 sentences, and drop "better" when the learner already said it or said one of the
 * unit's practice phrases.
 */
export function tidyReply(r: RolePlayReply, learnerText: string, unit?: SpeakingUnit): RolePlayReply {
  const reply = firstSentences(r.reply.replace(/\s+/g, " "), 2, true) || r.reply;
  const said = words(learnerText);
  const usedPhrase = !!unit?.phrases.some((p) => containsRun(said, words(p.en)));
  const better = r.better && said.length && (usedPhrase || containsRun(said, words(r.better.try))) ? null : r.better;
  return { ...r, reply, better };
}

export function parseRolePlayReply(raw: string): { ok: true; value: RolePlayReply } | { ok: false; error: string } {
  const s = raw.replace(/```(?:json)?/gi, "");
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return { ok: false, error: "no JSON object found" };
  let json: unknown;
  try {
    json = JSON.parse(s.slice(a, b + 1));
  } catch (e) {
    return { ok: false, error: `invalid JSON: ${(e as Error).message}` };
  }
  const r = RolePlayReply.safeParse(json);
  return r.success ? { ok: true, value: r.data } : { ok: false, error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}

export interface RolePlayTurnInput extends RolePlayContext {
  history: RolePlayTurn[];
  learnerText: string;
  /** scripted-dialogue step, used by the canned reply */
  step: number;
  /** MOCK_AI=1 → canned, no network */
  mock: boolean;
  llm?: LLM;
}

/** one role-play turn: canned in mock mode, else LLM → validate → retry once → canned fallback */
export async function rolePlayTurn(input: RolePlayTurnInput): Promise<RolePlayReply & { source: "mock" | "llm" | "fallback" }> {
  const canned = (): RolePlayReply => {
    const r = mockRolePlayReply(input.unit, input.step, input.learnerText);
    return { reply: r.reply, reply_uz: r.reply_uz, cue: r.cue, better: r.better, tip_uz: r.tip_uz, done: r.done };
  };
  if (input.mock || !input.llm) return { ...canned(), source: "mock" };
  const messages = speakingRolePlayMessages(input, input.history, input.learnerText);
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const msgs: Msg[] = attempt === 0 ? messages : [...messages, { role: "user", content: `Your last answer was not valid (${lastError}). Reply with ONE JSON object only, in the format above.` }];
    try {
      const parsed = parseRolePlayReply(await input.llm.complete(msgs, { maxTokens: 300, temperature: 0.6 }));
      if (parsed.ok) return { ...tidyReply(parsed.value, input.learnerText, input.unit), source: "llm" };
      lastError = parsed.error;
    } catch (e) {
      lastError = (e as Error).message || "LLM error";
    }
  }
  return { ...canned(), source: "fallback" };
}

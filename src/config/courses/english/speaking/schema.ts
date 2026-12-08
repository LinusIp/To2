// Data format of the English SPEAKING section (absolute beginner → A1, Uzbek-speaking kids, grades 5–9).
// The tutor (`speaking-buddy`) writes each key phrase on the board, shows where to use it (real-world cases, board.ts),
// then the learner says it; lesson.ts turns a unit into a board lesson for the stage player.
//
//   SpeakingCourse = { id, characterId, situations: Situation[], units: SpeakingUnit[], mistakes: CommonMistake[],
//                      cases: phrase id → UseCase[2–3] }
//   Situation      = an everyday situation (greetings, school, food…), ordered; it owns 2–3 units
//   SpeakingUnit   = { id, situationId, order, level, title_en, title_uz, goal_uz, phrases[4–8], dialogue, mistakes[] }
//   KeyPhrase      = what to say + when (register, audience) + how (sounds, stress, tune) + Uzbek explanation + variants
//   Dialogue       = Buddy's lines and the LEARNER's turns; each learner turn has the prompt (uz + en), the accepted
//                    answers (loose, checked against a speech-to-text transcript by match.ts), a hint and a model answer
//   CommonMistake  = a typical Uzbek-speaker mistake with a friendly fix (units reference them by id)
//
// Conventions
// - Uzbek text uses the ASCII apostrophe (o', g', ya'ni) like the English course config; speechText() handles both.
// - `sounds` is an Uzbek-letter pronunciation hint: CAPITALS = the stressed syllable, "(th)" = the th sound (tongue
//   between the teeth), "w" stays "w" (lips round, NOT v). Example: "Nice to meet you" → "nays tu MIIT yu".
// - `{name}` in a model answer = the learner's own name (the matcher never needs it: accepts stop before the name).
// - Every Buddy line carries one animation cue from cues.ts.
import { z } from "zod";
import { SPEAKING_CUES } from "./cues";

const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const id = z.string().trim().regex(kebab, "id must be kebab-case").max(48);
const en = z.string().trim().min(1).max(160);
const uz = z.string().trim().min(1).max(320);

export const Cue = z.enum(SPEAKING_CUES);
export const LEVELS = ["pre-A1", "A1"] as const;
export const REGISTERS = ["informal", "neutral", "polite"] as const;
export const AUDIENCES = ["friends", "family", "teacher", "adult", "stranger", "anyone"] as const;
/** ↘ fall (statements, wh-questions), ↗ rise (yes/no questions, surprise, lists), ↗↘ rise-fall (warm greetings) */
export const TUNES = ["fall", "rise", "rise-fall"] as const;

export const Variant = z.object({
  en,
  register: z.enum(REGISTERS),
  /** short Uzbek note: how it differs from the main phrase */
  note_uz: uz.optional(),
});

export const HowToSay = z.object({
  /** Uzbek-letter pronunciation, CAPS on the stressed syllable */
  sounds: z.string().trim().min(1).max(120).regex(/[A-Z]/, "sounds must mark the stressed syllable in CAPITALS"),
  tune: z.enum(TUNES),
  /** one tip about a hard sound or the melody, in Uzbek */
  tip_uz: uz.optional(),
});

export const KeyPhrase = z.object({
  id,
  en,
  /** the meaning in Uzbek */
  uz,
  register: z.enum(REGISTERS),
  audience: z.array(z.enum(AUDIENCES)).min(1),
  /** when to use it (and when not), in Uzbek */
  when_uz: uz,
  how: HowToSay,
  /** the Uzbek explanation Buddy gives (grammar in one sentence, or a culture note) */
  explain_uz: uz,
  variants: z.array(Variant).min(1).max(2),
});

export const BuddyLine = z.object({
  kind: z.literal("buddy"),
  id,
  en,
  /** the Uzbek gloss (caption) */
  uz,
  cue: Cue,
});

/** A wrong form we expect from Uzbek speakers. The turn still COUNTS (communication first); Buddy recasts it. */
export const Trap = z.object({
  /** words that reveal the mistake, in order (same loose matching as `accept`) */
  said: z.string().trim().min(1).max(80),
  mistake: id,
});

export const LearnerTurn = z.object({
  kind: z.literal("learner"),
  id,
  /** what to do, in Uzbek: "Unga salom ber va ahvolini so'ra." */
  prompt_uz: uz,
  /** the same in simple English: "Say hi and ask how he is." */
  prompt_en: en,
  /**
   * Accepted answers, lower-case, loose: the transcript passes when it contains all words of one entry in order
   * (extra words allowed, small typos allowed; see match.ts). Keep them SHORT: the core words only. Include
   * contractions and the usual speech-to-text mishears ("high" for "hi").
   */
  accept: z.array(z.string().trim().min(1).max(80)).min(2).max(16),
  traps: z.array(Trap).max(4).optional(),
  hint_uz: uz,
  /** "say it like this": the model answer Buddy says if the learner is stuck */
  model: en,
  /** pronunciation of the model answer */
  model_sounds: z.string().trim().min(1).max(140).regex(/[A-Z]/, "model_sounds must mark stress in CAPITALS"),
});

export const DialogueLine = z.discriminatedUnion("kind", [BuddyLine, LearnerTurn]);

export const Dialogue = z.object({
  /** the scene, in Uzbek: "Maktab yo'lagi. Buddy sinfdoshing." */
  setting_uz: uz,
  /** who Buddy plays in this dialogue (English, for the LLM role-play): "a new classmate" */
  partner: z.string().trim().min(1).max(60),
  lines: z.array(DialogueLine).min(4).max(14),
});

/**
 * Where a phrase is used: the places the board's "where to use it" reveal can sketch in chalk (board.ts PLACE_SKETCH).
 * `landmark` = a famous sight (Registan, a museum), `online` = games / video chat / comments.
 */
export const PLACES = ["school", "home", "cafe", "shop", "street", "phone", "online", "park", "airport", "hotel", "landmark", "bus", "sports", "library"] as const;
export type PlaceKind = (typeof PLACES)[number];

/** board lines (say / reply) stay short enough to fit one size-s chalk line with "A: " in front */
export const BOARD_LINE_MAX = 38;
const boardLine = z
  .string()
  .trim()
  .min(1)
  .max(BOARD_LINE_MAX)
  .regex(/^[\x20-\x7E]+$/, "board lines use plain ASCII (the chalk glyph set; straight apostrophes)");

/**
 * A REAL-WORLD case for a phrase: a concrete situation a 10–15-year-old Uzbek kid could really be in (a tourist on
 * Registan Square, a video call with a cousin in the US, a new English teacher…). 2–3 per phrase.
 * - `fit: "fits"`  → this phrase is right here; `say` uses it.
 * - `fit: "other"` → this phrase would sound wrong / odd here; `say` is the better line, `note_uz` says why.
 * Cases drive the board reveal (sketch of `place`, the ✓/✗ row from `who` + `fit`, the A/B bubble from say/reply)
 * and the dialogue practice.
 */
export const UseCase = z.object({
  place: z.enum(PLACES),
  who: z.enum(AUDIENCES),
  /** one line: place + who, in Uzbek ("Samarqand, Registon: chet ellik sayyoh yo'l so'rayapti.") */
  scene_uz: uz,
  /** the exact line the learner says in this case (board text) */
  say: boardLine,
  /** the reply they might hear (board text) */
  reply: boardLine,
  fit: z.enum(["fits", "other"]),
  /** why it fits here, or which phrase is better and why ("Do'stga: What's up? / O'qituvchiga: Good morning!") */
  note_uz: uz,
});
export type UseCase = z.infer<typeof UseCase>;

/** cases per phrase id: 2–3 each, at least one where the phrase fits */
export const PhraseCases = z.record(
  z.string(),
  z
    .array(UseCase)
    .min(2)
    .max(3)
    .refine((cs) => cs.some((c) => c.fit === "fits"), "at least one case must be a place where the phrase fits"),
);
export type PhraseCases = z.infer<typeof PhraseCases>;

export const SpeakingUnit = z.object({
  id: z.string().regex(/^sp-[a-z0-9-]+$/, "unit ids start with sp-"),
  situationId: id,
  /** 1-based order inside the situation */
  order: z.number().int().min(1).max(5),
  level: z.enum(LEVELS),
  title_en: en,
  title_uz: uz,
  /** "can-do" goal in Uzbek: "Do'stingga salom berib, ahvolini so'ray olasan." */
  goal_uz: uz,
  phrases: z.array(KeyPhrase).min(4).max(8),
  dialogue: Dialogue,
  /** ids from the course's mistakes list */
  mistakes: z.array(id).min(1).max(5),
});

export const Situation = z.object({
  id,
  order: z.number().int().min(1),
  title_en: en,
  title_uz: uz,
  /** why this situation matters, one Uzbek line for the section card */
  why_uz: uz,
});

export const CommonMistake = z.object({
  id,
  /** what learners say */
  wrong: en,
  /** what to say */
  right: en,
  /** why it happens (usually Uzbek or Russian interference), in Uzbek */
  why_uz: uz,
  /** Buddy's friendly fix: English line + Uzbek gloss */
  fix_en: en,
  fix_uz: uz,
  cue: Cue,
});

export const SpeakingCourse = z.object({
  id: z.string().min(1),
  characterId: z.string().min(1),
  situations: z.array(Situation).min(10).max(14),
  units: z.array(SpeakingUnit).min(10),
  mistakes: z.array(CommonMistake).min(5),
  /** real-world cases per phrase id (cases/*.ts) */
  cases: PhraseCases,
});

export type Variant = z.infer<typeof Variant>;
export type HowToSay = z.infer<typeof HowToSay>;
export type KeyPhrase = z.infer<typeof KeyPhrase>;
export type BuddyLine = z.infer<typeof BuddyLine>;
export type Trap = z.infer<typeof Trap>;
export type LearnerTurn = z.infer<typeof LearnerTurn>;
export type DialogueLine = z.infer<typeof DialogueLine>;
export type Dialogue = z.infer<typeof Dialogue>;
export type SpeakingUnit = z.infer<typeof SpeakingUnit>;
export type Situation = z.infer<typeof Situation>;
export type CommonMistake = z.infer<typeof CommonMistake>;
export type SpeakingCourse = z.infer<typeof SpeakingCourse>;

// `converse` — a reusable "now let's talk" step (owner, 11 Dec 2026): when a lesson reaches it, the tutor holds a
// short real conversation with the child IN ENGLISH, using only what the lesson taught, then goes back to the
// lesson. The Speaking section runs the same engine for its longer scenes.
//
// Shape (data, like every lesson step):
//   { kind: "converse", id, intro, goal_uz, level, vocabulary, turns: ConverseTurn[], maxTurns, success, outro }
//   ConverseTurn = { id, ask: Line, accept: Pattern[], traps, react: Line, hint_uz, starters: string[], model }
//   Line = { en, say, uz }   — en = what is shown, say = what the voice reads, uz = caption meaning
//   Pattern = English words with slots: {name} {number} {any}  ("my name is {name}", "{number}", "i am {number}")
//
// Engine = a pure state machine, one call per learner utterance:
//   const r = await converseTurn(spec, state, transcript, { llm })   // llm optional; MOCK_AI → none
//   r.say: Line[] the tutor says now · r.state: the next state · r.done · r.starters (shown when stuck)
//
// HYBRID by design (latency + cost, docs/english/conversation.md):
//   1. scripted first: the transcript is matched to the current turn's patterns (forgiving word match, slots
//      captured) → a reaction that USES the child's words ("Nice to meet you, Aziz!") + the next question. Fixed
//      lines are voiced once and cached; only the captured name/number is dynamic.
//   2. a typical mistake (trap) still counts — the tutor RECASTS it without stopping ("Oh, you have a cat!").
//   3. no match → the LLM (if given) answers in role with guardrails (on topic, lesson vocabulary, ≤ 2 short
//      sentences, zod-checked); otherwise / on failure → the "stuck" path.
//   4. stuck (silence, "bilmayman", Uzbek, unclear): Uzbek hint + 2–3 starter phrases on screen, then the same
//      question once more; a second miss → the tutor models the answer and moves on (no penalty).
//   5. after maxTurns or the last planned turn → a recap: what the child said well + one thing to practise.
import { z } from "zod";
import type { LLM, Msg } from "@/lib/ai/types";
import { containsRun, words } from "@/config/courses/english/speaking/match";

export const Line = z.object({
  en: z.string().trim().min(1).max(160),
  say: z.string().trim().min(1).max(200),
  uz: z.string().trim().min(1).max(240),
});
export type Line = z.infer<typeof Line>;

export const Trap = z.object({
  /** the mistaken words as STT writes them ("i has") */
  said: z.string().trim().min(1).max(60),
  /** misconception / mistake id (speaking/mistakes.ts or misconceptions.ts) */
  mistake: z.string().trim().min(1).max(40),
  /** the recast, said warmly in passing ("Oh, you have {any}!") — may use slots */
  recast: Line,
  /** the sentence the child should practise ("I have a cat."), named in the recap — may use slots */
  fix: z.string().trim().min(1).max(80),
});

export const ConverseTurn = z.object({
  id: z.string().trim().regex(/^[a-z0-9-]+$/),
  ask: Line,
  /** accepted answer patterns, most specific first; slots {name} {number} {any} */
  accept: z.array(z.string().trim().min(1).max(80)).min(1).max(16),
  traps: z.array(Trap).max(6).default([]),
  /** the reaction to a good answer; may use the captured slots ({name}, {number}, {any}) */
  react: Line,
  /** the reaction when the answer is a "no …" pattern (so "No, I don't" never gets "Me too!") */
  no: Line.optional(),
  /** said in Uzbek when the child is stuck */
  hint_uz: z.string().trim().min(1).max(200),
  /** 2–3 English starters shown on screen when stuck ("My name is …") */
  starters: z.array(z.string().trim().min(1).max(60)).min(2).max(3),
  /** a full model answer, said when the child is stuck twice */
  model: Line,
});
export type ConverseTurn = z.infer<typeof ConverseTurn>;

export const ConverseStep = z.object({
  kind: z.literal("converse"),
  id: z.string().trim().regex(/^[a-z0-9-]+$/),
  /** Uzbek line that switches into conversation mode ("Endi men bilan inglizcha gaplash!") */
  intro: z.string().trim().min(1).max(200),
  /** what the conversation is for (Uzbek), also given to the LLM */
  goal_uz: z.string().trim().min(1).max(200),
  level: z.enum(["pre-A1", "A1"]),
  /** the words/patterns this lesson taught — the LLM must stay inside them */
  vocabulary: z.array(z.string().trim().min(1).max(40)).min(3).max(40),
  turns: z.array(ConverseTurn).min(2).max(8),
  /** hard cap on learner turns (planned + free follow-ups) */
  maxTurns: z.number().int().min(2).max(10),
  success: z.object({
    /** answered turns (right or recast) needed to count the talk as done well */
    minAnswered: z.number().int().min(1).max(8),
    /** optional words that must appear at least once in the child's answers ("am", "is") */
    mustUse: z.array(z.string().trim().min(1).max(20)).max(6).default([]),
  }),
  /** Uzbek line back to the lesson ("Zo‘r suhbat bo‘ldi! Darsga qaytamiz.") */
  outro: z.string().trim().min(1).max(200),
});
export type ConverseStep = z.infer<typeof ConverseStep>;

// ---------------------------------------------------------------------------------------------------------------
// matching with slots

const NUMBERS = new Set(
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred".split(" "),
);
const STOP_NAME = new Set(["is", "am", "are", "a", "an", "the", "and", "my", "name", "i", "yes", "no", "okay", "hello", "hi"]);
const POLITE = new Set(["please", "thanks", "thank", "you"]);
const isNumber = (w: string) => /^\d+$/.test(w) || NUMBERS.has(w);

export type Slots = Partial<Record<"name" | "number" | "any" | "letters", string>>;

/** letter names as a child says them and Uzbek-mode STT writes them (A–Z) → the letter */
const LETTER_NAMES: Record<string, string> = Object.fromEntries(
  (
    "a:a,ey,eh,hey|b:b,bi,bee|c:c,si,see,sea|d:d,di,dee|e:e,i,ee|f:f,ef,eff|g:g,ji,gee,jee|h:h,eych,aitch|i:ay,eye,ai|j:j,jey,jay|" +
    "k:k,key,kay,kei|l:l,el,ell|m:m,em|n:n,en|o:o,ou,oh|p:p,pi,pee|q:q,kyu,queue,cue|r:r,ar,are|s:s,es,ess|t:t,ti,tee,tea|" +
    "u:u,yu,you|v:v,vi,vee|w:w,dablyu|x:x,eks,ex|y:y,uay,why|z:z,zed,zee,zi"
  )
    .split("|")
    .flatMap((g) => {
      const [l, names] = g.split(":");
      return names.split(",").map((n) => [n, l.toUpperCase()]);
    }),
);

const tokensOf = (pattern: string) => pattern.trim().split(/\s+/).flatMap((t) => (/^\{\w+\}$/.test(t) ? [t] : words(t)));

/** match a pattern ("my name is {name}") against the said words; gaps allowed between literals; returns the slots */
export function matchPattern(said: string[], pattern: string): Slots | null {
  const toks = tokensOf(pattern);
  const slots: Slots = {};
  let i = 0;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t === "{number}") {
      while (i < said.length && !isNumber(said[i])) i++;
      if (i >= said.length) return null;
      const run: string[] = [];
      while (i < said.length && isNumber(said[i]) && run.length < 3) run.push(said[i++]); // "twenty five"
      slots.number = run.join(" ");
    } else if (t === "{name}") {
      while (i < said.length && STOP_NAME.has(said[i])) i++;
      if (i >= said.length) return null;
      slots.name = cap(said[i++]);
    } else if (t === "{letters}") {
      while (i < said.length && !LETTER_NAMES[said[i]]) i++;
      const run: string[] = [];
      while (i < said.length && LETTER_NAMES[said[i]]) run.push(LETTER_NAMES[said[i++]]);
      if (run.length < 2) return null;
      slots.letters = run.join("-");
    } else if (t === "{any}") {
      const next = toks[k + 1];
      const end = next ? said.indexOf(next, i) : said.length;
      let run = said.slice(i, end < 0 ? said.length : end).slice(0, 4);
      // polite endings are not part of the thing ("a sandwich please" → "sandwich")
      while (run.length && POLITE.has(run[run.length - 1])) run = run.slice(0, -1);
      if (!run.length) return null;
      slots.any = run.join(" ");
      i += run.length;
    } else {
      const at = said.indexOf(t, i);
      if (at < 0) return null;
      i = at + 1;
    }
  }
  return slots;
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

export function fill(line: Line, slots: Slots): Line {
  // {any|kind}: the slot, or the default word when the child's answer had no such part ("yes" → "kind")
  const f = (s: string) => s.replace(/\{(name|number|any|letters)(?:\|([^}]*))?\}/g, (_, k: keyof Slots, d?: string) => slots[k] ?? d ?? "");
  const en = tidy(f(line.en));
  return { en: en.charAt(0).toUpperCase() + en.slice(1), say: tidy(f(line.say)), uz: tidy(f(line.uz)) };
}
const tidy = (s: string) => s.replace(/\s+([,!?.])/g, "$1").replace(/\s{2,}/g, " ").trim();

const isBareSlot = (p: string) => /^\{\w+\}$/.test(p.trim());

const DONT_KNOW = ["bilmayman", "bilmadim", "i dont know", "i do not know", "dont know", "no idea", "help"];
/** Uzbek words that tell us the child answered in Uzbek (→ hint, not "wrong") */
const UZBEK = /\b(men|sen|mening|ismim|yoshdaman|nima|qanday|ha|yo['‘’]?q|rahmat|bilmayman|salom)\b/i;

export type Heard =
  | { kind: "answer"; slots: Slots; pattern: string }
  | { kind: "trap"; slots: Slots; trap: z.infer<typeof Trap> }
  | { kind: "silent" }
  | { kind: "stuck" }
  | { kind: "uzbek" }
  | { kind: "unclear" };

export function hear(turn: ConverseTurn, transcript: string): Heard {
  const raw = (transcript ?? "").trim();
  const said = words(raw);
  if (!said.length) return { kind: "silent" };
  const joined = said.join(" ");
  if (DONT_KNOW.some((d) => joined.includes(d)) || /bilma/i.test(raw)) return { kind: "stuck" };
  for (const trap of turn.traps) {
    if (containsRun(said, words(trap.said))) {
      const slots = turn.accept.map((p) => matchPattern(said, p)).find(Boolean) ?? {};
      return { kind: "trap", slots: { ...slots, any: slots.any ?? afterRun(said, words(trap.said)) }, trap };
    }
  }
  // patterns with real words first ("my name is {name}"); a bare slot ("{name}", "{any}") only for a SHORT answer,
  // so "I love Minecraft" is never taken as the name "Love" (that goes to the LLM / the stuck path instead)
  const literal = turn.accept.filter((p) => !isBareSlot(p));
  for (const p of literal) {
    const slots = matchPattern(said, p);
    if (slots) return { kind: "answer", slots, pattern: p };
  }
  if (UZBEK.test(raw)) return { kind: "uzbek" };
  for (const p of turn.accept.filter(isBareSlot)) {
    const max = p === "{letters}" ? 12 : p === "{number}" ? 4 : 2;
    const slots = said.length <= max ? matchPattern(said, p) : null;
    if (slots) return { kind: "answer", slots, pattern: p };
  }
  return { kind: "unclear" };
}

function afterRun(said: string[], run: string[]): string | undefined {
  for (let i = 0; i + run.length <= said.length; i++) {
    if (run.every((w, k) => said[i + k] === w)) {
      const rest = said.slice(i + run.length, i + run.length + 4);
      return rest.length ? rest.join(" ") : undefined;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------
// the state machine

export interface ConverseState {
  turn: number;
  /** learner utterances so far (all turns) */
  spoken: number;
  /** misses on the current turn */
  misses: number;
  answered: { turnId: string; said: string; recast?: string; fix?: string }[];
  stuckOn: string[];
  mistakes: string[];
  /** what the child told us so far (name, number…), reused in later lines: "How old are you, Aziz?" */
  memory: Slots;
  history: { who: "tutor" | "child"; en: string }[];
  done: boolean;
}

/** a state sent back by the browser (/api/converse): checked, bounded, never trusted further than this */
const short = z.string().max(300);
export const ConverseStateSchema = z.object({
  turn: z.number().int().min(0).max(7),
  spoken: z.number().int().min(0).max(20),
  misses: z.number().int().min(0).max(3),
  answered: z.array(z.object({ turnId: z.string().max(40), said: short, recast: short.optional(), fix: short.optional() })).max(10),
  stuckOn: z.array(z.string().max(40)).max(10),
  mistakes: z.array(z.string().max(40)).max(20),
  memory: z.object({ name: z.string().max(40), number: z.string().max(40), any: z.string().max(80), letters: z.string().max(40) }).partial(),
  history: z.array(z.object({ who: z.enum(["tutor", "child"]), en: short })).max(40),
  done: z.boolean(),
});

export const startConverse = (spec: ConverseStep): { state: ConverseState; say: Line[]; uz: string } => ({
  state: { turn: 0, spoken: 0, misses: 0, answered: [], stuckOn: [], mistakes: [], memory: {}, history: [{ who: "tutor", en: spec.turns[0].ask.en }], done: false },
  uz: spec.intro,
  say: [spec.turns[0].ask],
});

export interface TurnResult {
  state: ConverseState;
  /** English lines the tutor says now (reaction, recast, next question) */
  say: Line[];
  /** an Uzbek line said BEFORE `say` (a hint before the question again, "mana shunday deyish mumkin" before a model) */
  lead_uz?: string;
  /** an Uzbek line said after `say` (recap + outro) */
  uz?: string;
  /** shown on screen while the child is stuck */
  starters?: string[];
  /** where the reply came from: the script, the LLM, or a fallback */
  source: "script" | "llm" | "fallback";
  done: boolean;
  recap?: Recap;
}

export interface Recap {
  /** how many questions the child answered */
  answered: number;
  well: boolean;
  /** "You said: My name is Aziz." lines to praise */
  saidWell: string[];
  /** one thing to practise (Uzbek) or undefined */
  practise_uz?: string;
  uz: string;
}

/** what the LLM may return for an unmatched answer (JSON) */
export const LlmReply = z.object({
  /** in-role reply, English, ≤ 2 short sentences, lesson words only */
  reply_en: z.string().trim().min(1).max(160),
  reply_say: z.string().trim().min(1).max(200),
  reply_uz: z.string().trim().min(1).max(240),
  /** did the child answer the current question (in any words)? */
  answered: z.boolean(),
  /** the child left the topic (games, jokes, other subjects) */
  off_topic: z.boolean(),
  /** a recast of the child's line when it had a mistake, else null */
  recast_en: z.string().trim().max(120).nullable(),
});
export type LlmReply = z.infer<typeof LlmReply>;

/** messages for the LLM fallback: guardrails, lesson words, the planned question, the history */
export function converseMessages(spec: ConverseStep, state: ConverseState, transcript: string): Msg[] {
  const turn = spec.turns[Math.min(state.turn, spec.turns.length - 1)];
  const system = [
    `You are a warm English teacher talking with an Uzbek child (level ${spec.level}). This is a short conversation inside a lesson.`,
    `Goal (Uzbek): ${spec.goal_uz}`,
    `Use ONLY these words and patterns from the lesson, plus the child's own words: ${spec.vocabulary.join(", ")}.`,
    `The current question was: "${turn.ask.en}". The child's line is a speech-to-text transcript: ignore spelling and punctuation.`,
    `RULES:`,
    `- reply_en: at most 2 short sentences, use the child's own words when you can, then ask "${turn.ask.en}" again or the natural follow-up.`,
    `- If the child made a mistake but the meaning is clear: answered=true and recast_en = the correct sentence, said in passing ("Oh, you have a cat!"). Never say "wrong".`,
    `- If the child goes off-topic: off_topic=true, one friendly sentence, then come back to the question.`,
    `- Never ask for personal data (address, phone, school name, photos). Kid-safe only.`,
    `- reply_say: reply_en written for an Uzbek voice with Uzbek letters (hello → hellou, you → yu). reply_uz: Uzbek meaning.`,
    `Answer with ONE JSON object only: {"reply_en":"…","reply_say":"…","reply_uz":"…","answered":false,"off_topic":false,"recast_en":null}`,
  ].join("\n");
  return [
    { role: "system", content: system },
    ...state.history.slice(-6).map((h) => ({ role: h.who === "tutor" ? ("assistant" as const) : ("user" as const), content: h.en })),
    { role: "user", content: transcript },
  ];
}

const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean).length;

async function askLlm(llm: LLM, spec: ConverseStep, state: ConverseState, transcript: string): Promise<LlmReply | null> {
  const msgs = converseMessages(spec, state, transcript);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await llm.complete(msgs, { maxTokens: 220, temperature: 0.4 });
      const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
      const r = LlmReply.safeParse(JSON.parse(json));
      if (r.success && sentences(r.data.reply_en) <= 2) return r.data;
      msgs.push({ role: "user", content: `Invalid: ${r.success ? "too many sentences" : r.error.issues[0]?.message}. JSON only, ≤ 2 sentences.` });
    } catch {
      /* retry once, then fall back */
    }
  }
  return null;
}

function recapOf(spec: ConverseStep, state: ConverseState): Recap {
  const all = state.answered.map((a) => a.said.toLowerCase()).join(" ");
  const usedMust = spec.success.mustUse.every((w) => words(all).includes(w.toLowerCase()));
  const well = state.answered.length >= spec.success.minAnswered && usedMust;
  const saidWell = state.answered.filter((a) => !a.recast).slice(0, 2).map((a) => a.said);
  const fix = state.answered.find((a) => a.fix)?.fix;
  const practise_uz = fix
    ? `Bitta narsani mashq qil: «${fix}»`
    : state.stuckOn.length
      ? "Keyingi safar shu savolga o‘zing javob berib ko‘r."
      : undefined;
  const uz = well
    ? `Zo‘r suhbat bo‘ldi! Sen ${num(state.answered.length)} savolga inglizcha javob berding.`
    : "Yaxshi urinding! Bu suhbatni keyinroq yana bir marta qilamiz.";
  return { answered: state.answered.length, well, saidWell, ...(practise_uz ? { practise_uz } : {}), uz };
}
/** the model-answer lead after two misses (a fixed, pre-voiced line) */
export const MODEL_LEAD_UZ = "Hechqisi yo‘q, mana shunday deyish mumkin.";

/**
 * Every Uzbek line the runner can say in this talk (the tutor's own voice, pre-voiced like any lesson line): the
 * intro, each turn's hint in its three forms (stuck / silent / Uzbek answer), the model lead, the outro alone (left
 * early) and every recap + outro. English lines are not here: they go to the English voice.
 */
export function talkUzLines(spec: ConverseStep): { text: string; emotion: "happy" | "encouraging" | "excited"; kind: "intro" | "hint" | "outro" | "recap" }[] {
  const out: ReturnType<typeof talkUzLines> = [{ text: spec.intro, emotion: "happy", kind: "intro" }];
  for (const t of spec.turns)
    for (const uz of [t.hint_uz, `Eshitmadim. ${t.hint_uz}`, `O‘zbekcha tushundim! Endi inglizcha ayt. ${t.hint_uz}`]) out.push({ text: firstTwo(uz), emotion: "encouraging", kind: "hint" });
  out.push({ text: MODEL_LEAD_UZ, emotion: "encouraging", kind: "hint" });
  out.push({ text: spec.outro, emotion: "encouraging", kind: "outro" });
  const most = Math.min(spec.turns.length, spec.maxTurns);
  for (let n = spec.success.minAnswered; n <= most; n++)
    out.push({ text: `Zo‘r suhbat bo‘ldi! Sen ${num(n)} savolga inglizcha javob berding. ${spec.outro}`, emotion: "excited", kind: "recap" });
  out.push({ text: `Yaxshi urinding! Bu suhbatni keyinroq yana bir marta qilamiz. ${spec.outro}`, emotion: "excited", kind: "recap" });
  return out;
}

const UZ_NUM = ["nol", "bitta", "ikkita", "uchta", "to‘rtta", "beshta", "oltita", "yettita", "sakkizta", "to‘qqizta", "o‘nta"];
const num = (n: number) => UZ_NUM[n] ?? String(n);

function advance(spec: ConverseStep, st: ConverseState, say: Line[], source: TurnResult["source"], extra: Partial<TurnResult> = {}): TurnResult {
  const next = st.turn + 1;
  const out = st.spoken >= spec.maxTurns || next >= spec.turns.length;
  if (out) {
    const recap = recapOf(spec, st);
    const state = { ...st, done: true };
    return { state, say, uz: `${recap.uz} ${spec.outro}`.trim(), source, done: true, recap, ...extra };
  }
  const ask = fill(spec.turns[next].ask, { name: st.memory.name });
  const state = { ...st, turn: next, misses: 0, history: [...st.history, ...say.map((l) => ({ who: "tutor" as const, en: l.en })), { who: "tutor" as const, en: ask.en }] };
  return { state, say: [...say, ask], source, done: false, ...extra };
}

/** one learner utterance → the tutor's next move */
export async function converseTurn(spec: ConverseStep, state: ConverseState, transcript: string, opts: { llm?: LLM } = {}): Promise<TurnResult> {
  if (state.done) return { state, say: [], source: "script", done: true };
  const turn = spec.turns[state.turn];
  const st: ConverseState = { ...state, spoken: state.spoken + 1, history: [...state.history, { who: "child", en: transcript }] };
  const h = hear(turn, transcript);

  if (h.kind === "answer") {
    const memory = { ...st.memory, ...(h.slots.name ? { name: h.slots.name } : {}) };
    const react = /^no\b/.test(h.pattern) && turn.no ? turn.no : turn.react;
    return advance(spec, { ...st, memory, answered: [...st.answered, { turnId: turn.id, said: transcript.trim() }] }, [fill(react, { ...memory, ...h.slots })], "script");
  }
  if (h.kind === "trap") {
    const slots = { ...st.memory, ...h.slots };
    const recast = fill(h.trap.recast, slots);
    const fix = fill({ en: h.trap.fix, say: h.trap.fix, uz: h.trap.fix }, slots).en;
    return advance(
      spec,
      { ...st, answered: [...st.answered, { turnId: turn.id, said: transcript, recast: recast.en, fix }], mistakes: [...st.mistakes, h.trap.mistake] },
      [recast],
      "script",
    );
  }

  // unmatched English → let the LLM try (it can understand free answers and off-topic lines)
  if (h.kind === "unclear" && opts.llm) {
    const r = await askLlm(opts.llm, spec, st, transcript);
    if (r && (r.answered || r.off_topic)) {
      const line: Line = { en: r.reply_en, say: r.reply_say, uz: r.reply_uz };
      if (r.answered) {
        const answered = [...st.answered, { turnId: turn.id, said: transcript, ...(r.recast_en ? { recast: r.recast_en, fix: r.recast_en } : {}) }];
        return advance(spec, { ...st, answered, mistakes: r.recast_en ? [...st.mistakes, "llm-recast"] : st.mistakes }, [line], "llm");
      }
      // off-topic: one friendly line, then the same question again (counts as a turn, not a miss)
      return { state: { ...st, history: [...st.history, { who: "tutor", en: line.en }] }, say: [line, turn.ask], source: "llm", done: st.spoken >= spec.maxTurns };
    }
  }

  // stuck path: hint + starters, the same question once more; a second miss → model answer and move on
  const misses = st.misses + 1;
  if (misses >= 2) {
    return advance(spec, { ...st, misses, stuckOn: [...st.stuckOn, turn.id] }, [turn.model], h.kind === "unclear" && opts.llm ? "fallback" : "script", {
      lead_uz: MODEL_LEAD_UZ,
    });
  }
  const uz =
    h.kind === "silent"
      ? `Eshitmadim. ${turn.hint_uz}`
      : h.kind === "uzbek"
        ? `O‘zbekcha tushundim! Endi inglizcha ayt. ${turn.hint_uz}`
        : turn.hint_uz;
  return {
    state: { ...st, misses },
    say: [turn.ask],
    lead_uz: firstTwo(uz),
    starters: turn.starters,
    source: h.kind === "unclear" && opts.llm ? "fallback" : "script",
    done: false,
  };
}

const firstTwo = (s: string) => s.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");

/** a scripted fake LLM for tests and MOCK_AI: returns the queued JSON replies in order */
export function mockConverseLlm(replies: (LlmReply | string)[]): LLM {
  let i = 0;
  const next = () => {
    const r = replies[i++];
    return typeof r === "string" ? r : JSON.stringify(r ?? {});
  };
  return {
    complete: async () => next(),
    async *stream() {
      yield next();
    },
  };
}

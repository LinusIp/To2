import { describe, expect, it } from "vitest";
import { words } from "@/config/courses/english/speaking/match";
import { LESSON_CONVERSATIONS, SPEAKING_CONVERSATIONS } from "@/config/courses/english/converse/specs";
import { converseMessages, converseTurn, hear, matchPattern, mockConverseLlm, startConverse, type ConverseStep, type LlmReply } from "./converse";

const TO_BE = LESSON_CONVERSATIONS["en-to-be"];
const FIRST = SPEAKING_CONVERSATIONS.firstSteps;

async function run(spec: ConverseStep, said: string[], llm?: ReturnType<typeof mockConverseLlm>) {
  let { state } = startConverse(spec);
  const out = [];
  for (const t of said) {
    const r = await converseTurn(spec, state, t, { llm });
    out.push(r);
    state = r.state;
    if (r.done) break;
  }
  return out;
}

describe("matchPattern", () => {
  const m = (said: string, p: string) => matchPattern(words(said), p);
  it("captures names, numbers and free words", () => {
    expect(m("my name is aziz", "my name is {name}")).toEqual({ name: "Aziz" });
    expect(m("um I am twelve", "i am {number}")).toEqual({ number: "twelve" });
    expect(m("I have a cat", "i have a {any}")).toEqual({ any: "cat" });
    expect(m("a sandwich please", "a {any}")).toEqual({ any: "sandwich" });
    expect(m("ey zed ay zed", "{letters}")).toEqual({ letters: "A-Z-I-Z" });
    expect(m("yes", "i am {number}")).toBeNull();
  });
});

describe("hear", () => {
  const turn = TO_BE.turns[2]; // How old are you?
  it("sorts every kind of answer", () => {
    expect(hear(turn, "I am twelve").kind).toBe("answer");
    expect(hear(turn, "I have twelve").kind).toBe("trap");
    expect(hear(turn, "").kind).toBe("silent");
    expect(hear(turn, "bilmayman").kind).toBe("stuck");
    expect(hear(turn, "I don't know").kind).toBe("stuck");
    expect(hear(turn, "men o‘n ikki yoshdaman").kind).toBe("uzbek");
    expect(hear(turn, "Minecraft is cool").kind).toBe("unclear");
  });
});

describe("converseTurn — scripted", () => {
  it("happy path: reacts with the child's own words, keeps going, ends with a recap", async () => {
    const r = await run(TO_BE, ["I am Aziz", "yes I am", "I am twelve", "yes she is"]);
    expect(r[0].say.map((l) => l.en)).toEqual(["Hi, Aziz! Nice to meet you.", "Are you a pupil?"]);
    expect(r[2].say[0].en).toBe("Twelve? Cool!");
    const last = r[r.length - 1];
    expect(last.done).toBe(true);
    expect(last.recap).toMatchObject({ answered: 4, well: true });
    expect(last.uz).toMatch(/to‘rtta savolga/);
    expect(r.every((x) => x.source === "script")).toBe(true);
  });

  it("recasts a mistake without stopping the talk", async () => {
    const r = await run(TO_BE, ["my name is Aziz", "I am pupil"]);
    expect(r[1].say[0].en).toBe("Yes, you are a pupil! I am a pupil.");
    expect(r[1].say[1].en).toBe("How old are you?");
    expect(r[1].state.mistakes).toEqual(["article-missing"]);
  });

  it("remembers the name for later lines", async () => {
    const r = await run(FIRST, ["I am Malika", "fine", "eleven"]);
    expect(r[1].say[1].en).toBe("How old are you, Malika?");
    expect(r[2].say[0].en).toBe("Eleven! Cool.");
  });

  it("stuck: Uzbek hint + starters, the same question again; twice → models it and moves on", async () => {
    const r = await run(TO_BE, ["", "bilmayman"]);
    expect(r[0].lead_uz).toMatch(/^Eshitmadim/);
    expect(r[0].starters).toEqual(["I am …", "My name is …"]);
    expect(r[0].say[0].en).toBe(TO_BE.turns[0].ask.en);
    expect(r[1].say.map((l) => l.en)).toEqual(["I am Aziz.", "Are you a pupil?"]);
    expect(r[1].lead_uz).toMatch(/Hechqisi yo‘q/);
    expect(r[1].state.stuckOn).toEqual(["who"]);
  });

  it("answers in Uzbek get an Uzbek nudge to say it in English", async () => {
    const [r] = await run(TO_BE, ["men Azizman"]);
    expect(r.lead_uz).toMatch(/O‘zbekcha tushundim/);
  });

  it("a struggling child still gets a kind recap and one thing to practise", async () => {
    const r = await run(TO_BE, ["", "", "I am pupil", "", "", "no"]);
    const last = r[r.length - 1];
    expect(last.done).toBe(true);
    expect(last.recap?.well).toBe(false);
    expect(last.recap?.practise_uz).toMatch(/pupil/);
  });
});

describe("converseTurn — LLM fallback (mocked)", () => {
  const reply = (p: Partial<LlmReply>): LlmReply => ({
    reply_en: "Minecraft is fun!",
    reply_say: "maynkraft iz fan!",
    reply_uz: "Maynkraft qiziq!",
    answered: false,
    off_topic: true,
    recast_en: null,
    ...p,
  });
  it("off-topic: one friendly line, then the same question", async () => {
    const llm = mockConverseLlm([reply({})]);
    const { state } = startConverse(FIRST);
    const r = await converseTurn(FIRST, state, "I love Minecraft", { llm });
    expect(r.source).toBe("llm");
    expect(r.say.map((l) => l.en)).toEqual(["Minecraft is fun!", FIRST.turns[0].ask.en]);
    expect(r.state.turn).toBe(0);
  });
  it("a free answer the script did not expect is understood and recast", async () => {
    const llm = mockConverseLlm([reply({ reply_en: "Oh, you are Timur! Nice name.", off_topic: false, answered: true, recast_en: "I am Timur." })]);
    const { state } = startConverse(FIRST);
    const r = await converseTurn(FIRST, state, "me Timur hello hello", { llm });
    expect(r.source).toBe("llm");
    expect(r.state.turn).toBe(1);
    expect(r.state.answered[0].recast).toBe("I am Timur.");
  });
  it("bad JSON twice → the scripted stuck path, never a crash", async () => {
    const llm = mockConverseLlm(["not json", "{\"reply_en\": 5}"]);
    const { state } = startConverse(FIRST);
    const r = await converseTurn(FIRST, state, "purple monkey eats bananas", { llm });
    expect(r.source).toBe("fallback");
    expect(r.starters?.length).toBeGreaterThan(1);
  });
  it("the LLM prompt carries the guardrails and the lesson words", () => {
    const { state } = startConverse(TO_BE);
    const [sys] = converseMessages(TO_BE, state, "hello");
    expect(sys.content).toMatch(/Use ONLY these words/);
    expect(sys.content).toMatch(/I am, you are/);
    expect(sys.content).toMatch(/Never ask for personal data/);
    expect(sys.content).toMatch(/at most 2 short sentences/);
  });
});

describe("conversation specs", () => {
  const all = { ...LESSON_CONVERSATIONS, ...SPEAKING_CONVERSATIONS };
  it("every English lesson has a planned conversation", () => {
    expect(Object.keys(LESSON_CONVERSATIONS).sort()).toEqual(["en-alphabet", "en-articles", "en-plurals", "en-pronouns", "en-to-be"]);
    expect(Object.keys(SPEAKING_CONVERSATIONS).sort()).toEqual(["firstSteps", "myWorld", "outAndAbout", "smallTalk"]);
  });
  for (const [id, spec] of Object.entries(all)) {
    it(`${id}: every model answer passes its own turn; lines stay short`, () => {
      for (const t of spec.turns) {
        expect(["answer", "trap"], `${id}/${t.id}: "${t.model.en}"`).toContain(hear(t, t.model.en).kind);
        for (const l of [t.ask, t.react, t.model, ...t.traps.map((x) => x.recast)])
          expect(l.en.split(/(?<=[.!?])\s+/).length, `${id}/${t.id}: ${l.en}`).toBeLessThanOrEqual(2);
        for (const s of t.starters) expect(hear(t, s.replace(/…/g, "Aziz")).kind, `${id}/${t.id} starter "${s}"`).not.toBe("unclear");
      }
    });
  }
});

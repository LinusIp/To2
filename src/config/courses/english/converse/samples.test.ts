// Sample conversations, produced by the REAL engine (src/lib/lesson/converse.ts) with a mocked LLM, written to
// docs/english/conversation-samples.md. The test fails when the doc is out of date; refresh with
//   WRITE=1 pnpm vitest run --maxWorkers=1 src/config/courses/english/converse/samples.test.ts
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { converseTurn, mockConverseLlm, startConverse, type ConverseStep, type LlmReply } from "@/lib/lesson/converse";
import { LESSON_CONVERSATIONS, SPEAKING_CONVERSATIONS } from "./specs";

const DOC = "docs/english/conversation-samples.md";

const llmLine = (en: string, say: string, uz: string, p: Partial<LlmReply> = {}): LlmReply => ({
  reply_en: en,
  reply_say: say,
  reply_uz: uz,
  answered: false,
  off_topic: true,
  recast_en: null,
  ...p,
});

interface Sample {
  title: string;
  child: string[];
  llm?: LlmReply[];
}

const SPEAKING_SAMPLES: Record<string, Sample[]> = {
  firstSteps: [
    { title: "Happy path", child: ["Hi, I am Aziz", "I'm fine, thanks", "I am twelve", "yes I do"] },
    { title: "Struggling child", child: ["", "bilmayman", "normal", "I have twelve", "yes"] },
    {
      title: "Off-topic child",
      child: ["Do you play Minecraft?", "My name is Timur", "good", "eleven", "no"],
      llm: [llmLine("Minecraft is fun! But first, what's your name?", "maynkraft iz fan! bat fyorst, uots yor neym?", "Maynkraft qiziq! Lekin avval, isming nima?")],
    },
  ],
  myWorld: [
    { title: "Happy path", child: ["I have a sister", "Her name is Malika", "I like drawing"] },
    { title: "Struggling child", child: ["i has a brother", "", "Jasur", "bilmayman", ""] },
    {
      title: "Off-topic child",
      child: ["What is your favourite car?", "I have two brothers", "Jasur", "I like football"],
      llm: [llmLine("I like fast cars! Now tell me: a brother or a sister?", "ay layk fast karz! nau tel mi: e brazer or e sister?", "Men tez mashinalarni yoqtiraman! Endi ayt: akang yoki opang bormi?")],
    },
  ],
  outAndAbout: [
    { title: "Happy path", child: ["Can I have a sandwich, please?", "Juice, please", "Here you are. Thank you!"] },
    { title: "Struggling child", child: ["give me sandwich", "", "water", "sank you"] },
    {
      title: "Off-topic child",
      child: ["How old are you?", "An apple, please", "tea please", "thank you"],
      llm: [llmLine("I am twenty! What would you like?", "ay em tuenti! uot vud yu layk?", "Men yigirma yoshdaman! Nima olasan?")],
    },
  ],
  smallTalk: [
    { title: "Happy path", child: ["Yes, it is cold", "It was fun", "I played football"] },
    { title: "Struggling child", child: ["", "yes", "it is good", "I play football"] },
    {
      title: "Off-topic child",
      child: ["I like my cat very much", "yes", "It was great", "I watched TV"],
      llm: [llmLine("Cats are cute! And the weather: is it cold today?", "kets ar kyut! end ze uezer: iz it kould tudey?", "Mushuklar yoqimli! Ob-havo-chi: bugun sovuqmi?")],
    },
  ],
};

const LESSON_SAMPLES: Record<string, string[]> = {
  "en-alphabet": ["My name is Aziz", "ey zed ay zed", "el ou el ey"],
  "en-pronouns": ["yes she is kind", "he is tall", "we are pupils"],
  "en-to-be": ["I am Aziz", "yes I am", "I am twelve", "yes she is"],
  "en-articles": ["a pen and a book", "a apple", "the sun"],
  "en-plurals": ["three book", "I have a cat", "twenty five"],
};

async function render(spec: ConverseStep, s: Sample): Promise<string> {
  const llm = s.llm ? mockConverseLlm(s.llm) : undefined;
  const start = startConverse(spec);
  const out: string[] = [`*Tutor (uz):* ${start.uz}`, `**Tutor:** ${start.say[0].en} — *${start.say[0].uz}*`];
  let state = start.state;
  for (const said of s.child) {
    out.push(`**Child:** ${said ? `“${said}”` : "*(silence)*"}`);
    const r = await converseTurn(spec, state, said, { llm });
    const tag = r.source === "script" ? "" : ` \`${r.source}\``;
    if (r.lead_uz) out.push(`*Tutor (uz):* ${r.lead_uz}${tag}`);
    for (const l of r.say) out.push(`**Tutor:** ${l.en} — *${l.uz}*${r.lead_uz ? "" : tag}`);
    if (r.starters) out.push(`*On screen:* ${r.starters.map((x) => `[${x}]`).join(" ")}`);
    if (r.uz) out.push(`*Tutor (uz):* ${r.uz}`);
    if (r.recap?.practise_uz) out.push(`*Recap — practise:* ${r.recap.practise_uz}`);
    state = r.state;
    if (r.done) break;
  }
  return out.map((l) => `> ${l}  `).join("\n");
}

async function build(): Promise<string> {
  const parts = [
    "# Sample conversations (generated)",
    "",
    "Produced by the conversation engine (`src/lib/lesson/converse.ts`) with the specs in",
    "`src/config/courses/english/converse/specs.ts`. The LLM is mocked: lines marked `llm` are what the live model",
    "would be asked to produce; everything else is scripted, matched and cached. Refresh:",
    "`WRITE=1 pnpm vitest run --maxWorkers=1 src/config/courses/english/converse/samples.test.ts`.",
    "",
    "## Speaking section — one conversation per case",
  ];
  for (const [id, samples] of Object.entries(SPEAKING_SAMPLES)) {
    const spec = SPEAKING_CONVERSATIONS[id];
    parts.push("", `### ${id} — ${spec.goal_uz}`);
    for (const s of samples) parts.push("", `**${s.title}**`, "", await render(spec, s));
  }
  parts.push("", "## In-lesson conversations — happy path");
  for (const [id, child] of Object.entries(LESSON_SAMPLES)) {
    const spec = LESSON_CONVERSATIONS[id];
    parts.push("", `### ${id} — ${spec.goal_uz}`, "", await render(spec, { title: "", child }));
  }
  return parts.join("\n") + "\n";
}

describe("conversation samples doc", () => {
  it("is up to date with the engine", async () => {
    const text = await build();
    if (process.env.WRITE === "1") writeFileSync(DOC, text);
    expect(readFileSync(DOC, "utf8").replace(/\r\n/g, "\n")).toBe(text);
  });
});

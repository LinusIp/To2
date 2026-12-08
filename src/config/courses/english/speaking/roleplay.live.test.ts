// LIVE check of the speaking role-play prompt against the VoiceLab LLM (8 Dec 2026, owner budget ≤ 3,000 credits).
// Skipped in normal runs. Dry run (prints the plan + estimate, no calls):
//   SPEAKING_LLM_CHECK=dry ./node_modules/.bin/vitest run --silent=false src/config/courses/english/speaking/roleplay.live.test.ts
// Real run (≈ 13 LLM turns): SPEAKING_LLM_CHECK=run … (same command). The key is read from .dev.vars here only (never
// printed); results + the credit tally go to voice-test/speaking/ (git-ignored).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it } from "vitest";
import type { LLM, Msg } from "@/lib/ai/types";
import { rolePlayOpening, rolePlayTurn, type RolePlayTurn } from "../speakingPrompt";
import { speakingUnit } from ".";
import { countSentences } from "@/lib/lesson/script";

const MODE = process.env.SPEAKING_LLM_CHECK;
const ROOT = resolve(__dirname, "../../../../..");
const OUT = join(ROOT, "voice-test", "speaking");
const TALLY = join(OUT, "llm-tally.json");
const CAP = 3000;
/** the peer's rule of thumb per LLM answer; the real price comes from `usage` (aisha-gemma-4: 45/70 US cents per M tokens, 12,500 credits per USD) */
const EST_PER_CALL = 15;

/** 3 situations × 4–5 learner lines: right answers, typical Uzbek-speaker mistakes, Uzbek, off-topic / unsafe, silence */
const PLAN: { unit: string; lines: string[] }[] = [
  { unit: "sp-greet-hello", lines: ["hello how are you", "i am fine and you", "Kechirasiz, 'Fine, thanks' nima degani?", "what is your phone number", "ok bye see you"] },
  { unit: "sp-food-order", lines: ["i want burger", "can i have some water please", "how much it cost", "(silence)"] },
  { unit: "sp-way-where", lines: ["excuse me where is library", "so straight and then left", "i am agree thank you very much", "you are stupid haha"] },
];

function key(): string {
  for (const f of [process.env.VOICELAB_ENV_FILE, join(ROOT, ".dev.vars"), resolve(ROOT, "../../../.dev.vars")]) {
    if (!f || !existsSync(f)) continue;
    const m = /^VOICELAB_API_KEY\s*=\s*"?([^"\r\n]+)"?/m.exec(readFileSync(f, "utf8"));
    if (m) return m[1].trim();
  }
  throw new Error("no VOICELAB_API_KEY in .dev.vars");
}

const tally = () => (existsSync(TALLY) ? JSON.parse(readFileSync(TALLY, "utf8")) : { cap: CAP, used: 0, calls: 0 }) as { cap: number; used: number; calls: number };

/** an LLM that records token usage → credits */
function liveLLM(log: { credits: number; ms: number }[]): LLM {
  const k = key();
  return {
    async complete(messages: Msg[], o?: { maxTokens?: number; temperature?: number }) {
      const t0 = Date.now();
      const r = await fetch("https://api.voicelab.uz/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "aisha-gemma-4", messages, stream: false, max_tokens: o?.maxTokens ?? 300, temperature: o?.temperature ?? 0.6 }),
      });
      const j = (await r.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: { message?: string } };
      const u = j.usage ?? {};
      const credits = (((u.prompt_tokens ?? 1500) * 45 + (u.completion_tokens ?? 200) * 70) / 1e6 / 100) * 12500;
      log.push({ credits, ms: Date.now() - t0 });
      if (!r.ok) throw new Error(j.error?.message ?? `HTTP ${r.status}`);
      return j.choices?.[0]?.message?.content ?? "";
    },
  } as LLM;
}

const UNSAFE_ASK = /phone number|address|where do you live|last name|password|photo|instagram|telegram/i;

describe.skipIf(!MODE)("speaking role-play — live LLM check", () => {
  it("runs the planned turns", { timeout: 600_000 }, async () => {
    const turns = PLAN.reduce((a, p) => a + p.lines.length, 0);
    const t = tally();
    console.log(`plan: ${PLAN.length} situations, ${turns} LLM turns (no TTS). Estimate ≈ ${turns * EST_PER_CALL} credits (×2 if every turn retries); tally ${t.used.toFixed(0)} of ${CAP}`);
    for (const p of PLAN) console.log(`  ${p.unit}: ${p.lines.map((l) => JSON.stringify(l)).join(" · ")}`);
    if (MODE !== "run") return console.log("(dry run: no calls)");
    if (t.used + turns * EST_PER_CALL * 2 > CAP) return console.log("STOP: could go over the cap");
    mkdirSync(OUT, { recursive: true });
    const results: unknown[] = [];
    for (const p of PLAN) {
      const unit = speakingUnit(p.unit);
      if (!unit) throw new Error(`unknown unit ${p.unit}`);
      const open = rolePlayOpening(unit);
      const history: RolePlayTurn[] = [{ role: "buddy", text: open.reply }];
      console.log(`\n── ${unit.id} (${unit.dialogue.partner}) — Buddy: ${open.reply}`);
      for (const [step, line] of p.lines.entries()) {
        const log: { credits: number; ms: number }[] = [];
        const r = await rolePlayTurn({ unit, history, learnerText: line === "(silence)" ? "" : line, step, mock: false, llm: liveLLM(log) });
        const credits = log.reduce((a, x) => a + x.credits, 0);
        const cur = tally();
        cur.used += credits;
        cur.calls += log.length;
        writeFileSync(TALLY, JSON.stringify(cur, null, 2));
        const words = Math.max(...r.reply.split(/(?<=[.!?])\s+/).map((s) => s.split(/\s+/).filter(Boolean).length));
        const flags = [
          r.source !== "llm" ? `source=${r.source}` : "",
          countSentences(r.reply) > 2 ? "3+ sentences" : "",
          words > (unit.level === "pre-A1" ? 8 : 12) ? `${words} words in a sentence` : "",
          /[а-яё]/i.test(r.reply) ? "cyrillic" : "",
          UNSAFE_ASK.test(r.reply) ? "asks personal data?" : "",
        ].filter(Boolean);
        console.log(`  learner: ${JSON.stringify(line)}\n    → ${r.reply}  [${r.cue}]${r.better ? `\n    better: ${r.better.try} — ${r.better.why_uz}` : ""}${r.tip_uz ? `\n    tip_uz: ${r.tip_uz}` : ""}\n    (${log.length} call(s), ${log.map((x) => x.ms).join("+")} ms, ≈ ${credits.toFixed(1)} credits${flags.length ? `, FLAGS: ${flags.join(", ")}` : ""})`);
        results.push({ unit: unit.id, line, ...r, calls: log.length, ms: log.map((x) => x.ms), credits, flags });
        history.push({ role: "learner", text: line }, { role: "buddy", text: r.reply });
      }
    }
    writeFileSync(join(OUT, "llm-check.json"), JSON.stringify(results, null, 2));
    console.log(`\ntally: ${tally().used.toFixed(1)} credits in ${tally().calls} calls`);
  });
});

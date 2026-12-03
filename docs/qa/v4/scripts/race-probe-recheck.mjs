// To2-qa v4: plays Tezkor hisob at REAL speed (no ?ts) through 2 laps — right, right, right (super boost), wrong
// (spin-out), then right — and records a 50 ms trace of both cars, the lap/checkpoint, nitro chain and the question.
// Checks: spin-out ≈ 0.8 s of no movement, super boost after 3 right, the missed question comes back 2 checkpoints
// later, Blokbek never > 15 % ahead, XP = 10 + 2×right + 5 win + 5 record (×2 daily), the record on the next start.
//   node docs/qa/v4/scripts/race-probe.mjs http://localhost:5218 [calm]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [BASE = "http://localhost:5218", calmArg] = process.argv.slice(2);
const CALM = calmArg === "calm";
const OUT = "docs/qa/v4/recheck/race";
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const say = (...a) => {
  const l = a.join(" ");
  log.push(l);
  console.log(l);
};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage();
page.on("pageerror", (e) => say("[pageerror]", e.message));
const tts = [];
await page.route("**/api/tts**", (r) => (tts.push(r.request().url()), r.fulfill({ status: 204 })));
await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
let qs = [];
page.on("response", async (res) => {
  if (!res.url().includes("/api/games?game=speed")) return;
  const j = await res.json().catch(() => null);
  qs = [...qs, ...(j?.questions ?? [])];
});
const finishes = [];
page.on("request", (r) => r.url().endsWith("/api/games/race") && r.method() === "POST" && finishes.push(r.postDataJSON()));
const finishRes = [];
page.on("response", async (r) => r.url().endsWith("/api/games/race") && r.request().method() === "POST" && finishRes.push(await r.json().catch(() => null)));

await page.goto("/games/speed?skill=nat-mul");
await page.getByTestId("race-go").waitFor();
await page.waitForFunction(() => !document.querySelector('[data-testid="race-go"]')?.hasAttribute("disabled"), null, { timeout: 30000 });
if (CALM) await page.getByTestId("speed-untimed").check({ force: true });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/${CALM ? "calm-" : ""}1-start.png` });
say("start: record =", await page.getByTestId("race-record").textContent(), "| Blokbek time =", await page.getByTestId("race-bot-time").textContent().catch(() => "-"));
await page.getByTestId("race-go").click();
await page.evaluate(() => {
  const w = window;
  w.__rt = [];
  const t0 = performance.now();
  const g = (id, a) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute(a);
  const tx = (id) => document.querySelector(`[data-testid="${id}"]`)?.textContent?.trim() ?? "";
  setInterval(() => {
    w.__rt.push({ t: Math.round(performance.now() - t0), phase: g("race-run", "data-phase"), me: +g("race-me", "data-pos"), bot: +g("race-bot", "data-pos"), lap: tx("race-lap"), cp: tx("race-progress"), chain: g("race-nitro", "data-chain"), q: tx("game-question"), reveal: tx("race-reveal"), clock: tx("race-clock") });
  }, 50);
});
const answer = async (right) => {
  const text = (await page.getByTestId("game-question").textContent())?.trim();
  const q = [...qs].reverse().find((x) => x.q.trim() === text);
  const labels = await page.getByTestId("game-choice").allTextContents();
  const want = q.choices[q.correct];
  const k = right ? labels.indexOf(want) : labels.findIndex((l) => l.trim() !== want);
  await page.getByTestId("game-choice").nth(k).click();
  return { text, want, labels };
};
const plan = [true, true, true, false]; // then all right
const answered = [];
let shotRace = false;
while ((await page.getByTestId("race-result").count()) === 0) {
  const q = page.getByTestId("game-question");
  const text = (await q.textContent({ timeout: 100 }).catch(() => null))?.trim();
  const enabled = await page.getByTestId("game-choice").first().isEnabled().catch(() => false);
  if (text && enabled && answered[answered.length - 1]?.text !== text) {
    await page.waitForTimeout(answered.length === 0 ? 1200 : 700); // think a little, like a child
    const right = plan[answered.length] ?? true;
    const cp = await page.getByTestId("race-progress").textContent();
    const a = await answer(right);
    answered.push({ ...a, right, cp, at: Date.now() });
    if (!right) {
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${OUT}/${CALM ? "calm-" : ""}3-wrong.png` });
    }
    if (!shotRace && answered.length === 2) {
      shotRace = true;
      await page.screenshot({ path: `${OUT}/${CALM ? "calm-" : ""}2-race.png` });
    }
  }
  await page.waitForTimeout(40);
  if (answered.length > 30) break;
}
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/${CALM ? "calm-" : ""}4-result.png` });
const rt = await page.evaluate(() => window.__rt);
fs.writeFileSync(`${OUT}/${CALM ? "calm-" : ""}trace.json`, JSON.stringify({ answered, rt }));
say("answers:", answered.map((a) => `${a.cp}:${a.right ? "R" : "W"}(${a.text})`).join(" "));
// spin-out: after the wrong answer, how long does my car stand still?
const wrong = answered.find((a) => !a.right);
if (wrong) {
  const i0 = rt.findIndex((r) => r.reveal);
  let still = 0;
  for (let i = i0; i < rt.length - 1 && rt[i + 1].me === rt[i].me; i++) still = rt[i + 1].t - rt[i0].t;
  say(`spin-out: my car stood still ≈ ${still} ms after the reveal appeared (rule: 800 ms; calm: none)`);
  const back = answered.findIndex((a, i) => i > answered.indexOf(wrong) && a.text === wrong.text);
  say(`requeue: missed "${wrong.text}" at checkpoint ${wrong.cp}; came back at ${back >= 0 ? answered[back].cp : "never"} (rule: 2 checkpoints later)`);
}
const chains = [...new Set(rt.map((r) => r.chain))];
say("nitro chain values seen:", JSON.stringify(chains));
const lead = Math.max(...rt.filter((r) => r.phase === "racing").map((r) => r.bot - r.me));
say(`Blokbek's biggest lead over me: ${(lead * 100).toFixed(1)} % of the race (rule: ≤ 15 %)`);
const laps = [...new Set(rt.map((r) => r.lap))];
say("laps shown:", JSON.stringify(laps), "| checkpoints shown:", JSON.stringify([...new Set(rt.map((r) => r.cp))]));
const res = page.getByTestId("race-result");
const won = (await res.getAttribute("data-won")) === "1";
const record = (await res.getAttribute("data-record")) === "1";
const right = Number((await page.getByTestId("race-stat-right").textContent()).split("/")[0]);
const xp = Number((await page.getByTestId("race-stat-xp").textContent()).replace(/\D/g, ""));
const base = 10 + 2 * right + (won ? 5 : 0) + (record ? 5 : 0);
say(`result: won=${won} record=${record} right=${right} xp=${xp}; formula 10+2×${right}+${won ? 5 : 0}+${record ? 5 : 0} = ${base} (×2 daily = ${base * 2}) → ${xp === base || xp === base * 2 ? "OK" : "MISMATCH"}`);
say("POST /api/games/race:", JSON.stringify(finishes), "→", JSON.stringify(finishRes));
await page.waitForLoadState("networkidle").catch(() => {});
await page.goto("/games/speed?skill=nat-mul");
await page.waitForFunction(() => !document.querySelector('[data-testid="race-go"]')?.hasAttribute("disabled"), null, { timeout: 30000 });
await page.waitForTimeout(1500);
say("next start: record =", await page.getByTestId("race-record").textContent());
say("TTS requests:", tts.length);
fs.writeFileSync(`${OUT}/${CALM ? "calm-" : ""}probe.log`, log.join("\n") + "\n");
await b.close();

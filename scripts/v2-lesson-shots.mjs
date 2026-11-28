// v2 lesson + practice screenshots (REPORT.md "v2 lesson & practice"), 390×844 like docs/mockups/v2.
// Dev/mock server only, 0 credits (TTS stubbed → captions-only lessons, mock AI).
//   node scripts/v2-lesson-shots.mjs http://localhost:5199 docs/screenshots/v2/lesson [prefix]
// Each state twice: normal and "big" (text 150 % + calm, the inclusive settings in localStorage).
import fs from "node:fs";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:5199";
const out = process.argv[3] ?? "docs/screenshots/v2/lesson";
const prefix = process.argv[4] ?? "";
fs.mkdirSync(out, { recursive: true });
const SKILL = "frac-add-unlike";
const browser = await chromium.launch({ headless: true });

async function page(big, characterId = "lola") {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await p.addInitScript((b) => {
    localStorage.setItem("to2-a11y", JSON.stringify(b ? { textScale: 1.5, calm: true, asked: true } : { asked: true }));
  }, big);
  const r = await p.request.post(`${base}/api/user`, { data: { nickname: "Aziz", grade: 6, characterId } });
  if (!r.ok()) throw new Error(`/api/user ${r.status()}`);
  return { ctx, p };
}
const shot = async (p, name, full = false) => {
  await p.screenshot({ path: `${out}/${prefix}${name}.png`, fullPage: full });
  console.log("saved", `${prefix}${name}`);
};

for (const big of [false, true]) {
  const tag = big ? "-big" : "";
  // ---- lesson ----
  {
    const { ctx, p } = await page(big);
    await p.goto(`${base}/lesson/${SKILL}`, { waitUntil: "networkidle" });
    await p.getByRole("button", { name: /Darsni boshlash/ }).first().waitFor({ timeout: 60_000 });
    await p.waitForTimeout(2500);
    await shot(p, `lesson-start${tag}`);
    await p.getByRole("button", { name: /Darsni boshlash/ }).first().click();
    await p.getByRole("img", { name: /Qadam [2-9]\// }).waitFor({ timeout: 60_000 });
    await p.waitForTimeout(1500);
    await shot(p, `lesson-talking${tag}`);
    // the first question of the lesson: an answer field or choices
    const ans = p.locator('[aria-label="Javobing"], [role="radio"]').first();
    await ans.waitFor({ timeout: 90_000 });
    await p.waitForTimeout(800);
    await shot(p, `lesson-answer${tag}`);
    // a wrong answer → the friendly hint (never red)
    if (await p.locator('[aria-label="Javobing"]').count()) {
      await p.getByLabel("Javobing").fill("99999");
      await p.getByLabel("Javobing").press("Enter");
    } else {
      await p.getByRole("radio").last().click();
      await p.getByRole("button", { name: "Tekshir" }).click();
    }
    await p.getByRole("status").filter({ hasText: /urinib/ }).first().waitFor({ timeout: 15_000 }).catch(() => {});
    await p.waitForTimeout(400);
    await shot(p, `lesson-wrong${tag}`);
    await ctx.close();
  }
  // ---- practice ----
  {
    const { ctx, p } = await page(big);
    const answers = [];
    p.on("response", async (res) => {
      if (res.url().includes("/api/practice") && res.ok()) answers.push((await res.json()).problem);
    });
    await p.goto(`${base}/practice/${SKILL}`, { waitUntil: "networkidle" });
    await p.getByTestId("quiz-question").waitFor({ timeout: 60_000 });
    await p.waitForTimeout(1200);
    await shot(p, `practice-question${tag}`);
    const pr = answers[answers.length - 1];
    // wrong → hint
    if (pr.expect.kind === "choice") {
      await p.getByRole("radio").filter({ hasNotText: pr.expect.answer }).first().click();
      await p.getByRole("button", { name: "Tekshir" }).click();
    } else {
      await p.getByLabel("Javobing").fill("99999");
      await p.getByLabel("Javobing").press("Enter");
    }
    await p.waitForTimeout(900);
    await shot(p, `practice-wrong${tag}`);
    // right → the green banner
    if (pr.expect.kind === "choice") {
      await p.getByRole("radio").filter({ has: p.getByText(pr.expect.answer, { exact: true }) }).first().click();
      await p.getByRole("button", { name: "Tekshir" }).click();
    } else {
      await p.getByLabel("Javobing").fill(pr.expect.answer);
      await p.getByLabel("Javobing").press("Enter");
    }
    await p.waitForTimeout(250);
    await shot(p, `practice-correct${tag}`);
    await ctx.close();
  }
}
await browser.close();

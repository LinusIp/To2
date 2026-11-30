// 390×844 shots of the practice screen states (To2-ui-ux/practice, mockup docs/mockups/v2/6-mashq.png):
//   node scripts/practice-shots.mjs [baseUrl=http://localhost:5193] [outDir=docs/screenshots/v2/phaseB-practice]
// Mock mode, TTS stubbed (204), 0 credits. Real generator problems, except the "tiles-mockup" shots: there /api/practice
// is answered with the mockup's own question (2/7 + 3/7, four choices) so the shot can sit next to the PNG.
// The answer is still checked by the real /api/answer.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] ?? "http://localhost:5193";
const OUT = process.argv[3] ?? "docs/screenshots/v2/phaseB-practice";
fs.mkdirSync(OUT, { recursive: true });

const MOCK_PROBLEM = {
  skillId: "frac-add-like",
  q: "2/7 + 3/7 = ?",
  expect: { kind: "choice", answer: "5/7", choices: ["2/7", "5/7", "5/14", "3/7"] },
  hint: "Maxraj bir xil — faqat suratlarni qo'shamiz.",
  key: "frac-add-like#mock",
};

const browser = await chromium.launch();

async function open(route, { mockProblem = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, baseURL: BASE });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  let last = null;
  if (mockProblem) await page.route("**/api/practice**", (r) => r.fulfill({ json: { problem: MOCK_PROBLEM } }));
  page.on("response", async (res) => {
    if (res.url().includes("/api/practice") && res.ok()) last = (await res.json()).problem;
  });
  const r = await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 7, characterId: "lola" } });
  if (!r.ok()) console.warn("guest failed", r.status());
  await page.goto(route, { waitUntil: "load" });
  await page.getByTestId("quiz-question").and(page.locator("[data-key]:not([data-key=''])")).waitFor();
  await page.waitForTimeout(800);
  return { ctx, page, problem: () => last };
}
const shot = async (page, name) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log(name);
};
const typeKeys = async (page, s) => {
  for (const ch of s) await page.locator(`[data-key="${ch === "-" ? "−" : ch === "." ? "," : ch}"]`).click();
};

// 1) keypad: empty, then typed
{
  const { ctx, page, problem } = await open("/practice/frac-add-unlike");
  await shot(page, "keypad-empty");
  const p = problem();
  if (p.expect.kind !== "choice") {
    await typeKeys(page, "12/5");
    await shot(page, "keypad-typed");
    // 2) wrong → the soft hint, no red
    await page.getByRole("button", { name: "Tekshir" }).click();
    await page.getByText("Maslahat:").waitFor();
    await shot(page, "keypad-wrong-hint");
    // 3) second miss → "Ko‘rsatib ber" + "Darsni qayta ko'rish"
    await page.getByRole("button", { name: "Tekshir" }).click();
    await page.getByTestId("quiz-show-me").waitFor();
    await shot(page, "keypad-two-misses");
    await page.getByTestId("quiz-show-me").click();
    await shot(page, "keypad-revealed");
    // 4) next question, answered right
    await page.getByRole("button", { name: "Keyingi savol" }).click();
    await page.waitForTimeout(1200);
    const q = problem();
    if (q.expect.kind !== "choice") {
      await typeKeys(page, q.expect.answer);
      await page.getByRole("button", { name: "Tekshir" }).click();
      await page.getByText("Barakalla! To'g'ri!").waitFor();
      await shot(page, "keypad-right");
    }
  }
  await ctx.close();
}

// 5) tiles with the mockup's question: selected, wrong, right
{
  const { ctx, page } = await open("/practice/frac-add-unlike", { mockProblem: true });
  await shot(page, "tiles-mockup-idle");
  await page.keyboard.press("1"); // keys 1–4 pick a tile
  await shot(page, "tiles-mockup-selected");
  await page.getByRole("button", { name: "Tekshir" }).click();
  await page.getByText("Maslahat:").waitFor();
  await shot(page, "tiles-mockup-wrong-hint");
  await page.getByRole("button", { name: /^5\/7/ }).click();
  await page.getByRole("button", { name: "Tekshir" }).click();
  await page.getByText("Barakalla! To'g'ri!").waitFor();
  await shot(page, "tiles-mockup-right");
  await ctx.close();
}

// 6) tiles from a real generator (div-rules always has choices)
{
  const { ctx, page } = await open("/practice/div-rules");
  await shot(page, "tiles-div-rules");
  await ctx.close();
}

await browser.close();

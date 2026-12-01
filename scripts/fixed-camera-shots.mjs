// The fixed lesson camera (user decision, 1 Dec): rest / writing / question / answer at 390×844 must show the SAME
// framing. Saves the four shots plus a 2×2 sheet, and prints the world transform + stage size in each state — the
// script fails if any of them differ. Mock dev server; 0 VoiceLab credits (TTS stubbed → captions only).
//   node scripts/fixed-camera-shots.mjs http://localhost:5212 docs/screenshots/v4/stage/fixed [skill=nat-mul]
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [base = "http://localhost:5212", out = "docs/screenshots/v4/stage/fixed", skill = "nat-mul"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post(`${base}/api/user`, { data: { nickname: "Fixed", grade: 6, characterId: "ziyo" } });
await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
await page.goto(`${base}/lesson/${skill}?ui=v4&speed=2`, { waitUntil: "load" });
await Promise.race([page.waitForSelector('[data-testid="start"]', { timeout: 60000 }).then((b) => b.click()), page.waitForSelector('[data-ready="1"]', { timeout: 60000 })]);
await page.waitForSelector('[data-ready="1"]', { timeout: 60000 });

const frame = () =>
  page.evaluate(() => {
    const world = document.querySelector(".lesson-stage > div");
    const box = document.querySelector(".lesson-stage-box")?.getBoundingClientRect();
    return `${world?.style.transform} | stage ${Math.round(box?.width ?? 0)}×${Math.round(box?.height ?? 0)}`;
  });
const frames = {};
const shot = async (name) => {
  frames[name] = await frame();
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name.padEnd(10), frames[name]);
};

await page.waitForTimeout(1500);
await shot("1-rest");
await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 90000 });
await page.waitForTimeout(1800);
await shot("2-writing");
await page.waitForSelector('[data-panel="ask"], [data-panel="type"]', { timeout: 120000 });
await page.waitForTimeout(1200);
await shot("3-question");
const panel = await page.getAttribute('[data-testid="stage-lesson"]', "data-panel");
const right = await page.evaluate(() => window.__lesson?.state().ask?.step.expect.answer ?? "");
if (panel === "ask") await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: right, exact: true }).click();
else {
  for (const ch of right) await page.getByTestId(`key-${ch === "/" ? "slash" : ch}`).click();
  await page.getByTestId("send").click();
}
await page.waitForSelector('[data-panel="right"]', { timeout: 30000 });
await page.waitForTimeout(1200);
await shot("4-answer");
await browser.close();

const distinct = new Set(Object.values(frames));
console.log(distinct.size === 1 ? "SAME FRAMING in all four states" : "FRAMING DIFFERS");
if (distinct.size !== 1) process.exit(1);

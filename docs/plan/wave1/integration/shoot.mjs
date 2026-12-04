// Integration check (integration/v5-ui): phone shots 390×844, DPR 1, of /home, /tower/kasrlar (long unit → stacked
// island tiles), a lesson mid-board, /profile, /settings. Mock AI only: /api/tts + /api/stt → 204 (0 VoiceLab calls).
// Needs the built app served with MOCK_AI=1 (`pnpm build && pnpm start --port 4173`).
// Run (repo root): BASE=http://localhost:4173 PW_CHROMIUM=/opt/pw-browsers/chromium node docs/plan/wave1/integration/shoot.mjs
import { createRequire } from "node:module";

const require = createRequire(new URL("../../../../package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const OUT = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
const BASE = process.env.BASE ?? "http://localhost:4173";
// the e2e demo learner: Natural sonlar + fraction basics done, so Kasrlar is a long unit in progress
const KAS = ["nat-place-value", "nat-add-sub", "nat-mul", "nat-div", "frac-intro", "frac-add-like", "frac-equivalent", "gcd", "lcm", "primes"];

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await ctx.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await ctx.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
await ctx.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
const r = await ctx.request.post(BASE + "/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "blokbek" } });
if (!r.ok()) throw new Error("guest " + r.status());
for (const skillId of KAS)
  for (let i = 0; i < 8; i++)
    await ctx.request.post(BASE + "/api/answer", { data: { skillId, expect: { kind: "number", answer: "1" }, given: "1", source: "practice", hintUsed: false, firstTry: true } });

const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
const settle = async (ms = 1200) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};
const shots = [];
const shot = async (name, note) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  shots.push({ name: `${name}.png`, url: page.url().replace(BASE, ""), note });
};

await page.goto(BASE + "/home", { waitUntil: "load" });
await settle(2000);
await shot("home", "home after seeding progress");

await page.goto(BASE + "/tower/kasrlar", { waitUntil: "load" });
await page.locator('[data-testid^="stop-"]').first().waitFor({ timeout: 30000 });
await settle(1500);
const tiles = await page.evaluate(() => [...document.querySelectorAll('img[src*="/ui/island/"]')].map((i) => i.getAttribute("src").split("/").pop()));
await shot("unit-kasrlar", `opens on the current stop; island pieces: ${tiles.join(", ")}`);
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await page.waitForTimeout(600);
await shot("unit-kasrlar-bottom", "scrolled to the bottom: tile pieces stacked down to the bottom piece");

await page.goto(BASE + "/lesson/frac-add-unlike", { waitUntil: "load" });
const start = page.getByTestId("start");
await start.waitFor({ state: "visible", timeout: 30000 }).catch(() => {});
if (await start.isVisible()) await start.click();
await page.getByTestId("tutor-mode").filter({ hasText: "doskaga yozmoqda" }).waitFor({ timeout: 60000 });
await page.waitForTimeout(9000);
const mode = await page.getByTestId("tutor-mode").textContent().catch(() => "?");
await shot("lesson-mid-board", `frac-add-unlike ~9 s after the tutor started writing (mode now: ${mode})`);
await page.waitForTimeout(25000);
const mode2 = await page.getByTestId("tutor-mode").textContent().catch(() => "?");
await shot("lesson-mid-board-later", `same lesson ~34 s after the tutor started writing (mode now: ${mode2})`);

await page.goto(BASE + "/profile", { waitUntil: "load" });
await settle(2000);
await shot("profile", "");

await page.goto(BASE + "/settings", { waitUntil: "load" });
await settle(1500);
await shot("settings", "");

console.log(JSON.stringify({ shots, errors }, null, 2));
await browser.close();

// /dev/stage: play the frac-add-unlike lesson script, screenshot the board at the end.
// Needs the mock dev server on :5202. usage: node scripts/stage-script-shot.mjs <outPng> [w] [h]
import { chromium } from "@playwright/test";
const [out, w = "390", h = "844"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
page.on("console", (m) => m.type() === "error" && console.log("[console]", m.text().slice(0, 300)));
await page.goto("http://localhost:5202/dev/stage");
await page.waitForSelector('main[data-phase="rest"]', { timeout: 60000 });
await page.getByRole("button", { name: "Ovoz" }).click();
const t0 = Date.now();
await page.getByRole("button", { name: "Dars: kasrlar" }).click();
await page.waitForSelector('main[data-phase="done"]', { timeout: 180000 });
console.log("script played in", ((Date.now() - t0) / 1000).toFixed(1), "s");
await page.waitForTimeout(800);
await page.screenshot({ path: out });
await browser.close();

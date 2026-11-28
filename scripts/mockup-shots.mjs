// Render a bundled mockup page (e.g. "Buddy — app mockup v2.html") headless and save one PNG per numbered
// screen (each <h2> section) into an output folder, so every agent works from the same reference images.
//   node scripts/mockup-shots.mjs "<path to mockup.html>" docs/mockups/v2
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [file, out = "docs/mockups/v2"] = process.argv.slice(2);
if (!file) throw new Error("usage: node scripts/mockup-shots.mjs <mockup.html> [outDir]");
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.resolve(file)).href, { waitUntil: "load" });
await page.waitForFunction(() => !document.getElementById("__bundler_loading"), null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(4000);

const mode = process.argv.includes("--inspect");
if (mode) {
  const info = await page.evaluate(() => ({
    iframes: document.querySelectorAll("iframe").length,
    h2: [...document.querySelectorAll("h2")].map((h) => {
      const p = h.parentElement;
      const r = p?.getBoundingClientRect();
      return { text: h.textContent.trim(), parent: p?.tagName + "." + String(p?.className).slice(0, 50), w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0) };
    }),
  }));
  console.log(JSON.stringify(info, null, 1));
  await page.screenshot({ path: path.join(out, "_overview.png"), fullPage: true });
} else {
  const n = await page.evaluate(() => document.querySelectorAll("h2").length);
  for (let i = 0; i < n; i++) {
    const h = page.locator("h2").nth(i);
    const title = (await h.textContent()).trim();
    const slug = title.replace(/^(\S+)\s*·\s*/, "$1-").toLowerCase().normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    const box = h.locator("xpath=..");
    await box.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await box.screenshot({ path: path.join(out, `${slug}.png`) });
    console.log(`${slug}.png  ← ${title}`);
  }
}
await browser.close();

// Renders every state of a v5 mockup to PNG at 390×844, DPR 2 (headless Chromium via the preinstalled Playwright).
// Usage (from the repo root):  node docs/design/buddy-design-v5/render.cjs darslar-island
const { chromium } = require("playwright");
const path = require("path");
const STATES = { "darslar-island": ["first", "progress", "complete", "locked"] };
(async () => {
  const name = process.argv[2] || "darslar-island";
  const dir = __dirname;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfailed", (r) => errors.push("failed: " + r.url()));
  for (const s of STATES[name]) {
    await page.goto(`file://${path.join(dir, name + ".html")}#state=${s}&shot`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, `${name}-${s}.png`), clip: { x: 0, y: 0, width: 390, height: 844 } });
  }
  await browser.close();
  if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
  console.log(`rendered ${STATES[name].length} states of ${name}`);
})();

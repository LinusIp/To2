// Buddy UI v2 screenshots at 390×844 (the mockup's phone size), mock mode, 0 credits.
//   node scripts/v2-ui-shots.mjs <tag> [baseUrl] [paths…]  → docs/screenshots/v2/ui/<tag>-<page>.png
// Also checks the tab bar: 5 tabs, labels on one line, nothing under the bar, no Google Fonts request,
// and that the self-hosted Outfit/Nunito faces are the ones in use.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [TAG = "a", BASE = "http://localhost:5211", ...rest] = process.argv.slice(2);
const OUT = "docs/screenshots/v2/ui";
fs.mkdirSync(OUT, { recursive: true });
const PAGES = rest.length ? rest : ["/home", "/towns", "/games", "/tutors", "/settings", "/progress"];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, baseURL: BASE, reducedMotion: "reduce", isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const google = [];
page.on("request", (r) => /fonts\.(googleapis|gstatic)\.com/.test(r.url()) && google.push(r.url()));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
const r = await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "blokbek" } });
if (!r.ok()) throw new Error("user " + r.status());
for (const path of PAGES) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const name = path.slice(1).replace(/\//g, "-") || "splash";
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png` });
  const m = await page.evaluate(async () => {
    await document.fonts.ready;
    const bar = document.querySelector("[data-testid=tabbar]");
    const tabs = bar ? [...bar.querySelectorAll("a")] : [];
    const wraps = tabs.filter((a) => a.querySelector(".tab-pill").getBoundingClientRect().height > 70).map((a) => a.textContent);
    return {
      tabs: tabs.map((a) => a.textContent + (a.getAttribute("aria-current") ? "*" : "")).join(" · "),
      wraps,
      tabbarH: getComputedStyle(document.documentElement).getPropertyValue("--tabbar-h"),
      fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")).filter((v, i, a) => a.indexOf(v) === i).join(","),
      h1: document.querySelector("h1") ? getComputedStyle(document.querySelector("h1")).fontFamily.split(",")[0] : null,
    };
  });
  console.log(path, JSON.stringify(m));
}
console.log("Google Fonts requests:", google.length);
await browser.close();

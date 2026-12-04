// W2 (Darslar island) before/after shots: /tower/natural-sonlar (first · 3 done · all done · tap locked) and
// /tower/kasrlar (long unit, top + bottom) at 390×844 and 820×1180, DPR 1. Mock AI only: /api/tts + /api/stt → 204.
// Needs `pnpm dev --port 5173` with MOCK_AI=1 in .dev.vars.
// Run (repo root): TAG=after node docs/plan/wave1/w2-island/shoot.mjs   → docs/plan/wave1/w2-island/<tag>-<shot>.png
// Also prints layout probes (document vs wrapper height, sidebar on screen, callout/stop overlaps, title truncation).
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(new URL("../../../../package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const OUT = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
const BASE = process.env.BASE ?? "http://localhost:5173";
const TAG = process.env.TAG ?? "after";
const NAT = ["nat-place-value", "nat-add-sub", "nat-mul", "nat-div", "nat-order-ops", "nat-powers"];
// Kasrlar: the e2e demo learner (fraction basics + Natural sonlar done, frac-add-unlike weak)
const KAS = ["nat-place-value", "nat-add-sub", "nat-mul", "nat-div", "frac-intro", "frac-add-like", "frac-equivalent", "gcd", "lcm", "primes"];
const VIEWS = [{ w: 390, h: 844, mobile: true }, { w: 820, h: 1180, mobile: false }];
const SHOTS = [
  { name: "nat-first", path: "/tower/natural-sonlar", master: [] },
  { name: "nat-progress", path: "/tower/natural-sonlar", master: NAT.slice(0, 3) },
  { name: "nat-complete", path: "/tower/natural-sonlar", master: NAT },
  { name: "nat-locked", path: "/tower/natural-sonlar", master: NAT.slice(0, 3), tap: '[aria-label^="5-dars"]' },
  { name: "kasrlar", path: "/tower/kasrlar", master: KAS },
  { name: "kasrlar-bottom", path: "/tower/kasrlar", master: KAS, scroll: "bottom" },
];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
const report = [];
for (const v of VIEWS) {
  for (const s of SHOTS) {
    if (ONLY && !ONLY.has(s.name)) continue;
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: 1, isMobile: v.mobile, hasTouch: v.mobile, reducedMotion: "reduce" });
    await ctx.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
    await ctx.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
    await ctx.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
    const r = await ctx.request.post(BASE + "/api/user", { data: { nickname: "Aziz", grade: 5, characterId: "ziyo" } });
    if (!r.ok()) throw new Error("guest " + r.status());
    for (const skillId of s.master)
      for (let i = 0; i < 8; i++) await ctx.request.post(BASE + "/api/answer", { data: { skillId, expect: { kind: "number", answer: "1" }, given: "1", source: "practice", hintUsed: false, firstTry: true } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.goto(BASE + s.path, { waitUntil: "load", timeout: 60000 });
    await page.locator('[data-testid^="stop-"]').first().waitFor({ timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    if (s.scroll === "bottom") {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(400);
    }
    if (s.tap) {
      await page.locator(s.tap).first().click({ force: true });
      await page.waitForTimeout(500);
    }
    const probe = await page.evaluate(() => {
      const wrap = document.querySelector('[data-testid="unit-path"]');
      const doc = document.documentElement.scrollHeight;
      const side = document.querySelector("aside nav");
      const sideR = side?.getBoundingClientRect();
      const h1 = document.querySelector("h1");
      const callout = document.querySelector('[data-testid="callout"]');
      const cr = callout?.getBoundingClientRect();
      const stops = [...document.querySelectorAll('[data-testid^="stop-"] > :is(a,button,span), [data-testid="unit-test"] > :is(a,button), .v4-chest')].map((e) => ({ id: e.parentElement.dataset.testid ?? "chest", r: e.getBoundingClientRect() }));
      const hit = cr ? stops.filter((s) => !(s.r.right <= cr.left || s.r.left >= cr.right || s.r.bottom <= cr.top || s.r.top >= cr.bottom)).map((s) => s.id) : [];
      const toast = document.querySelector('[aria-live="polite"] [role="status"]');
      return {
        docH: doc,
        wrapH: wrap ? Math.round(wrap.getBoundingClientRect().height) : null,
        sidebarVisible: sideR ? sideR.top >= 0 && sideR.bottom <= innerHeight : null,
        titleCut: h1 ? h1.scrollWidth > h1.clientWidth + 1 || h1.scrollHeight > h1.clientHeight + 1 : null,
        callout: cr ? { x: Math.round(cr.left), y: Math.round(cr.top), w: Math.round(cr.width), h: Math.round(cr.height), inside: cr.left >= 0 && cr.right <= innerWidth } : null,
        calloutCovers: hit,
        toast: toast?.innerText ?? null,
        scrollY: Math.round(scrollY),
      };
    });
    const file = `${OUT}/${TAG}-${s.name}-${v.w}.png`;
    await page.screenshot({ path: file });
    report.push({ shot: `${s.name}-${v.w}`, ...probe, errors });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${OUT}/${TAG}-probes.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));

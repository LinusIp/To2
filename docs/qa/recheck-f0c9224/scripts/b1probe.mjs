// QA B1 probe: for each tutor × lesson, a fresh guest with that tutor opens the lesson; every /api/tts request (text,
// voice, emotion, keep) and every caption is recorded up to the first question (or maxSec). Synthetic WAV, no delay.
// usage: node b1probe.mjs <outdir> [maxSec=150]    env BASE (default http://localhost:5218), TUTORS, SKILLS
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/home/user/To2/package.json");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://localhost:5218";
const out = process.argv[2] ?? ".";
const maxSec = Number(process.argv[3] ?? 150);
const TUTORS = (process.env.TUTORS ?? "ziyo,lola,blokbek").split(",");
const SKILLS = (process.env.SKILLS ?? "nat-place-value,fiz-masofa-vaqt,en-alphabet").split(",");
fs.mkdirSync(out, { recursive: true });

function wav(ms) {
  const sr = 16000, n = Math.round((sr * ms) / 1000);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const v = 0.5 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 4 * t)) * Math.sin(2 * Math.PI * 180 * t);
    b.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return b;
}

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const results = [];
for (const tutor of TUTORS) {
  for (const skill of SKILLS) {
    const t0 = Date.now();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const reqs = [], logs = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) logs.push(m.type() + ": " + m.text().slice(0, 300)); });
    page.on("pageerror", (e) => logs.push("pageerror: " + String(e).slice(0, 300)));
    await page.route("**/api/tts**", async (route) => {
      const u = new URL(route.request().url());
      const text = u.searchParams.get("text") ?? "";
      const check = u.searchParams.get("check");
      reqs.push({ at: Date.now() - t0, voice: u.searchParams.get("voice"), emotion: u.searchParams.get("emotion"), keep: u.searchParams.get("keep"), check, text, url: u.pathname + u.search });
      if (check) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cached: true }) });
      const ms = Math.max(1200, Math.min(6000, text.length * 55));
      await route.fulfill({ status: 200, contentType: "audio/wav", body: wav(ms), headers: { "cache-control": "no-store" } });
    });
    await page.addInitScript(() => {
      for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
      const w = window;
      w.__caps = [];
      new MutationObserver(() => {
        const t = document.querySelector('[data-testid="caption"]')?.textContent ?? "";
        if (t && w.__caps[w.__caps.length - 1] !== t) w.__caps.push(t);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    const r = await page.request.post(BASE + "/api/user", { data: { nickname: "QA", grade: 6, characterId: tutor } });
    const me = await (await page.request.get(BASE + "/api/user")).json().catch(() => null);
    await page.goto(`${BASE}/lesson/${skill}`);
    const startBtn = page.getByTestId("start");
    await startBtn.waitFor({ state: "visible", timeout: 60000 }).catch(() => {});
    if (await startBtn.isVisible()) await startBtn.click();
    const tStart = Date.now();
    let reachedAsk = false;
    while (Date.now() - tStart < maxSec * 1000) {
      const panel = await page.getByTestId("stage-lesson").getAttribute("data-panel").catch(() => null);
      if (panel === "ask" || panel === "type") { reachedAsk = true; break; }
      await page.waitForTimeout(500);
    }
    const caps = await page.evaluate(() => window.__caps);
    const stageLabel = await page.locator('[role="img"][aria-label^="Sinfxona"]').first().getAttribute("aria-label").catch(() => null);
    const rowName = await page.locator('[data-testid="stage-lesson"] .text-cta').first().textContent().catch(() => null);
    await page.screenshot({ path: `${out}/${tutor}-${skill}.png` });
    const res = { tutor, skill, userStatus: r.status(), meCharacter: me?.user?.characterId ?? me?.characterId ?? null, reachedAsk, stageLabel, rowName, caps, reqs, logs };
    results.push(res);
    console.log(JSON.stringify({ tutor, skill, reachedAsk, nReq: reqs.length, firstCap: caps[0], firstTts: reqs.find((x) => !x.check)?.text, stageLabel, rowName }));
    await ctx.close();
  }
}
fs.writeFileSync(`${out}/b1.json`, JSON.stringify(results, null, 1));
await browser.close();

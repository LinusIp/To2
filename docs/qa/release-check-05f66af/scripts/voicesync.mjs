// QA voice-sync probe: synthetic WAV for /api/tts, 1.5 s delay on the first request of each line.
// usage: node voicesync.mjs <skill> <outdir> [untilAsk=1] [maxSec=120]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/home/user/To2/package.json");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://localhost:5218";
const skill = process.argv[2] ?? "nat-place-value";
const out = process.argv[3] ?? ".";
const maxSec = Number(process.argv[5] ?? 120);
const tutor = process.env.TUTOR ?? "ziyo";
fs.mkdirSync(out, { recursive: true });

function wav(ms) {
  const sr = 16000, n = Math.round((sr * ms) / 1000);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const syl = 0.5 + 0.5 * Math.sin(2 * Math.PI * 4 * t); // 4 syllables/s
    const v = 0.7 * syl * (Math.sin(2 * Math.PI * 180 * t) + 0.4 * Math.sin(2 * Math.PI * 360 * t)) / 1.4;
    b.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return b;
}

const t0 = Date.now();
const reqs = [];
const seen = new Map();
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const consoleErr = [];
page.on("console", (m) => { if (m.type() === "error") consoleErr.push(m.text().slice(0, 300)); });
page.on("pageerror", (e) => consoleErr.push("pageerror: " + String(e).slice(0, 300)));

await page.route("**/api/tts**", async (route) => {
  const u = new URL(route.request().url());
  const text = u.searchParams.get("text") ?? "";
  const key = [...u.searchParams.entries()].filter(([k]) => k !== "check").map((e) => e.join("=")).join("&");
  const n = (seen.get(key) ?? 0) + 1;
  seen.set(key, n);
  const check = u.searchParams.get("check");
  const rec = { at: Date.now() - t0, text: text.slice(0, 60), keep: u.searchParams.get("keep"), emotion: u.searchParams.get("emotion"), check, nth: n, voice: u.searchParams.get("voice"), wallAt: 0 };
  reqs.push(rec);
  if (check) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ cached: true }) });
  if (n === 1) await new Promise((r) => setTimeout(r, 1500));
  const ms = Math.max(1500, Math.min(9000, text.length * 65));
  rec.audioMs = ms;
  // envelope like the real route: one byte per 20 ms, same 4 Hz syllable shape as the wav
  const en = Math.ceil(ms / 20), env = Buffer.alloc(en);
  for (let i = 0; i < en; i++) env[i] = Math.round(255 * 0.7 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 4 * (i * 0.02))));
  await route.fulfill({ status: 200, contentType: "audio/wav", body: wav(ms), headers: { "cache-control": "no-store", "x-tts-env": env.toString("base64"), "x-tts-env-step": "20" } });
});

await page.addInitScript(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  const W = window;
  W.__ev = [];
  W.__samp = [];
  const tracked = new WeakSet();
  const orig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...a) {
    if (!tracked.has(this)) {
      tracked.add(this);
      W.__aud = this;
      for (const e of ["playing", "pause", "ended", "waiting", "loadstart", "play"])
        this.addEventListener(e, () => W.__ev.push({ t: performance.now(), e, src: (this.currentSrc || "").slice(0, 40), ct: this.currentTime, dur: this.duration }));
    }
    return orig.apply(this, a);
  };
  let last = "";
  const tick = () => {
    const st = W.__stage, d = st?.tutor?.debug;
    let mouthF = null, chalkS = null;
    const root = st?.tutor?.root;
    if (root) {
      if (!W.__mo || !W.__mo.rest) W.__mo = { rest: root.getObjectByName("mouth_rest"), m: [0, 1, 2, 3].map((i) => root.getObjectByName("mouth_" + i)), chalk: null };
      const mo = W.__mo;
      if (mo.rest) mouthF = mo.rest.visible ? -1 : mo.m.findIndex((x) => x && x.visible);
    }
    if (st?.board && !st.board.__qa) {
      st.board.__qa = true;
      const run = st.board.run.bind(st.board);
      st.board.run = (cmd, o) => { W.__ev.push({ t: performance.now(), e: "board.run", src: (cmd.op || "") + ":" + String(cmd.text ?? cmd.id ?? "").slice(0, 20), ct: W.__aud ? W.__aud.currentTime : -1, dur: W.__aud ? W.__aud.paused : null }); return run(cmd, o); };
    }
    const lr = W.__lesson?.state?.();
    const cap = document.querySelector('[data-testid="caption"]');
    const spans = cap ? cap.querySelectorAll("span[data-w]") : [];
    let said = 0;
    spans.forEach((s) => s.classList.contains("said") && said++);
    const a = W.__aud;
    const s = {
      mouth: mouthF, talking: d ? d.talking : null, pen: d ? d.penDown : null, gesture: d ? d.gesture : null,
      said, words: spans.length, cap: (cap?.textContent ?? "").slice(0, 40), voice: lr?.voice ?? null, status: lr?.status ?? null,
      ap: a ? a.paused : null, act: a ? Math.round(a.currentTime * 1000) : null, adur: a && isFinite(a.duration) ? Math.round(a.duration * 1000) : null,
      panel: document.querySelector('[data-testid="stage-lesson"]')?.getAttribute("data-panel") ?? null,
    };
    const k = JSON.stringify({ ...s, act: null });
    if (k !== last) { last = k; W.__samp.push({ t: performance.now(), ...s }); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

const r = await page.request.post(BASE + "/api/user", { data: { nickname: "QA", grade: 6, characterId: tutor } });
console.log("user", r.status());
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
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/${skill}-first-question.png` });
const ev = await page.evaluate(() => window.__ev);
const samp = await page.evaluate(() => window.__samp);
const caps = await page.evaluate(() => [...document.querySelectorAll('[data-testid="caption"]')].map((c) => c.textContent));
const choices = await page.locator('[data-testid^="choice-"]').allTextContents().catch(() => []);
fs.writeFileSync(`${out}/${skill}.json`, JSON.stringify({ skill, tutor, reachedAsk, reqs, ev, samp, consoleErr, caps, choices }, null, 1));
console.log(JSON.stringify({ skill, reachedAsk, nReq: reqs.length, nEv: ev.length, nSamp: samp.length, consoleErr: consoleErr.length, choices }));
await browser.close();

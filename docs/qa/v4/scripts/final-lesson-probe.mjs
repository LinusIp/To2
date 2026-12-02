// To2-qa v4 FINAL: the v4 lesson on one tutor (/lesson/nat-mul, Ziyo), DPR 1, mock TTS (0 credits).
//  - time from the first caption to the 1st and 2nd question;
//  - hand on the chalk while writing: chalkW node → the board's chalk tip (screen-plane, image px), sampled ~8/s;
//  - the camera transform over the whole run (must be one value);
//  - screenshots of ask / hint / right / type + board crops (is any chalk covered?);
//  - barge-in mid-line on step 5: karaoke + board hold for 2 s, the answer, then resume mid-line.
//   node docs/qa/v4/scripts/final-lesson-probe.mjs http://localhost:5218
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:5218";
const OUT = "docs/qa/v4/final/lesson";
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const say = (...a) => {
  const l = a.join(" ");
  log.push(l);
  console.log(l);
};
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage();
page.on("pageerror", (e) => say("[pageerror]", e.message.slice(0, 160)));
page.on("console", (m) => m.type() === "error" && say("[console.error]", m.text().slice(0, 160)));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  const w = window;
  w.__cam = new Set();
  w.__tip = [];
  w.__panels = [];
  const t0 = performance.now();
  const tipDist = () => {
    try {
      const st = w.__stage;
      const a = st?.board?.snapshot?.().active;
      if (!a || !st.tutor?.debug?.penDown) return null;
      const el = st.board.getState().els.find((e) => e.key === a.key);
      const strokes = st.board.strokes(el.cmd);
      const GAP = 18;
      const total = strokes.reduce((t, s) => t + s.len + GAP, 0);
      let left = a.p * total;
      let tip = null;
      for (const s of strokes) {
        if (left <= 0) break;
        if (left < s.len) {
          let acc = 0;
          for (let j = 1; j < s.pts.length; j++) {
            const seg = Math.hypot(s.pts[j][0] - s.pts[j - 1][0], s.pts[j][1] - s.pts[j - 1][1]);
            if (acc + seg >= left) {
              const t = (left - acc) / seg;
              tip = [s.pts[j - 1][0] + (s.pts[j][0] - s.pts[j - 1][0]) * t, s.pts[j - 1][1] + (s.pts[j][1] - s.pts[j - 1][1]) * t];
              break;
            }
            acc += seg;
          }
          break;
        }
        left -= s.len + GAP;
      }
      if (!tip) return null;
      const wt = st.flatToWorld(tip[0], tip[1]);
      const node = st.tutor.root.getObjectByName("chalkW");
      if (!node) return null;
      node.updateWorldMatrix(true, false);
      const p = node.getWorldPosition(wt.clone());
      return Math.hypot(p.x - wt.x, p.y - wt.y);
    } catch {
      return null;
    }
  };
  setInterval(() => {
    const L = document.querySelector('[data-testid="stage-lesson"]');
    if (!L) return;
    const world = document.querySelector('[role="img"] > div');
    if (world && performance.now() - t0 > 1500) w.__cam.add(getComputedStyle(world).transform);
    const d = tipDist();
    if (d != null) w.__tip.push(d);
    const p = L.dataset.panel;
    if (w.__panels[w.__panels.length - 1]?.p !== p) w.__panels.push({ t: Math.round(performance.now()), p, step: +L.dataset.step });
  }, 120);
});
const state = () =>
  page.evaluate(() => {
    const L = document.querySelector('[data-testid="stage-lesson"]');
    const c = document.querySelector('[data-testid="caption"]');
    return { step: +L.dataset.step, status: L.dataset.status, said: c?.querySelectorAll(".said").length ?? 0, words: c?.querySelectorAll("[data-w]").length ?? 0, cap: c?.textContent ?? "", els: window.__stage?.board.getState().els.map((e) => e.key) ?? [] };
  });
const shot = async (n) => {
  await page.screenshot({ path: `${OUT}/${n}.png` });
  await page.screenshot({ path: `${OUT}/${n}-board.png`, clip: { x: 0, y: 40, width: 390, height: 260 } });
};

await page.goto("/lesson/nat-mul");
await page.waitForFunction(() => !!document.querySelector('[data-testid="start"]') || (document.querySelector('[data-testid="caption"]')?.textContent ?? "").length > 3, null, { timeout: 60000 });
if (await page.getByTestId("start").isVisible().catch(() => false)) await page.getByTestId("start").click();
await page.waitForFunction(() => (document.querySelector('[data-testid="caption"]')?.textContent ?? "").length > 3, null, { timeout: 60000 });
const tFirstCaption = Date.now();
await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/1-writing.png` });
await page.screenshot({ path: `${OUT}/1-writing-board.png`, clip: { x: 0, y: 40, width: 390, height: 300 } });
await page.waitForSelector('[data-panel="ask"]', { timeout: 300000 });
const tAsk1 = Date.now();
say(`first caption → 1st question (choice 15/20/25): ${((tAsk1 - tFirstCaption) / 1000).toFixed(1)} s`);
await page.waitForTimeout(700);
await shot("2-ask");
const tiles = page.getByRole("group", { name: "Javob variantlari" });
await tiles.getByRole("button", { name: "15", exact: true }).click();
await page.getByTestId("hint-sheet").waitFor();
await page.waitForTimeout(700);
await shot("3-hint");
await page.getByTestId("hint-sheet").getByRole("button", { name: /Qayta urinish/ }).click();
await tiles.getByRole("button", { name: "20", exact: true }).click();
await page.getByTestId("right-sheet").waitFor();
await page.waitForTimeout(900);
await shot("4-right");
await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
const tCont = Date.now();

// barge-in mid-line on "Endi kattaroq son: yigirma uch karra to‘rt."
await page.waitForFunction(
  () => {
    const c = document.querySelector('[data-testid="caption"]');
    const n = c?.querySelectorAll("[data-w]").length ?? 0;
    const s = c?.querySelectorAll(".said").length ?? 0;
    return /Endi kattaroq/.test(c?.textContent ?? "") && s >= 2 && s <= n - 3;
  },
  null,
  { timeout: 180000, polling: 30 },
);
const before = await state();
const tBarge = Date.now();
await page.getByTestId("keyboard").click();
const f0 = await state();
await page.waitForTimeout(2000);
const f2 = await state();
say("barge-in before :", JSON.stringify({ step: before.step, said: `${before.said}/${before.words}`, cap: before.cap, els: before.els.length }));
say("barge-in frozen :", JSON.stringify({ status: f0.status, said: f0.said, els: f0.els.length }), "→ +2 s", JSON.stringify({ status: f2.status, said: f2.said, els: f2.els.length }));
await page.getByTestId("question-input").fill("Nega yigirma uchni bo‘lamiz?");
await page.getByTestId("question-input").press("Enter");
await page.getByTestId("check").waitFor({ timeout: 30000 });
const ans = await state();
say("barge-in answer :", JSON.stringify({ step: ans.step, cap: ans.cap, notes: ans.els.filter((k) => !k.startsWith("main")) }));
await page.getByTestId("check").getByRole("button", { name: "Davom et" }).click();
const tResume = Date.now();
const seen = [];
for (let i = 0; i < 25; i++) {
  const s = await state();
  const k = `step ${s.step} ${s.status} said ${s.said}/${s.words} "${s.cap.slice(0, 50)}" els ${s.els.length} notes ${s.els.filter((x) => !x.startsWith("main")).length}`;
  if (seen[seen.length - 1]?.k !== k) seen.push({ t: i * 80, k });
  await page.waitForTimeout(80);
}
for (const s of seen.slice(0, 8)) say(`  after Davom et +${s.t} ms: ${s.k}`);
const later = await state();
say("board keys unique after resume:", new Set(later.els).size === later.els.length, "count", later.els.length);

await page.waitForSelector('[data-panel="ask"]', { timeout: 300000 });
const tAsk2 = Date.now();
const bargeMs = tResume - tBarge;
say(`"Davom etish" after Q1 → 2nd question (92): ${((tAsk2 - tCont) / 1000).toFixed(1)} s (incl. ${(bargeMs / 1000).toFixed(1)} s spent in my barge-in) → ${((tAsk2 - tCont - bargeMs) / 1000).toFixed(1)} s without it`);
say(`first caption → 2nd question, minus the barge-in and my answer clicks: ≈ ${((tAsk2 - tFirstCaption - bargeMs - (tCont - tAsk1)) / 1000).toFixed(1)} s`);
await tiles.getByRole("button", { name: "92", exact: true }).click();
await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
await page.waitForSelector('[data-panel="type"]', { timeout: 300000 });
await page.waitForTimeout(800);
await page.getByTestId("key-4").click();
await page.getByTestId("key-2").click();
await shot("5-type");
const res = await page.evaluate(() => ({ cam: [...window.__cam], tip: window.__tip.slice().sort((a, b) => a - b), panels: window.__panels }));
const q = (p) => res.tip[Math.min(res.tip.length - 1, Math.floor(res.tip.length * p))];
say(`hand on the chalk while writing (chalkW → board tip, image px): n=${res.tip.length} median ${q(0.5)?.toFixed(1)} p90 ${q(0.9)?.toFixed(1)} p95 ${q(0.95)?.toFixed(1)} max ${res.tip[res.tip.length - 1]?.toFixed(1)}`);
say(`camera: ${res.cam.length} distinct world transform(s) after load → ${res.cam.join(" ; ")}`);
say("panels:", res.panels.map((p) => `${p.p}@${p.step}`).join(" → "));
fs.writeFileSync(`${OUT}/probe.log`, log.join("\n") + "\n");
await b.close();

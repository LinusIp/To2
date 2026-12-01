// To2-qa v4: drives the v4 lesson (/lesson/nat-mul?ui=v4 — the mockup's Ziyo 4×5 lesson) through
// Intro → Write → Ask → Hint → Right → (barge-in) → Listen → Type → Exit, records a 100 ms trace (step, panel, tutor
// mode, camera transform, karaoke words said, board element keys) and checks barge-in resume + calm mode.
//   node docs/qa/v4/scripts/lesson-probe.mjs http://localhost:5218 [calm]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [BASE = "http://localhost:5218", calmArg] = process.argv.slice(2);
const CALM = calmArg === "calm";
const OUT = `docs/qa/v4/recheck/lesson${CALM ? "-calm" : ""}`;
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const say = (...a) => {
  const l = a.join(" ");
  log.push(l);
  console.log(l);
};
const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, baseURL: BASE, reducedMotion: CALM ? "reduce" : "no-preference", permissions: ["microphone"] });
const page = await ctx.newPage();
page.on("pageerror", (e) => say("[pageerror]", e.message));
page.on("console", (m) => {
  if (m.type() === "error") say("[console.error]", m.text().slice(0, 200));
});
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  const w = window;
  w.__trace = [];
  const t0 = performance.now();
  setInterval(() => {
    const L = document.querySelector('[data-testid="stage-lesson"]');
    if (!L) return;
    const world = document.querySelector('[role="img"] > div');
    const cap = document.querySelector('[data-testid="caption"]');
    const els = w.__stage?.board?.getState?.().els?.map((e) => e.key) ?? [];
    w.__trace.push({
      t: Math.round(performance.now() - t0),
      step: +L.dataset.step,
      panel: L.dataset.panel,
      status: L.dataset.status,
      mode: document.querySelector('[data-testid="tutor-mode"]')?.textContent ?? "",
      cam: world ? getComputedStyle(world).transform : "", box: (() => { const r = document.querySelector('[role="img"]')?.getBoundingClientRect(); return r ? `${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)}` : ""; })(),
      said: cap ? cap.querySelectorAll(".said").length : 0,
      words: cap ? cap.querySelectorAll("[data-w]").length : 0,
      cap: cap?.textContent ?? "",
      els,
    });
  }, 100);
});
const L = page.getByTestId("stage-lesson");
const shot = async (n) => {
  await page.screenshot({ path: `${OUT}/${n}.png` });
  say("shot", n);
};
const state = () =>
  page.evaluate(() => {
    const L = document.querySelector('[data-testid="stage-lesson"]');
    const c = document.querySelector('[data-testid="caption"]');
    return { step: +L.dataset.step, status: L.dataset.status, cap: c?.textContent ?? "", said: c?.querySelectorAll(".said").length ?? 0, els: window.__stage.board.getState().els.map((e) => e.key) };
  });
const t0 = Date.now();
await page.goto("/lesson/nat-mul?ui=v4", { waitUntil: "load" });
const start = page.getByTestId("start");
await start.waitFor({ timeout: 30000 }).catch(() => {});
if (await start.isVisible()) await start.click();
await page.waitForSelector('[data-testid="stage-lesson"][data-ready="1"]', { timeout: 60000 });
say("ready after", (Date.now() - t0) / 1000, "s");
const warp = await page.evaluate(() => [...document.querySelectorAll('[role="img"] *')].map((e) => getComputedStyle(e).transform).filter((t) => t.startsWith("matrix3d")));
say("matrix3d layers:", warp.length, warp[0] ?? "");
await page.waitForFunction(() => (document.querySelector('[data-testid="caption"]')?.textContent ?? "").length > 3, null, { timeout: 30000 });
await page.waitForTimeout(900);
await shot("1-LessonIntro");
await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 120000 });
await page.waitForTimeout(1500);
await shot("2-LessonWrite");
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
await page.waitForTimeout(600);
await shot("3-LessonAsk");
const tiles = page.getByRole("group", { name: "Javob variantlari" });
await tiles.getByRole("button", { name: "15", exact: true }).click();
await page.waitForTimeout(700);
await shot("4-LessonHint");
await page.getByTestId("hint-sheet").getByRole("button", { name: /Qayta urinish/ }).click();
await tiles.getByRole("button", { name: "20", exact: true }).click();
await page.waitForTimeout(700);
await shot("5-LessonRight");
await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();

// barge-in mid-line: wait for a caption that is partly said, then the keyboard (question) button
await page.waitForFunction(
  () => {
    const c = document.querySelector('[data-testid="caption"]');
    const n = c?.querySelectorAll("[data-w]").length ?? 0;
    const s = c?.querySelectorAll(".said").length ?? 0;
    return n > 4 && s >= 2 && s < n - 1;
  },
  null,
  { timeout: 60000 },
);
const before = await state();
await page.getByTestId("keyboard").click();
const frozen = await state();
await page.waitForTimeout(2000);
const still = await state();
await page.getByTestId("question-input").fill("Nega to'rtta beshlik yigirma bo'ladi?");
await page.getByTestId("question-input").press("Enter");
await page.getByTestId("check").waitFor({ timeout: 30000 });
await shot("6-bargein-check");
const during = await state();
await page.getByTestId("check").getByRole("button", { name: "Davom et" }).click();
await page.waitForTimeout(300);
const after = await state();
say("barge-in before :", JSON.stringify({ step: before.step, said: before.said, cap: before.cap, els: before.els.length }));
say("barge-in frozen :", JSON.stringify({ step: frozen.step, said: frozen.said, els: frozen.els.length }), "→ 2 s later", JSON.stringify({ step: still.step, said: still.said, els: still.els.length }));
say("barge-in answer :", JSON.stringify({ step: during.step, cap: during.cap, noteEls: during.els.filter((k) => !k.startsWith("main")) }));
say("barge-in resumed:", JSON.stringify({ step: after.step, said: after.said, cap: after.cap, els: after.els.length, noteEls: after.els.filter((k) => !k.startsWith("main")) }));
await page.waitForTimeout(4000);
const later = await state();
say("board keys unique after resume:", new Set(later.els).size === later.els.length, "count", later.els.length);

// ask 2 (92, choice), then ask 3 (42, type) with the listening card first
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
await tiles.getByRole("button", { name: "92", exact: true }).click();
await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
await page.waitForSelector('[data-panel="type"]', { timeout: 180000 }).catch(() => say("type panel not shown"));
await page.waitForTimeout(500);
const talk = page.getByTestId("talk");
if (await talk.isVisible().catch(() => false)) {
  await talk.click();
  await page.waitForTimeout(1200);
  await shot("7-LessonListen");
  await page.getByTestId("stop-talk").click().catch(() => {});
  await page.waitForTimeout(2500);
} else say("no talk button visible on the type panel");
await page.waitForSelector('[data-panel="type"]', { timeout: 30000 }).catch(() => say("type panel not back after listen; panel =", "?"));
await page.getByTestId("key-4").click().catch(() => say("key-4 missing"));
await page.getByTestId("key-2").click().catch(() => {});
await shot("8-LessonType");
await page.getByRole("button", { name: "Darsni yopish" }).click();
await page.waitForTimeout(600);
await shot("9-LessonExit");
await page.getByTestId("exit-stay").click();

const tr = await page.evaluate(() => window.__trace);
fs.writeFileSync(`${OUT}/trace.json`, JSON.stringify(tr));
const scale = (m) => {
  const v = m.match(/matrix\(([^)]+)\)/);
  return v ? +v[1].split(",")[0] : 1;
};
const sc = tr.map((r) => scale(r.cam));
const jumps = sc.slice(1).map((s, i) => Math.abs(s - sc[i]));
say(`camera: scale ${Math.min(...sc).toFixed(3)}…${Math.max(...sc).toFixed(3)}, ${jumps.filter((j) => j > 0.0005).length} samples moving, biggest 100 ms step ${Math.max(...jumps).toFixed(3)}`);
const kara = tr.filter((r) => r.words > 0 && r.said > 0 && r.said < r.words).length;
say(`karaoke: ${kara} samples with a partly said line (of ${tr.filter((r) => r.words > 0).length})`);
const modes = [...new Set(tr.map((r) => r.mode))];
say("tutor modes seen:", JSON.stringify(modes));
fs.writeFileSync(`${OUT}/probe.log`, log.join("\n") + "\n");
await b.close();
// re-check (fixed camera, 1 Dec): every distinct world transform + stage box per panel
{
  const tr = JSON.parse(fs.readFileSync(`${OUT}/trace.json`, "utf8"));
  const by = {};
  for (const r of tr) (by[r.panel] ??= new Set()).add(`${r.cam} | box ${r.box}`);
  const lines = Object.entries(by).map(([p, s]) => `${p}: ${s.size} distinct → ${[...s].slice(0, 4).join(" ; ")}`);
  const all = new Set(tr.filter((r) => r.t > 1500).map((r) => r.cam));
  lines.push(`distinct world transforms after load: ${all.size} → ${[...all].join(" ; ")}`);
  console.log(lines.join("\n"));
  fs.appendFileSync(`${OUT}/probe.log`, lines.join("\n") + "\n");
}

// How much of the written chalk the tutor covers, phase by phase, on /lesson/<skill>?speed=<n> (a sibling of
// docs/plan/wave1/lesson-pace/time-first-question.mjs: same device, same TTS stub = captions-only, same
// ready -> first question timer and the same chalk-to-hand sampling on every pen-down frame).
//
// Every animation frame (rAF, in the page):
//   chalk   = the finished chalk on the board (main + note layers, the element being written excluded), sampled every
//             ~2.5 flat px along its strokes and projected to image px (the same strokes the board draws)
//   tutor   = his on-screen silhouette: for 4-image-px bands of screen height, the x extent of his visible mesh
//             vertices (stage.tutorBands: a row-wise hull, so the gaps between arm and body count as covered —
//             a conservative, i.e. pessimistic, mask)
//   covered = the share of chalk samples inside the silhouette, in %
// Phase of the frame:
//   writing = between the runner's writeStart and its writeEnd / idle / askQuestion (walking to the line, writing,
//             stepping along the board) — the tutor's board mode
//   talking = the "talk" panel outside board mode (he speaks, or walks between spots)
//   asking  = the ask / type / hint / check / listen panels (a question is up, he waits for the answer)
//   reacting= the green "right" sheet
// "settled" = the same frames without the ones where his root moved (walking): what the learner reads from.
// The lesson runs to its end: each question is answered right through window.__lesson (after ~1.5 s of waiting),
// "Davom etish" via run.next(). TIME_ONLY=1 stops at the first question (pure timing run, no coverage sampling).
// BARGE="<step>:<ms>": a typed question (barge-in) when that step has run <ms> (phases "listening" / "interrupt answer").
// SHOTS=<dir> also saves screenshots at 4 moments (talking after chalk, writing, the first question, a reaction).
// usage: node cover.mjs <base> <skill> [speed] [label]      env: VIEW=375x812 (default, Pixel 7) | 390x844 | 1280x800,
//        RM=1 (prefers-reduced-motion: the lesson's calm mode), OUT=<jsonl> (append the summary), FRAMES=<json> (every frame)
import { createRequire } from "module";
import fs from "fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const [base, skill, speed = "4", label = ""] = process.argv.slice(2);
const [vw, vh] = (process.env.VIEW ?? "375x812").split("x").map(Number);
const desktop = vw >= 1000;
const TIME_ONLY = process.env.TIME_ONLY === "1";
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const reducedMotion = process.env.RM === "1" ? "reduce" : "no-preference";
const ctx = await browser.newContext(
  desktop
    ? { viewport: { width: vw, height: vh }, deviceScaleFactor: SHOTS ? 2 : 1, baseURL: base, reducedMotion }
    : { ...devices["Pixel 7"], viewport: { width: vw, height: vh }, ...(SHOTS ? { deviceScaleFactor: 2 } : {}), baseURL: base, reducedMotion },
);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
// the runner's write events → board mode (installed on the handle the moment the lesson publishes it)
await page.addInitScript(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  const w = window;
  w.__mode = { board: false };
  let st;
  Object.defineProperty(w, "__stage", {
    configurable: true,
    get: () => st,
    set(h) {
      st = h;
      const t = h.tutor;
      const ev = t.event.bind(t);
      t.event = (e) => {
        if (e === "writeStart") w.__mode.board = true;
        if (e === "writeEnd" || e === "idle" || e === "askQuestion") w.__mode.board = false;
        return ev(e);
      };
    },
  });
});
const r = await page.request.post("/api/user", { data: { nickname: "Cover", grade: 6, characterId: "blokbek" } });
if (!r.ok()) throw new Error("user " + r.status());
await page.goto(`/lesson/${skill}?speed=${speed}`);
const start = page.getByTestId("start");
const lessonReady = page.locator('[data-testid="stage-lesson"][data-ready="1"]');
await Promise.race([start.waitFor({ state: "visible", timeout: 60000 }).then(() => start.click()), lessonReady.waitFor({ timeout: 60000 })]).catch(() => {});
await lessonReady.waitFor({ timeout: 60000 });

await page.evaluate((timeOnly) => {
  const s = window.__stage;
  const board = s.board;
  const chalkNode = s.tutor.root.getObjectByName("chalkW");
  const out = { tip: [], frames: [] };
  window.__cov = out;
  // ── chalk-to-hand (time-first-question.mjs) ──
  const tipOf = () => {
    const snap = board.snapshot();
    if (!snap.active || snap.active.p <= 0.03 || snap.active.p >= 0.97) return null;
    const el = snap.board.els.find((e) => e.key === snap.active.key);
    if (!el) return null;
    const strokes = board.strokes(el.cmd, el.layer);
    const GAP = 18;
    const total = strokes.reduce((a, st) => a + st.len + GAP, 0);
    let at = snap.active.p * total;
    for (const st of strokes) {
      if (at <= st.len) {
        let acc = 0;
        for (let i = 1; i < st.pts.length; i++) {
          const [x0, y0] = st.pts[i - 1];
          const [x1, y1] = st.pts[i];
          const seg = Math.hypot(x1 - x0, y1 - y0);
          if (acc + seg >= at) {
            const t = seg ? (at - acc) / seg : 0;
            return s.flatToWorld(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
          }
          acc += seg;
        }
        return null;
      }
      at -= st.len;
      if (at <= GAP) return null;
      at -= GAP;
    }
    return null;
  };
  // ── chalk samples per element (image px), cached by element key + command ──
  const cache = new Map();
  const samplesOf = (el) => {
    const id = el.key + "|" + el.layer;
    const c = cache.get(id);
    if (c && c.cmd === el.cmd) return c.pts;
    const pts = [];
    for (const st of board.strokes(el.cmd, el.layer)) {
      for (let i = 1; i < st.pts.length; i++) {
        const [x0, y0] = st.pts[i - 1];
        const [x1, y1] = st.pts[i];
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.5));
        for (let k = 0; k < n; k++) {
          const v = s.flatToWorld(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n);
          pts.push(v.x, -v.y);
        }
      }
    }
    const arr = new Float32Array(pts);
    cache.set(id, { cmd: el.cmd, pts: arr });
    return arr;
  };
  const BAND = 4;
  const Y0 = 380;
  const Y1 = 840; // the painted board spans image y 409–820
  const edges = [];
  for (let y = Y0; y <= Y1; y += BAND) edges.push(y);
  const lessonEl = () => document.querySelector('[data-testid="stage-lesson"]');
  const panelOf = () => lessonEl()?.getAttribute("data-panel") ?? "?";
  let lastClock = board.clockMs();
  let lastX = s.tutor.root.position.x;
  let lastY = s.tutor.root.position.y;
  const t0 = performance.now();
  const loop = () => {
    if (window.__covStop) return;
    const clk = board.clockMs();
    const drawing = clk > lastClock + 0.5;
    lastClock = clk;
    const tip = drawing ? tipOf() : null;
    if (tip && chalkNode) {
      s.tutor.root.updateMatrixWorld(true);
      const m = chalkNode.matrixWorld.elements;
      out.tip.push(Math.hypot(m[12] - tip.x, m[13] - tip.y));
    }
    if (!timeOnly) {
      const p = s.tutor.root.position;
      const moving = Math.hypot(p.x - lastX, p.y - lastY) > 0.25;
      lastX = p.x;
      lastY = p.y;
      const snap = board.snapshot();
      const activeKey = snap.active && snap.active.p < 1 ? snap.active.key : null;
      let total = 0;
      let cov = 0;
      const bands = s.tutorBands(edges);
      for (const el of snap.board.els) {
        if (el.key === activeKey) continue;
        const pts = samplesOf(el);
        for (let i = 0; i < pts.length; i += 2) {
          total++;
          const y = pts[i + 1];
          if (y < Y0 || y >= Y1) continue;
          const b = bands[Math.floor((y - Y0) / BAND)];
          if (b && pts[i] >= b.x0 && pts[i] <= b.x1) cov++;
        }
      }
      const panel = panelOf();
      const status = lessonEl()?.getAttribute("data-status") ?? "";
      const phase = window.__mode.board
        ? "writing"
        : status === "thinking" || status === "answering"
          ? "interrupt answer"
          : status === "listening" || status === "paused"
            ? "listening"
            : panel === "talk"
              ? "talking"
              : panel === "right"
                ? "reacting"
                : panel === "done"
                  ? "done"
                  : "asking";
      out.frames.push([Math.round(performance.now() - t0), phase, moving ? 1 : 0, total, total ? (100 * cov) / total : 0, Math.round(p.x), Math.round(-p.y), +(lessonEl()?.getAttribute("data-step") ?? -1)]);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}, TIME_ONLY);

const t0 = Date.now();
const lessonEl = page.getByTestId("stage-lesson");
const panel = () => lessonEl.getAttribute("data-panel");
const shot = async (name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${label || "run"}-${vw}-${skill}-${name}.png` });
};
const shots = new Set();
// SHOT_AT="5:2500,8:1200": also a screenshot when step 5 has run 2.5 s (the same moment in both builds)
const shotAt = (process.env.SHOT_AT ?? "").split(",").filter(Boolean).map((x) => x.split(":").map(Number));
const stepSeen = new Map();
let firstQ = null;
let answered = 0;
const fpsLog = [];
const fpsT = setInterval(async () => {
  try {
    const st = await page.evaluate(() => window.__stage?.stats());
    if (st) fpsLog.push(st.fps);
  } catch {}
}, 5000);
const deadline = Date.now() + (TIME_ONLY ? 300_000 : 900_000);
for (;;) {
  if (Date.now() > deadline) throw new Error("timeout at panel " + (await panel()));
  const p = await panel();
  if (SHOTS && !TIME_ONLY) {
    // the 4 moments: writing (mid-stroke), talking after chalk (settled), the first question, a reaction
    const st = await page.evaluate(() => {
      const f = window.__cov.frames;
      const last = f[f.length - 1];
      let wroteBefore = f.some((x) => x[1] === "writing");
      return { phase: last?.[1], moving: last?.[2], chalk: last?.[3], wroteBefore, active: !!window.__stage.board.snapshot().active };
    });
    if (st.phase === "writing" && st.active && st.chalk > 150 && !shots.has("writing")) {
      shots.add("writing");
      await shot("2-writing");
    }
    if (st.phase === "talking" && !st.moving && st.wroteBefore && st.chalk > 150 && !shots.has("talking")) {
      // settled for a moment
      await page.waitForTimeout(500);
      const again = await page.evaluate(() => window.__cov.frames.at(-1));
      if (again[1] === "talking" && !again[2]) {
        shots.add("talking");
        await shot("1-talking");
      }
    }
  }
  // BARGE="2:1000": when step 2 has run 1 s, the learner opens the question box and types a question (barge-in);
  // screenshots while the tutor thinks / answers and at the "Tushunarli bo'ldimi?" check, then "Davom et"
  if (process.env.BARGE && !shots.has("barged")) {
    const [k, ms] = process.env.BARGE.split(":").map(Number);
    const step = Number(await lessonEl.getAttribute("data-step"));
    if (!stepSeen.has(step)) stepSeen.set(step, Date.now());
    if (step === k && p === "talk" && Date.now() - stepSeen.get(step) >= ms) {
      shots.add("barged");
      await page.getByTestId("keyboard").click();
      await page.getByTestId("question-input").fill("Nega maxrajlarni oltiga keltirdik?");
      await shot("5-listening");
      await page.getByTestId("question-input").press("Enter");
      await page.waitForTimeout(1500);
      await shot("6-answering");
      await page.getByTestId("check").waitFor({ timeout: 90000 });
      await page.waitForTimeout(1500);
      await shot("7-check");
      await page.getByTestId("check").getByRole("button", { name: "Davom et" }).click();
      if (process.env.ONLY === "barge") break;
      continue;
    }
  }
  if (shotAt.length) {
    const step = Number(await lessonEl.getAttribute("data-step"));
    if (!stepSeen.has(step)) stepSeen.set(step, Date.now());
    for (const [k, ms] of shotAt)
      if (k === step && !shots.has(`at${k}`) && Date.now() - stepSeen.get(step) >= ms) {
        shots.add(`at${k}`);
        await shot(`0-step${k}`);
      }
    if (shotAt.every(([k]) => shots.has(`at${k}`)) && process.env.ONLY === "at") break;
  }
  if (process.env.ONLY && shots.has(process.env.ONLY)) break; // SHOTS + ONLY=talking: stop after that moment
  if (p === "ask" || p === "type") {
    if (firstQ == null) {
      firstQ = (Date.now() - t0) / 1000;
      if (TIME_ONLY) break;
    }
    await page.waitForTimeout(1500); // waiting for the answer
    if (!shots.has("ask")) {
      shots.add("ask");
      await shot("3-ask");
    }
    const ok = await page.evaluate(() => {
      const run = window.__lesson;
      const a = run.state().ask;
      if (!a) return false;
      run.answer(a.step.expect.answer);
      return true;
    });
    if (ok) answered++;
    await page.waitForTimeout(300);
    continue;
  }
  if (p === "right") {
    await page.waitForTimeout(800);
    if (!shots.has("right")) {
      shots.add("right");
      await shot("4-right");
    }
    await page.evaluate(() => window.__lesson.next());
    await page.waitForTimeout(300);
    continue;
  }
  if (p === "done") break;
  if (p === "check") await page.getByTestId("check").getByRole("button", { name: "Davom et" }).click();
  await page.waitForTimeout(100);
}
const totalS = (Date.now() - t0) / 1000;
clearInterval(fpsT);
const res = await page.evaluate(() => {
  window.__covStop = true;
  return window.__cov;
});
const q = (arr, pc) => {
  const d = [...arr].sort((a, b) => a - b);
  return d.length ? d[Math.min(d.length - 1, Math.floor(d.length * pc))] : NaN;
};
const tip = res.tip;
const summary = {
  skill,
  speed: +speed,
  label,
  view: `${vw}x${vh}`,
  firstQuestionS: firstQ,
  lessonS: TIME_ONLY ? null : totalS,
  answered,
  fps: fpsLog.length ? +(fpsLog.reduce((a, b) => a + b, 0) / fpsLog.length).toFixed(1) : null,
  hand: { n: tip.length, med: q(tip, 0.5), p95: q(tip, 0.95), max: q(tip, 1), over40: tip.filter((x) => x > 40).length / (tip.length || 1) },
  phases: {},
};
if (!TIME_ONLY) {
  const groups = {};
  for (const [, phase, moving, chalk, cov] of res.frames) {
    if (chalk === 0) continue; // nothing written yet
    for (const g of [phase, phase === "writing" ? null : "non-writing", phase !== "writing" && !moving ? "non-writing settled" : null]) {
      if (!g) continue;
      (groups[g] ??= []).push(cov);
    }
  }
  for (const [g, arr] of Object.entries(groups))
    summary.phases[g] = {
      frames: arr.length,
      mean: +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2),
      p95: +q(arr, 0.95).toFixed(1),
      max: +q(arr, 1).toFixed(1),
      over1: +((100 * arr.filter((x) => x > 1).length) / arr.length).toFixed(1),
    };
  if (process.env.FRAMES) fs.writeFileSync(process.env.FRAMES, JSON.stringify(res.frames));
}
const f = (x, d = 0) => (x == null || Number.isNaN(x) ? "-" : x.toFixed(d));
console.log(
  `${label} ${skill} speed=${speed} ${vw}x${vh}: first question ${f(firstQ, 1)} s${summary.lessonS ? ` | lesson ${f(totalS, 1)} s, ${answered} answered` : ""} | fps ${summary.fps} | chalk-to-hand median ${f(summary.hand.med)} p95 ${f(summary.hand.p95)} max ${f(summary.hand.max)} (${tip.length} frames)`,
);
for (const [g, v] of Object.entries(summary.phases)) console.log(`  ${g.padEnd(20)} frames ${String(v.frames).padStart(5)} | chalk covered mean ${v.mean}% p95 ${v.p95}% max ${v.max}% | frames > 1 %: ${v.over1}%`);
if (process.env.OUT) fs.appendFileSync(process.env.OUT, JSON.stringify(summary) + "\n");
await browser.close();

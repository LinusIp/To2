// Mockup-fidelity diff (Gate 3, agent C). Renders every non-game v4 mockup (+ the v5 Darslar island states) at
// 390×844 DPR 1, screenshots the app in the matching route/state at 390×844 DPR 1, and diffs the two in the browser
// (canvas pixel data; no new dependency). Touches no app code; makes no voice calls (/api/tts + /api/stt → 204).
//
// Needs: `pnpm dev --port 5173` with MOCK_AI=1 in .dev.vars (check /api/health → mock:true).
// Run (repo root):  node docs/plan/mockup-diff/run.mjs            → all screens
//                   ONLY=Main,Path node docs/plan/mockup-diff/run.mjs
//                   SKIP_LESSON=1 …   (the lesson run takes ~3–5 min with the software-GL 3D tutor)
// Output: docs/plan/mockup-diff/<name>-{mock,app,diff}.png + results.json. PNGs are palette-compressed afterwards
// with ImageMagick or Python PIL if either is on the machine (no dependency is added to the repo).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(new URL("../../../package.json", import.meta.url));
const { chromium } = require("@playwright/test");

const ROOT = new URL("../../../", import.meta.url).pathname;
const OUT = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
const BASE = process.env.BASE ?? "http://localhost:5173";
const MOCK = "http://mock.test";
const V4 = path.join(ROOT, "docs/design/buddy-design-v4/mockup/project");
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const W = 390, H = 844;
const GUEST = { nickname: "Aziz", grade: 6, characterId: "ziyo" }; // the v4 mockups draw Ziyo, so the guest uses Ziyo too

// ── /_blob/<id> → the repo's own art (ids named in docs/design/buddy-design-v4/generator/v3ds.py) ──────────────────
const BLOB = {
  "37162549a570cee30a7d9c797005af47": "public/ui/world-map.webp", // map
  "8c2c1a248240e2820c3afe3bc9ed9147": "public/ui/classroom.webp", // desk / wall / room
  "749210c17d1e9a9a07e8704e70154091": "public/characters/lola_wave_full.webp", // lola (full body)
  "d754f11c06ba66fb12824163014478f9": "public/characters/blokbek_wave_full.webp", // blok (full body)
  "ac493c778179d99da29f5990d504672c": "public/characters/ziyo_wave_full.webp", // ziyo (full body)
  "962c1deb93c4457f8ffbb9e090bfaf44": "public/ui/ziyo_idle_face.webp", // face
  "76d54cf674e2d5eb152ddc85074ea764": "public/ui/lola_idle_face.webp",
  "43413839dca15311466815235a47441f": "public/ui/blokbek_idle_face.webp",
  "23e8f920308cddbe6699c2c87de9c572": "public/ui/ziyo_cheer_half.webp",
  "f0800c1bef47fa72a382ec7a18ec6152": "public/ui/ziyo_thumbs_half.webp",
  "9dd4a8dd4276307ac7d5ad9fb7732a66": "public/ui/ziyo_think1.webp",
  "d33731820d91eeba3d79f6982a8898ed": "public/ui/ziyo_point_full.webp",
  "580b7c1a8e07f339a07b5326732cd5ce": "public/ui/island.webp", // TOWN (v6.py) = the island with the temple
  "7799b4d8621a0703de8acf126270705e": "public/ui/meadow-island.webp", // island / base
  "5d212991444f28f20da474782f10f72e": "docs/design/buddy-design-v4/renders/sc_wave.jpg",
  "098627c87ae1ee258584bd95d96b7727": "docs/design/buddy-design-v4/renders/sc_write.jpg",
  "bb4cffc5aa216a74cd13530aafa443a8": "docs/design/buddy-design-v4/renders/sc_ask.jpg",
  "d82d7706ae434125ee6a02f8d8919553": "docs/design/buddy-design-v4/renders/sc_cheer.jpg",
};
const NUNITO_CSS = `@font-face{font-family:Nunito;font-style:normal;font-weight:200 1000;font-display:block;src:url(/_repo/public/fonts/nunito/nunito-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:Nunito;font-style:normal;font-weight:200 1000;font-display:block;src:url(/_repo/public/fonts/nunito/nunito-latin-ext.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}`;

// v5 island: read from the docs/design-v5 branch (or the working tree once it is merged)
const V5_REL = "docs/design/buddy-design-v5/darslar-island.html";
function v5Html() {
  if (fs.existsSync(path.join(ROOT, V5_REL))) return fs.readFileSync(path.join(ROOT, V5_REL), "utf8");
  return execFileSync("git", ["show", `origin/docs/design-v5:${V5_REL}`], { cwd: ROOT, encoding: "utf8" });
}

const mime = (f) => ({ ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".html": "text/html", ".js": "text/javascript" })[path.extname(f)] ?? "application/octet-stream";
const unrouted = new Set();

async function routeMock(ctx) {
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === "fonts.googleapis.com") return r.fulfill({ status: 200, contentType: "text/css", body: NUNITO_CSS.replaceAll("/_repo/", MOCK + "/_repo/") });
    if (u.origin !== MOCK) { unrouted.add(u.origin + u.pathname); return r.abort(); }
    const p = decodeURIComponent(u.pathname);
    if (p.endsWith("/support.js")) return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    const blob = p.match(/^\/_blob\/([0-9a-f]+)/);
    if (blob) {
      const f = BLOB[blob[1]];
      if (!f) { unrouted.add(p); return r.fulfill({ status: 404 }); }
      return r.fulfill({ status: 200, contentType: mime(f), body: fs.readFileSync(path.join(ROOT, f)) });
    }
    if (p.startsWith("/_repo/")) return r.fulfill({ status: 200, contentType: mime(p), body: fs.readFileSync(path.join(ROOT, p.slice(7))) });
    if (p.startsWith("/v4/")) return r.fulfill({ status: 200, contentType: "text/html", body: fs.readFileSync(path.join(V4, p.slice(4))) });
    // v5: served as /<repo path> so its ../../../public/… relative URLs resolve to the repo
    if (p === "/" + V5_REL) return r.fulfill({ status: 200, contentType: "text/html", body: v5Html() });
    if (p.startsWith("/public/")) return r.fulfill({ status: 200, contentType: mime(p), body: fs.readFileSync(path.join(ROOT, p.slice(1))) });
    unrouted.add(p);
    return r.fulfill({ status: 404 });
  });
}

// ── the screens: mockup → app route/state ───────────────────────────────────────────────────────────────────────────
// kind: "new" = first visit (no learner) · "guest" = fresh learner · seed = answers posted before the shot
const nat = ["nat-place-value", "nat-add-sub", "nat-mul", "nat-div", "nat-order-ops", "nat-powers"];
const SCREENS = [
  { name: "Splash", mock: "Splash", path: "/?splash=hold", kind: "new" },
  { name: "Welcome", mock: "Welcome", path: "/", kind: "new", wait: 2500 },
  { name: "OnbTutor", mock: "OnbTutor", path: "/onboarding?s=tutor", kind: "new" },
  { name: "OnbGrade", mock: "OnbGrade", path: "/onboarding?s=grade", kind: "new" },
  { name: "OnbPlacement", mock: "OnbPlacement", path: "/onboarding?s=placement" },
  { name: "OnbPlacementQ", mock: "OnbPlacementQ", path: "/onboarding?s=test", wait: 2500 },
  { name: "OnbGoal", mock: "OnbGoal", path: "/onboarding?s=goal" },
  { name: "OnbReminder", mock: "OnbReminder", path: "/onboarding?s=reminder" },
  { name: "OnbProfile", mock: "OnbProfile", path: "/onboarding?s=profile" },
  { name: "OnbReady", mock: "OnbReady", path: "/onboarding?s=ready", wait: 2500 },
  { name: "Main", mock: "Main", path: "/home" },
  { name: "Subject", mock: "Subject", path: "/fan/matematika" },
  { name: "Locked", mock: "Locked", path: "/fan/matematika?locked=1" },
  { name: "Path", mock: "Path", path: "/tower/kasrlar" },
  { name: "Loading", mock: "Loading", path: "/dev/screens?s=Loading" },
  { name: "Q", mock: "Q", path: "/practice/frac-add-like?demo=q" },
  { name: "QSel", mock: "QSel", path: "/practice/frac-add-like?demo=sel" },
  { name: "QRight", mock: "QRight", path: "/practice/frac-add-like?demo=right" },
  { name: "QWrong", mock: "QWrong", path: "/practice/frac-add-like?demo=wrong" },
  { name: "Exit", mock: "Exit", path: "/practice/frac-add-like?demo=exit" },
  { name: "Done", mock: "Done", path: "/practice/frac-add-like?demo=done" },
  { name: "GoalDone", mock: "GoalDone", path: "/practice/frac-add-like?demo=goal" },
  { name: "Streak", mock: "Streak", path: "/practice/frac-add-like?demo=streak" },
  {
    name: "Review", mock: "Review", path: "/review",
    seed: [
      { skillId: "frac-add-like", question: "2/7 + 3/7", expect: { kind: "fraction", answer: "5/7" }, given: "5/14", source: "practice" },
      { skillId: "nat-mul", question: "3 × 5", expect: { kind: "number", answer: "15" }, given: "8", source: "practice" },
      { skillId: "pct-of-number", question: "25% 80 dan", expect: { kind: "number", answer: "20" }, given: "25", source: "practice" },
    ],
  },
  { name: "Achievements", mock: "Achievements", path: "/rewards" },
  { name: "Profile", mock: "Profile", path: "/profile" },
  { name: "Settings", mock: "Settings", path: "/settings" },
  { name: "ParentPin", mock: "ParentPin", path: "/parent" },
  { name: "ParentDash", mock: "ParentDash", path: "/parent?demo=1" },
  { name: "Tutors", mock: "Tutors", path: "/tutors" },
  { name: "AskTutor", mock: "AskTutor", path: "/tutors/ask?q=" + encodeURIComponent("6/8 ni qanday qisqartiraman?"), wait: 5000 },
  { name: "AllDone", mock: "AllDone", path: "/all-done" },
  { name: "Offline", mock: "Offline", path: "/dev/screens?s=Offline" },
  { name: "AIError", mock: "AIError", path: "/dev/screens?s=AIError" },
  { name: "Update", mock: "Update", path: "/dev/screens?s=Update" },
  // v5 Darslar island (agent D): the unit "Natural sonlar" = /tower/natural-sonlar
  { name: "island-first", v5: "first", path: "/tower/natural-sonlar", grade: 5 },
  { name: "island-progress", v5: "progress", path: "/tower/natural-sonlar", grade: 5, master: nat.slice(0, 3) },
  { name: "island-complete", v5: "complete", path: "/tower/natural-sonlar", grade: 5, master: nat },
  { name: "island-locked", v5: "locked", path: "/tower/natural-sonlar", grade: 5, master: nat.slice(0, 3), after: async (page) => { await page.locator('[aria-label^="5-dars"]').first().click({ force: true }); await page.waitForTimeout(500); } },
];
// lesson states come from one run of /lesson/nat-mul (its step 3 is the mockup's "4 · 5 = ?" with 15 / 20 / 25)
const LESSON = ["LessonIntro", "LessonWrite", "Report", "LessonExit", "LessonAsk", "LessonListen", "LessonHint", "LessonType", "LessonRight"];
// not diffed: Flow (an interactive prototype of Q → QRight/QWrong → Done → Streak; its {{templates}} need the
// claude.ai runtime, and every state it shows is diffed above) and the games screens (removed from the product)

const want = (n) => !ONLY || ONLY.has(n);
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const results = [];
const voice = { tts: 0, stt: 0 };

async function newCtx(kind, grade) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "uz-UZ", reducedMotion: "reduce",
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", permissions: ["microphone"] });
  await ctx.route("**/api/tts**", (r) => { voice.tts++; return r.fulfill({ status: 204 }); });
  await ctx.route("**/api/stt**", (r) => { voice.stt++; return r.fulfill({ status: 204 }); });
  if (kind !== "new") {
    const r = await ctx.request.post(BASE + "/api/user", { data: { ...GUEST, grade: grade ?? GUEST.grade } });
    if (!r.ok()) throw new Error("guest failed " + r.status());
    await ctx.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
  }
  return ctx;
}

async function shootMock(name, spec) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await routeMock(ctx);
  const page = await ctx.newPage();
  const url = spec.v5 ? `${MOCK}/${V5_REL}#state=${spec.v5}&shot` : `${MOCK}/v4/${spec.mock}.dc.html`;
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // freeze CSS animations at their start (float / pulse / sheet slide-in)
  await page.addStyleTag({ content: "*,*::before,*::after{animation-delay:-10s!important;animation-play-state:paused!important;transition:none!important}" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}-mock.png`, clip: { x: 0, y: 0, width: W, height: H } });
  await ctx.close();
}

async function settle(page, ms = 1800) {
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForTimeout(ms);
}

async function seed(ctx, s) {
  for (const a of s.seed ?? []) {
    const r = await ctx.request.post(BASE + "/api/answer", { data: { ...a, hintUsed: false, firstTry: true } });
    if (!r.ok()) console.warn("seed failed", s.name, r.status());
  }
  for (const skillId of s.master ?? []) {
    for (let i = 0; i < 8; i++) await ctx.request.post(BASE + "/api/answer", { data: { skillId, expect: { kind: "number", answer: "1" }, given: "1", source: "practice", hintUsed: false, firstTry: true } });
  }
}

async function shootApp(s) {
  const ctx = await newCtx(s.kind ?? "guest", s.grade);
  await seed(ctx, s);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  const resp = await page.goto(BASE + s.path, { waitUntil: "load", timeout: 60000 });
  await settle(page, s.wait ?? 1800);
  if (s.after) await s.after(page);
  await page.screenshot({ path: `${OUT}/${s.name}-app.png` });
  const rec = { status: resp?.status(), final: new URL(page.url()).pathname + new URL(page.url()).search, errors };
  await ctx.close();
  return rec;
}

// ── the lesson: one run, a shot per mockup state ────────────────────────────────────────────────────────────────────
async function shootLesson() {
  const ctx = await newCtx("guest");
  const page = await ctx.newPage();
  const log = {};
  const shot = async (n) => { if (want(n)) await page.screenshot({ path: `${OUT}/${n}-app.png` }); log[n] = { panel: await page.getByTestId("stage-lesson").getAttribute("data-panel").catch(() => null), step: await page.getByTestId("stage-lesson").getAttribute("data-step").catch(() => null) }; };
  const L = () => page.getByTestId("stage-lesson");
  await page.addInitScript(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k); });
  await page.goto(BASE + "/lesson/nat-mul?speed=4", { waitUntil: "load", timeout: 60000 });
  const b = page.getByTestId("start");
  await b.waitFor({ state: "visible", timeout: 30000 }).catch(() => {});
  if (await b.isVisible().catch(() => false)) await b.click();
  await L().and(page.locator('[data-ready="1"]')).waitFor({ timeout: 60000 });
  await page.waitForTimeout(300);
  await shot("LessonIntro");
  try {
    await page.getByTestId("tutor-mode").filter({ hasText: "doskaga yozmoqda" }).waitFor({ timeout: 90000 });
    await page.waitForTimeout(2500);
    await shot("LessonWrite");
    // Xabar → the report sheet over the writing lesson
    await page.getByRole("button", { name: /xabar/i }).first().click();
    await page.waitForTimeout(800);
    await shot("Report");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    const close = page.getByRole("button", { name: /yopish|bekor/i }).filter({ visible: true });
    if (await page.getByRole("dialog").count()) await close.first().click().catch(() => {});
    await page.waitForTimeout(400);
    // ✕ → the exit sheet
    await page.getByRole("button", { name: "Darsni yopish" }).click();
    await page.waitForTimeout(700);
    await shot("LessonExit");
    await page.getByTestId("exit-stay").click();
  } catch (e) { log.writeErr = String(e).slice(0, 200); }
  const tiles = page.getByRole("group", { name: "Javob variantlari" });
  try {
    await tiles.waitFor({ timeout: 240000 });
    await page.waitForTimeout(1200);
    await shot("LessonAsk");
    // a wrong pick → LessonHint; Qayta urinish; the keyboard button → LessonType; "20" → LessonRight
    await tiles.getByRole("button", { name: "15", exact: true }).click();
    await page.getByTestId("hint-sheet").waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    await shot("LessonHint");
    await page.getByTestId("hint-sheet").getByRole("button", { name: "Qayta urinish" }).click();
    await page.waitForTimeout(600);
    await page.getByTestId("keyboard").click();
    await L().and(page.locator('[data-panel="type"]')).waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    await shot("LessonType");
    await page.getByTestId("key-2").click();
    await page.getByTestId("key-0").click();
    await page.getByTestId("send").click();
    await page.getByTestId("right-sheet").waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    await shot("LessonRight");
    await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
    // the next question (step 8): hold the mic → LessonListen (fake mic; /api/stt is stubbed → "didn't hear")
    await tiles.waitFor({ timeout: 240000 });
    await page.waitForTimeout(800);
    const box = await page.getByTestId("talk").boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(1500);
      await shot("LessonListen");
      await page.mouse.up();
      await page.waitForTimeout(2500);
      log.afterListen = { panel: await L().getAttribute("data-panel"), aiError: await page.getByTestId("lesson-ai-error").isVisible().catch(() => false) };
      if (log.afterListen.aiError && want("AIError")) await page.screenshot({ path: `${OUT}/AIError-lesson-app.png` });
    }
  } catch (e) { log.askErr = String(e).slice(0, 300); }
  await ctx.close();
  return log;
}

// ── the diff (in a blank page: both PNGs → canvas → pixel data) ─────────────────────────────────────────────────────
const diffCtx = await browser.newContext({ viewport: { width: 800, height: 900 }, deviceScaleFactor: 1 });
const diffPage = await diffCtx.newPage();
await diffPage.setContent("<html><body></body></html>");
async function diff(name) {
  const a = fs.readFileSync(`${OUT}/${name}-mock.png`).toString("base64");
  const b = fs.readFileSync(`${OUT}/${name}-app.png`).toString("base64");
  const r = await diffPage.evaluate(async ([a, b, W, H]) => {
    const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/png;base64," + s; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const px = (img) => { const c = new OffscreenCanvas(W, H); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0); return g.getImageData(0, 0, W, H).data; };
    const A = px(ia), B = px(ib);
    const out = new ImageData(W, H);
    const TOL = 40; // max channel delta (of 255) still counted as "the same": absorbs anti-aliasing and JPEG/webp noise
    let diffPx = 0;
    for (let i = 0; i < A.length; i += 4) {
      const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
      const lum = 0.299 * A[i] + 0.587 * A[i + 1] + 0.114 * A[i + 2];
      const base = 200 + lum * 0.2; // the mockup, faded
      if (d > TOL) { diffPx++; out.data[i] = 230; out.data[i + 1] = 30; out.data[i + 2] = 60; }
      else { out.data[i] = out.data[i + 1] = out.data[i + 2] = base; }
      out.data[i + 3] = 255;
    }
    // coarse "layout" diff: 13×13 px blocks (30×65 grid), mean colour per block, differs if a channel moves > 24
    const S = 13; let blocks = 0, diffBlocks = 0;
    for (let by = 0; by + S <= H; by += S) for (let bx = 0; bx + S <= W; bx += S) {
      let ra = 0, ga = 0, ba = 0, rb = 0, gb = 0, bb = 0;
      for (let y = by; y < by + S; y++) for (let x = bx; x < bx + S; x++) { const i = (y * W + x) * 4; ra += A[i]; ga += A[i + 1]; ba += A[i + 2]; rb += B[i]; gb += B[i + 1]; bb += B[i + 2]; }
      const n = S * S; blocks++;
      if (Math.max(Math.abs(ra - rb), Math.abs(ga - gb), Math.abs(ba - bb)) / n > 24) {
        diffBlocks++;
        for (let y = by; y < by + S; y++) for (let x = bx; x < bx + S; x++) if (x === bx || y === by) { const i = (y * W + x) * 4; out.data[i] = 255; out.data[i + 1] = 150; out.data[i + 2] = 0; }
      }
    }
    const c = new OffscreenCanvas(W, H); c.getContext("2d").putImageData(out, 0, 0);
    const blob = await c.convertToBlob({ type: "image/png" });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { px: +(100 * diffPx / (W * H)).toFixed(1), block: +(100 * diffBlocks / blocks).toFixed(1), png: btoa(s), sizes: [ia.width, ia.height, ib.width, ib.height] };
  }, [a, b, W, H]);
  fs.writeFileSync(`${OUT}/${name}-diff.png`, Buffer.from(r.png, "base64"));
  return { px: r.px, block: r.block, sizes: r.sizes };
}

// ── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
for (const s of SCREENS) {
  if (!want(s.name)) continue;
  const rec = { name: s.name, mock: s.v5 ? `v5 darslar-island #${s.v5}` : `${s.mock}.dc.html`, route: s.path };
  try {
    await shootMock(s.name, s);
    Object.assign(rec, await shootApp(s));
    Object.assign(rec, await diff(s.name));
  } catch (e) { rec.err = String(e).slice(0, 300); }
  console.log(rec.name, rec.px ?? "", rec.block ?? "", rec.err ?? "");
  results.push(rec);
}
if (!process.env.SKIP_LESSON && LESSON.some(want)) {
  let log = {};
  try { log = await shootLesson(); } catch (e) { log.err = String(e).slice(0, 300); }
  for (const n of LESSON) {
    if (!want(n)) continue;
    const rec = { name: n, mock: `${n}.dc.html`, route: "/lesson/nat-mul?speed=4", state: log[n] ?? null, lessonLog: log };
    try {
      await shootMock(n, { mock: n });
      if (fs.existsSync(`${OUT}/${n}-app.png`) && log[n]) Object.assign(rec, await diff(n));
      else rec.err = "state not reached";
    } catch (e) { rec.err = String(e).slice(0, 300); }
    console.log(n, rec.px ?? "", rec.block ?? "", rec.err ?? "");
    results.push(rec);
  }
}
await browser.close();
const prev = fs.existsSync(`${OUT}/results.json`) ? JSON.parse(fs.readFileSync(`${OUT}/results.json`, "utf8")) : [];
const merged = [...prev.filter((p) => !results.some((r) => r.name === p.name)), ...results];
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(merged, null, 1));
fs.writeFileSync(`${OUT}/run-meta.json`, JSON.stringify({ voice, unrouted: [...unrouted], at: new Date().toISOString() }, null, 1));
console.log("voice requests (all stubbed):", voice, "unrouted:", [...unrouted].slice(0, 10));

// palette-compress the PNGs (ImageMagick or PIL, whichever exists)
const pngs = fs.readdirSync(OUT).filter((f) => f.endsWith(".png")).map((f) => path.join(OUT, f));
try { execFileSync("python3", ["-I", "-c", "import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n  im=Image.open(f)\n  if im.mode!='P': im.convert('RGB').quantize(128,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).save(f,optimize=True)", ...pngs]); }
catch { try { for (const f of pngs) execFileSync("convert", [f, "-colors", "128", "PNG8:" + f]); } catch { console.warn("PNGs left uncompressed"); } }

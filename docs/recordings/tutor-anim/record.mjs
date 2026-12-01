// Before/after recordings + fps/allocation readings for the tutor runtime (src/lib/tutor).
// 0 VoiceLab credits: the talk clips use a generated test tone (WebAudio analyser lip-sync).
//
//   node docs/recordings/tutor-anim/record.mjs before http://localhost:5213   # prototype motion
//   node docs/recordings/tutor-anim/record.mjs after  http://localhost:5213   # /dev/tutor (needs a dev server)
//   node docs/recordings/tutor-anim/record.mjs fps    http://localhost:5213   # 4× CPU throttle + allocations
//
// "before" serves docs/design/buddy-design-v4/prototype/index.html from disk with three.js from node_modules,
// a Draco decoder added to its GLTFLoader (the Tripo GLBs are Draco-compressed) and its lesson functions
// exposed on window.__proto. The prototype itself is not changed.
import { chromium } from "@playwright/test";
import { readFileSync, readdirSync, renameSync, rmSync, mkdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const mode = process.argv[2] ?? "after";
const base = process.argv[3] ?? "http://localhost:5213";
// GPU GL where available (Windows: ANGLE D3D11); GL=swiftshader forces software GL
const GL = process.env.GL ?? (process.platform === "win32" ? "d3d11" : "swiftshader");
const ARGS = [`--use-angle=${GL}`, "--enable-unsafe-swiftshader", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function record(name, size, run) {
  const tmp = join(HERE, ".tmp-" + name);
  rmSync(tmp, { recursive: true, force: true });
  const browser = await chromium.launch({ headless: true, args: ARGS });
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: tmp, size } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log(`  [${name}] pageerror: ${e.message}`));
  try {
    await run(page, ctx);
  } finally {
    await ctx.close();
    await browser.close();
  }
  const f = readdirSync(tmp).find((x) => x.endsWith(".webm"));
  const out = join(HERE, name + ".webm");
  renameSync(join(tmp, f), out);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`  ${name}.webm  ${(statSync(out).size / 1e6).toFixed(2)} MB`);
}

// ── before: the v4 prototype ──────────────────────────────────────────────────────────────────
const PROTO = join(ROOT, "docs/design/buddy-design-v4/prototype");
const MIME = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".webp": "image/webp", ".html": "text/html" };
function protoHtml() {
  let h = readFileSync(join(PROTO, "index.html"), "utf8");
  h = h.replace(/"three":"[^"]+"/, '"three":"/three/build/three.module.js"').replace(/"three\/addons\/":"[^"]+"/, '"three/addons/":"/three/examples/jsm/"');
  h = h.replace(
    "import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';",
    "import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';\nimport { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';",
  );
  h = h.replace("new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)", "new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'))");
  const end = h.lastIndexOf("</script>");
  return h.slice(0, end) + "\nwindow.__proto = { gesture, jump, play, ready: () => !!Z };\n" + h.slice(end);
}
async function openProto(page) {
  await page.route("http://proto.test/**", (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/" || p === "/index.html") return route.fulfill({ contentType: "text/html", body: protoHtml() });
    const glb = p.match(/^\/tutor-(\w+)\.glb\.txt$/);
    if (glb) return route.fulfill({ contentType: "text/plain", body: readFileSync(join(ROOT, `public/models/tripo/${glb[1]}.glb`)).toString("base64") });
    let file = null;
    if (p.startsWith("/three/")) file = join(ROOT, "node_modules", p);
    else if (p.startsWith("/draco/")) file = join(ROOT, "public", p);
    else file = join(PROTO, p);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: MIME[extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
  });
  await page.goto("http://proto.test/index.html", { waitUntil: "load" });
  await page.waitForFunction(() => window.__proto?.ready(), null, { timeout: 60000 });
  await sleep(800);
}

async function before() {
  const size = { width: 430, height: 760 };
  console.log("before (prototype):");
  await record("before-idle", size, async (page) => {
    await openProto(page);
    await sleep(6000);
  });
  await record("before-talk", size, async (page) => {
    await openProto(page);
    await page.click("#tapnote"); // step 1: "Salom! Men Ziyo…" + wave
    await sleep(5500);
  });
  await record("before-walk-write", size, async (page) => {
    await openProto(page);
    await page.evaluate(() => {
      document.querySelector("#tapnote")?.remove();
      window.__proto.play(1); // goes to the board and draws the groups
    });
    await sleep(9000);
  });
  await record("before-gestures", size, async (page) => {
    await openProto(page);
    for (const g of ["wave", "point", "jump"]) {
      await page.evaluate((g) => (g === "jump" ? window.__proto.jump() : window.__proto.gesture(g)), g);
      await sleep(1600);
      await page.evaluate(() => window.__proto.gesture("idle"));
      await sleep(700);
    }
  });
}

// ── after: /dev/tutor ─────────────────────────────────────────────────────────────────────────
async function openDev(page, tutor) {
  await page.goto(`${base}/dev/tutor?bare=1`, { waitUntil: "load", timeout: 120000 });
  await page.waitForFunction(() => window.__dev && window.__tutor, null, { timeout: 90000 });
  if (tutor !== "ziyo") {
    await page.evaluate((t) => window.__dev.setTutor(t), tutor);
    await page.waitForFunction((t) => window.__tutor?.root.name === "tutor-" + t, tutor, { timeout: 30000 });
  }
  await sleep(1200);
}
const cap = (page, text) => page.evaluate((t) => window.__dev.setCaption(t), text);

async function after() {
  const size = { width: 860, height: 540 };
  console.log("after (/dev/tutor):");
  await record("after-idle", size, async (page) => {
    await openDev(page, "ziyo");
    await cap(page, "idle");
    await sleep(7000);
  });
  await record("after-talk", size, async (page) => {
    await openDev(page, "lola");
    await cap(page, "say() — analyser lip-sync + beats");
    await page.evaluate(() => window.__dev.sayTest());
    await sleep(4200);
    await cap(page, "askQuestion → looks at the answers");
    await page.evaluate(() => window.__tutor.event("askQuestion"));
    await sleep(2200);
  });
  await record("after-walk", size, async (page) => {
    await openDev(page, "blokbek");
    for (const [spot, label] of [["right", "walkTo(right)"], ["centre", "walkTo(centre)"], ["left", "walkTo(left)"]]) {
      await cap(page, label);
      await page.evaluate((s) => window.__tutor.walkTo(window.__dev.spots[s]), spot);
      await sleep(2600);
    }
  });
  await record("after-write", size, async (page) => {
    await openDev(page, "ziyo");
    await cap(page, "write() — step, approach, stroke, pen up");
    await page.evaluate(() => window.__dev.write(2));
    await sleep(13000);
  });
  await record("after-gestures", size, async (page) => {
    await openDev(page, "lola");
    for (const g of ["wave", "cheer", "think"]) {
      await cap(page, `gesture("${g}")`);
      await page.evaluate((g) => window.__tutor.gesture(g), g);
      await sleep(g === "think" ? 2700 : 2000);
    }
    await cap(page, "calm: cheer at 30 %, no jump");
    await page.evaluate(() => window.__dev.setCalm(true));
    await sleep(200);
    await page.evaluate(() => window.__tutor.gesture("cheer"));
    await sleep(1900);
  });
}

// ── fps + allocations ─────────────────────────────────────────────────────────────────────────
async function fps() {
  const browser = await chromium.launch({ headless: true, args: [...ARGS, "--js-flags=--expose-gc", "--enable-precise-memory-info"] });
  const probe = await (await browser.newPage()).evaluate(() => {
    const c = document.createElement("canvas").getContext("webgl2");
    const e = c?.getExtension("WEBGL_debug_renderer_info");
    return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown GL";
  });
  console.log(`fps, Chrome 4× CPU throttle, 390×844 @ dpr 2, GL: ${probe}`);
  for (const tutor of ["ziyo", "lola", "blokbek"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await openDev(page, tutor);
    // allocation check: 3000 controller updates in a tight loop (talking + walking + a gesture), heap delta
    const alloc = await page.evaluate(async () => {
      const t = window.__tutor;
      t.say("Salom! Bugun kasrlarni qo'shishni o'rganamiz.", null);
      t.walkTo(window.__dev.spots.right);
      t.gesture("wave");
      for (let i = 0; i < 300; i++) t.update(1 / 60); // warm-up (JIT)
      window.gc();
      const m0 = performance.memory.usedJSHeapSize;
      for (let i = 0; i < 3000; i++) t.update(1 / 60);
      const m1 = performance.memory.usedJSHeapSize;
      return (m1 - m0) / 3000;
    });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.evaluate(() => {
      const t = window.__tutor;
      const upd = t.update.bind(t);
      window.__u = [];
      t.update = (dt) => {
        const a = performance.now();
        upd(dt);
        window.__u.push(performance.now() - a);
      };
      window.__f = [];
      const loop = (ts) => {
        window.__f.push(ts);
        if (window.__f.length < 100000) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      window.__dev.write(1); // walk to the board and write while measuring
    });
    await sleep(6000);
    await page.evaluate(() => window.__tutor.event("writeEnd"));
    await page.evaluate(() => window.__dev.sayTest());
    await sleep(4000);
    await page.evaluate(() => window.__tutor.gesture("cheer"));
    await sleep(2000);
    const r = await page.evaluate(() => {
      const f = window.__f;
      const d = f.slice(1).map((x, i) => x - f[i]).sort((a, b) => a - b);
      const u = window.__u.slice().sort((a, b) => a - b);
      const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
      return { fps: (f.length - 1) / ((f[f.length - 1] - f[0]) / 1000), p50: q(d, 0.5), p95: q(d, 0.95), u50: q(u, 0.5), u95: q(u, 0.95) };
    });
    console.log(
      `  ${tutor.padEnd(8)} ${r.fps.toFixed(1)} fps · frame p50 ${r.p50.toFixed(1)} ms / p95 ${r.p95.toFixed(1)} ms · controller.update p50 ${r.u50.toFixed(3)} ms / p95 ${r.u95.toFixed(3)} ms (throttled) · heap Δ per update ${alloc.toFixed(1)} B`,
    );
    await ctx.close();
  }
  await browser.close();
}

mkdirSync(HERE, { recursive: true });
if (mode === "before") await before();
else if (mode === "after") await after();
else if (mode === "fps") await fps();
else console.log("mode: before | after | fps");

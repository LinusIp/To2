// While the tutor writes, his chalk (the rig's chalkW node) must sit ON the tip of the stroke the board is drawing.
// For each tutor, writes every chalk element of one lesson with stage.write on /dev/stage at 390×844 and measures,
// every frame while a stroke is being drawn (pen down), the image-px distance between chalkW and the stroke tip.
// Prints max / p95 / median per tutor; exit 1 if p95 > LIMIT. Optional: --shot <png> saves a mid-writing screenshot.
//   node scripts/chalk-tip-check.mjs http://localhost:5212 [lesson=nat-mul] [--shot docs/…png]
import { chromium } from "@playwright/test";
const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:5212";
const lesson = args.find((a) => /^[a-z]+(-[a-z]+)+$/.test(a)) ?? "nat-mul";
const shot = args.includes("--shot") ? args[args.indexOf("--shot") + 1] : null;
const LIMIT = 12; // image px (≈ 5 screen px on a 390-wide phone)
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.goto(`${base}/dev/stage`, { waitUntil: "load" });
let bad = 0;
for (const [id, name] of (process.env.ONE ? [["ziyo", "Ziyo"]] : [["ziyo", "Ziyo"], ["lola", "Lola"], ["blokbek", "Blokbek"]])) {
  await page.getByRole("radio", { name }).click();
  await page.waitForFunction(() => { const s = window.__stage; return s && !s.tutorFallback && s.tutorBox() && window.__lessonScripts; }, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const r = await page.evaluate(
    async ({ lesson, wantShot }) => {
      const s = window.__stage;
      const board = s.board;
      board.setState(window.__boardModel.emptyBoard());
      const chalkNode = s.tutor.root.getObjectByName("chalkW");
      const d = [];
      const perEl = {};
      const far = {};
      let shotAt = null;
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
            // the point `at` along this stroke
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
          if (at <= GAP) return null; // pen up between strokes
          at -= GAP;
        }
        return null;
      };
      let on = true;
      let lastClock = board.clockMs();
      const loop = () => {
        if (!on) return;
        // only frames where the board is actually drawing (its clock advanced): a held board draws nothing
        const clk = board.clockMs();
        const drawing = clk > lastClock + 0.5;
        lastClock = clk;
        const tip = drawing ? tipOf() : null;
        if (tip && chalkNode) {
          s.tutor.root.updateMatrixWorld(true);
          const m = chalkNode.matrixWorld.elements;
          const dist = Math.hypot(m[12] - tip.x, m[13] - tip.y);
          d.push(dist);
          const key = board.snapshot().active?.key ?? "?";
          (perEl[key] ??= []).push(Math.round(dist));
          if (dist > 60) (far[key] ??= []).push(`root ${Math.round(s.tutor.root.position.x)} chalk ${Math.round(m[12])},${Math.round(-m[13])}→${Math.round(tip.x)},${Math.round(-tip.y)}`);
          if (wantShot && shotAt === null && d.length > 40) shotAt = dist;
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      const script = window.__lessonScripts[lesson];
      const cmds = script.steps.flatMap((st) => st.chalk ?? []);
      let shotTaken = false;
      for (const c of cmds) {
        await s.write(c);
        if (wantShot && !shotTaken && shotAt !== null) {
          shotTaken = true;
          window.__pauseForShot = true;
        }
      }
      on = false;
      await s.toFront();
      d.sort((a, b) => a - b);
      const q = (p) => (d.length ? d[Math.min(d.length - 1, Math.floor(d.length * p))] : NaN);
      const worst = Object.entries(perEl).map(([k, v]) => [k, Math.max(...v), v.length, (far[k] ?? []).slice(0, 2).join(" ")]).sort((a, b) => b[1] - a[1]).slice(0, 6);
      return { n: d.length, max: d[d.length - 1], p95: q(0.95), med: q(0.5), cmds: cmds.length, worst };
    },
    { lesson, wantShot: false },
  );
  const ok = r.p95 <= LIMIT;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${id.padEnd(8)} ${lesson}: ${r.cmds} elements, ${r.n} pen-down frames — chalk-to-tip median ${r.med?.toFixed(1)} · p95 ${r.p95?.toFixed(1)} · max ${r.max?.toFixed(1)} image px`);
  if (process.env.WORST) for (const w of r.worst) console.log("     ", w.join(" | "));
}
if (shot) {
  // a mid-writing screenshot (Ziyo): start a long element and shoot once the stroke is well under way
  await page.getByRole("radio", { name: "Ziyo" }).click();
  await page.waitForFunction(() => { const s = window.__stage; return s && !s.tutorFallback && s.tutorBox(); }, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  await page.evaluate((lesson) => {
    const s = window.__stage;
    s.board.setState(window.__boardModel.emptyBoard());
    const cmds = window.__lessonScripts[lesson].steps.flatMap((st) => st.chalk ?? []);
    void (async () => { for (const c of cmds.slice(0, 3)) await s.write(c); })();
  }, lesson);
  await page.waitForFunction(() => { const a = window.__stage.board.snapshot().active; return a && a.p > 0.55; }, null, { timeout: 60000, polling: 16 });
  await page.screenshot({ path: shot });
  console.log("shot:", shot);
}
await browser.close();
process.exit(bad ? 1 : 0);

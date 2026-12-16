// Before / after pose shots of the speaking tutor's rig: the same driver poses on two models (e.g. the v2 rig and
// the v3 rig), rendered on /dev/speaking and written side by side. The driver is posed by hand (no animation), dt = 0.
//   node scripts/speaking-poses.mjs <base url> <out.jpg> <modelA> <modelB>     (model "" = the default model)
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const [base = "http://localhost:5291", out = "poses.jpg", A = "speaking-buddy-v2", B = ""] = process.argv.slice(2);
const D = Math.PI / 180;
// [name, channels, extras, camera {pos, look} relative to the root (rig px), fov]
const side = { pos: [1150, 560, 160], look: [120, 470, 40] }; // from his left (the free arm), nearly side-on
const POSES = [
  ["elbow 45°", { pFwd: 0.25, pElb: 45 * D }, {}, side],
  ["elbow 90°", { pFwd: 0.25, pElb: 90 * D }, {}, side],
  ["elbow 130°", { pFwd: 0.25, pElb: 130 * D }, {}, side],
  ["forearm twist (palm up)", { pFwd: 0.35, pElb: 90 * D, pOut: 0.15 }, { palmL: [0.1, 1, 0.25, 1] }, { pos: [700, 900, 1000], look: [120, 470, 60] }],
  ["wrist 60° + roll", { pFwd: 0.35, pElb: 95 * D, pOut: 0.2 }, { wristL: [60 * D, 0], palmL: [0, 0.15, 1, 1] }, { pos: [600, 600, 1150], look: [120, 480, 60] }],
  ["arm high (shoulder)", { pOut: 2.3, pElb: 0.3 }, {}, { pos: [350, 650, 1300], look: [80, 540, 0] }],
  ["deep lean 31°", { lean: 0.55, pFwd: 0.3, pElb: 0.6, wFwd: 0.3, wElb: 0.6 }, {}, { pos: [1400, 500, 150], look: [0, 400, 0] }],
  ["knee 70°", { rootY: -40, pOut: 1.1, pElb: 0.4 }, { legs: { swingL: 0.65, kneeL: 1.2 } }, { pos: [1250, 420, 1000], look: [40, 270, 0] }],
];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader"] });
const tmp = join(tmpdir(), "speak-poses");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const errors = [];
for (const [mi, model] of [A, B].entries()) {
  const page = await browser.newPage({ viewport: { width: 420, height: 420 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${base}/dev/speaking?bare=1${model ? `&model=${model}` : ""}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__speak?.tutor?.(), null, { timeout: 120000 });
  await page.evaluate(async () => {
    const s = window.__speak;
    s.stopLoop();
    await s.step(300);
  });
  for (const [pi, [name, ch, ex, cam]] of POSES.entries()) {
    await page.evaluate(({ ch, ex, cam }) => {
      const s = window.__speak;
      const t = s.tutor();
      const d = t.driver;
      const C = window.__speakC;
      d.pose.fill(0);
      d.handL.set(window.__speakHands.relaxed);
      for (const [k, val] of Object.entries(ch)) d.pose[C[k]] = val;
      d.palmL.fill(0); d.palmR.fill(0); d.wristL.fill(0); d.wristR.fill(0);
      Object.assign(d.legs, { swingL: 0, swingR: 0, kneeL: 0, kneeR: 0, outL: 0, outR: 0, bob: 0 });
      if (ex.palmL) d.palmL.set(ex.palmL);
      if (ex.wristL) d.wristL.set(ex.wristL);
      if (ex.legs) Object.assign(d.legs, ex.legs);
      d.write.w = 0; d.aim.w = 0; d.look.w = 0; d.dt = 0;
      for (let i = 0; i < 60; i++) d.update(); // the palm roll follows on a spring
      const p = t.root.position;
      s.camera([p.x + cam.pos[0], cam.pos[1], p.z + cam.pos[2]], [p.x + cam.look[0], cam.look[1], p.z + cam.look[2]], 30);
    }, { ch, ex, cam });
    await page.locator("canvas").screenshot({ path: join(tmp, `p${pi}_${mi}.png`) });
    void name;
  }
  await page.close();
}
// sheet: one row per pose, A | B, with labels
const rows = POSES.map(([name], pi) => {
  const f = join(tmp, `row${pi}.png`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(tmp, `p${pi}_0.png`), "-i", join(tmp, `p${pi}_1.png`), "-filter_complex",
    `[0]drawtext=text='${A || "default"} · ${name}':x=8:y=8:fontsize=15:fontcolor=white:box=1:boxcolor=black@0.55[a];` +
    `[1]drawtext=text='${B || "v3 (default)"} · ${name}':x=8:y=8:fontsize=15:fontcolor=white:box=1:boxcolor=black@0.55[b];[a][b]hstack`, f]);
  return f;
});
for (let i = 0; i < rows.length; i += 2) {
  const pair = rows.slice(i, i + 2);
  const f = join(tmp, `pair${i / 2}.png`);
  if (pair.length === 2) execFileSync("ffmpeg", ["-v", "error", "-y", "-i", pair[0], "-i", pair[1], "-filter_complex", "hstack", f]);
  else execFileSync("ffmpeg", ["-v", "error", "-y", "-i", pair[0], f]);
}
const pairs = Array.from({ length: Math.ceil(rows.length / 2) }, (_, i) => join(tmp, `pair${i}.png`));
execFileSync("ffmpeg", ["-v", "error", "-y", ...pairs.flatMap((p) => ["-i", p]), "-filter_complex", `vstack=inputs=${pairs.length}`, "-q:v", "4", out]);
console.log(`wrote ${out}; console errors: ${errors.length ? errors.join(" | ") : "none"}`);
await browser.close();

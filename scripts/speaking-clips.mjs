// Records short clips of the speaking tutor's moves from /dev/speaking (deterministic: the bench is stepped by
// hand at 60 fps and one frame is grabbed every 1/24 s), then encodes small mp4s with ffmpeg.
//   node scripts/speaking-clips.mjs <base url> <out dir> <label> [model id] [moves…]
//   e.g. node scripts/speaking-clips.mjs http://localhost:5291 docs/plan/speaking/clips v3
// Needs a dev server in mock mode (no VoiceLab: the bench's voice is a fake envelope). Dev tool only.
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

const [base = "http://localhost:5291", out = "docs/plan/speaking/clips", label = "v3", model = "", ...rest] = process.argv.slice(2);
// a move may name its variant: "wave=wave.hello" (the cue is replayed until that variant comes up)
const MOVES = rest.length ? rest : ["fold_arms", "wave", "point_to_you", "cup_ear", "laugh", "thumbs_up"];
const FPS = 24;
const W = 360, H = 480;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${base}/dev/speaking?bare=1${model ? `&model=${model}` : ""}`, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__speak?.tutor?.(), null, { timeout: 120000 });
mkdirSync(out, { recursive: true });
const known = await page.evaluate(() => window.__speak.tutor().anim.constructor.name && true);
void known;

for (const spec of MOVES) {
  const [move, want = ""] = spec.split("=");
  const ok = await page.evaluate(async ([m, want]) => {
    const s = window.__speak;
    s.stopLoop();
    s.setMode("idle");
    const t = s.tutor();
    t.releaseCue();
    await s.step(900);
    const p = t.root.position;
    s.camera([p.x + 60, 470, p.z + 1750], [p.x, 395, p.z], 27);
    for (let k = 0; k < 40; k++) {
      if (!t.playCue(m, { hold: false, mirror: false })) return false;
      if (!want || t.anim.cueVariant === want) return true;
    }
    return true;
  }, [move, want]);
  if (!ok) {
    console.log(`${label}: ${move} — no such cue, skipped`);
    continue;
  }
  const dir = join(tmpdir(), `clip-${label}-${move}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let variant = "";
  const total = Math.round(FPS * 3);
  for (let f = 0; f < total; f++) {
    const d = await page.evaluate(async (ms) => {
      const r = await window.__speak.step(ms);
      return r?.cue ?? "";
    }, 1000 / FPS);
    if (d && !variant) variant = d;
    await page.locator("canvas").screenshot({ path: join(dir, `f${String(f).padStart(4, "0")}.png`) });
  }
  const file = join(out, `${label}-${move}.mp4`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "f%04d.png"),
    "-vf", `drawtext=text='${label} ${variant || move}':x=8:y=8:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.5`,
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-preset", "slow", "-movflags", "+faststart", file]);
  // a contact sheet of 6 frames for the report
  const n = readdirSync(dir).length;
  console.log(`${label}: ${move} (${variant}) → ${file}, ${n} frames`);
  rmSync(dir, { recursive: true, force: true });
}
console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "console errors: none");
await browser.close();

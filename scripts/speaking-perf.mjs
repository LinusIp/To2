// Frame cost of the speaking tutor on /dev/speaking: CPU time of tutor.update() (animator + flow + bone driver)
// and of one render (skinning on the GPU, here a software GL), averaged over a mixed run of cues.
//   node scripts/speaking-perf.mjs <base url> [model id]
import { chromium } from "@playwright/test";
const [base = "http://localhost:5291", model = ""] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 480, height: 480 } });
await page.goto(`${base}/dev/speaking?bare=1${model ? `&model=${model}` : ""}`, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__speak?.tutor?.(), null, { timeout: 120000 });
const r = await page.evaluate(async () => {
  const s = window.__speak;
  s.stopLoop();
  await s.step(500);
  const t = s.tutor();
  const cues = ["wave", "laugh", "thumbs_up", "cup_ear", "point_to_you", "shrug", "fold_arms", "clap"];
  const inp = { talking: true, amp: 0.4 };
  let upd = 0, n = 0;
  for (let round = 0; round < 3; round++)
    for (const c of cues) {
      t.playCue(c);
      for (let f = 0; f < 90; f++) {
        inp.amp = 0.3 + 0.3 * Math.sin(f / 3);
        const a = performance.now();
        t.update(1 / 60, inp);
        upd += performance.now() - a;
        n++;
      }
    }
  let ren = 0;
  for (let i = 0; i < 60; i++) {
    const a = performance.now();
    s.render();
    ren += performance.now() - a;
  }
  let skin = 0, bones = 0, verts = 0;
  t.root.traverse((o) => {
    if (o.isSkinnedMesh) {
      skin++;
      bones = Math.max(bones, o.skeleton.bones.length);
      verts += o.geometry.attributes.position.count;
    }
  });
  return { updateMs: +(upd / n).toFixed(4), frames: n, renderMs: +(ren / 60).toFixed(2), skinnedMeshes: skin, skeletonBones: bones, vertices: verts };
});
console.log(JSON.stringify({ model: model || "default", ...r }));
await browser.close();

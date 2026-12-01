// /dev/stage: how far the tutor's chalk node (chalkW) is from the board's chalk tip while writing, in
// image px (world units). Needs the dev server on :5202. usage: node scripts/stage-tip-check.mjs [w] [h]
import { chromium } from "@playwright/test";
const [w = "1280", h = "800"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
await page.goto("http://localhost:5202/dev/stage");
await page.waitForSelector('main[data-phase="rest"]', { timeout: 60000 });
await page.getByRole("button", { name: "Ovoz" }).click();
await page.getByRole("button", { name: "Demo" }).click();
await page.waitForFunction(() => window.__stage.board.snapshot().active?.key === "main:sum", null, { timeout: 30000, polling: 16 });
const samples = [];
for (let i = 0; i < 40; i++) {
  const s = await page.evaluate(() => {
    const st = window.__stage;
    const a = st.board.snapshot().active;
    if (!a) return null;
    // board tip in flat coords: progressOf over the element's strokes
    const strokes = st.board.strokes(st.board.getState().els.find((e) => e.key === a.key).cmd);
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
          if (acc + seg >= left) { const t = (left - acc) / seg; tip = [s.pts[j - 1][0] + (s.pts[j][0] - s.pts[j - 1][0]) * t, s.pts[j - 1][1] + (s.pts[j][1] - s.pts[j - 1][1]) * t]; break; }
          acc += seg;
        }
        break;
      }
      left -= s.len + GAP;
    }
    if (!tip) return null;
    const wt = st.flatToWorld(tip[0], tip[1]);
    const node = st.tutor.root.getObjectByName("chalkW");
    node.updateWorldMatrix(true, false);
    const p = node.getWorldPosition(wt.clone());
    return Math.hypot(p.x - wt.x, p.y - wt.y);
  });
  if (s != null) samples.push(s);
  await page.waitForTimeout(60);
}
samples.sort((a, b) => a - b);
console.log(`chalkW → board tip (screen-plane distance, image px): n=${samples.length} median ${samples[samples.length >> 1]?.toFixed(1)} p90 ${samples[Math.floor(samples.length * 0.9)]?.toFixed(1)} max ${samples[samples.length - 1]?.toFixed(1)}`);
await browser.close();

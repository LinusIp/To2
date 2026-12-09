#!/usr/bin/env node
// Proof for docs/design/buddy-v5/README.md ("Match the mockups exactly"): shoots the mockup and the app at 390 × 844
// and writes, per pair, a side-by-side PNG (mockup | app | diff) plus a pixel diff and a box-by-box comparison.
//
//   MOCK_AI=1 pnpm dev --port 5191 --strictPort          # any free port; never 5173
//   E2E_BASE=http://localhost:5191 node scripts/ui-v5-match.cjs [outDir]
//   (CHROME_BIN=/path/to/chromium if Playwright's own browser isn't installed)
//
// Pairs: the two shared-layer specimen frames (/dev/ui-v5/match) against Dunyo / Darslar, and the REAL dock on /home and
// /fan/matematika against the mockup's dock. A pixel "differs" when any channel is off by more than TOL (default 8; anti-aliasing
// noise is below it). The diff panel paints differing pixels red over a faded copy of the app shot. No new dependency:
// decoding, diffing and compositing run in a browser canvas.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const BASE = process.env.E2E_BASE || "http://localhost:5191";
const OUT = path.resolve(process.argv[2] || "docs/plan/ui-v5/match");
const MOCK = (n) => "file://" + path.resolve("docs/design/buddy-v5", n);
const TOL = +(process.env.TOL || 8); // max channel difference that still counts as equal (rendering noise is ~0 here)
const W = 390;
const H = 844;
const DSF = 2;

// [mockup selector, app selector, label]
const DUNYO_BOXES = [
  [".hi", "[data-match=hi]", "header row"],
  [".hi .ava", "[data-match=hi] .v5-ava", "LetterAvatar"],
  [".hi .pill", "[data-match=xp]", "InfoPill (XP)"],
  [".hero", "[data-testid=hero]", "hero BentoCard (teal)"],
  [".hero .btn", "[data-match=hero-btn]", "PrimaryButton size=md"],
  [".hero .btn .end", "[data-match=hero-btn] .v5-btn-end", "  end circle"],
  [".fan .sec", ".v5-sec", "SectionHeader"],
  ...[1, 2, 3, 4].map((i) => [`.grid2 > :nth-child(${i})`, `[data-match=grid] > :nth-child(${i})`, `subject BentoCard ${i}`]),
  [".grid2 > :nth-child(1) .chip-ic", "[data-match=grid] > :nth-child(1) .v5-chip", "  IconChip"],
  [".grid2 > :nth-child(1) .go", "[data-match=grid] > :nth-child(1) .v5-go", "  ArrowCircle"],
  [".grid2 > :nth-child(1) .nm", "[data-match=grid] > :nth-child(1) .v5-bento-title", "  title"],
  [".grid2 > :nth-child(1) .sub", "[data-match=grid] > :nth-child(1) .v5-bento-meta > span", "  meta"],
  [".grid2 > :nth-child(1) .isl-pic", "[data-match=grid] > :nth-child(1) .v5-bento-art img", "  island art"],
  [".grid2 > :nth-child(4) .go", "[data-match=grid] > :nth-child(4) .v5-go", "  lock circle (locked)"],
  [".dock", "[data-match=dock]", "dock"],
  [".dock a.on", "[data-match=dock] a[aria-current]", "  active tab"],
];
const DARSLAR_BOXES = [
  // (.title is inset 20 / 16; ScreenTitle spans the width with 20 / 16 padding: same content box, so compare its parts)
  [".title h1", ".v5-title h1", "ScreenTitle h1"],
  [".title .pill", ".v5-title .v5-pill", "ScreenTitle action pill"],
  [".prog", "[data-testid=prog]", "progress BentoCard (sand)"],
  [".track", ".v5-track", "ProgressTrack"],
  [".track b", ".v5-track-knob", "  knob"],
  [".track em", ".v5-track-count", "  count"],
  ...[1, 2, 3].map((i) => [`.filters > :nth-child(${i})`, `[data-match=filters] > :nth-child(${i})`, `FilterPill ${i}`]),
  ...[1, 2, 3, 4, 5, 6].map((i) => [`.grid2 > :nth-child(${i})`, `[data-match=topics] > :nth-child(${i})`, `topic BentoCard ${i}`]),
  [".grid2 > :nth-child(1) .stars", "[data-match=topics] > :nth-child(1) .v5-stars", "  Stars"],
  [".grid2 > :nth-child(1) .meta > span:last-child", "[data-match=topics] > :nth-child(1) .v5-bento-note", "  meta"],
  [".dock", "[data-match=dock]", "dock"],
];

const PAIRS = [
  { name: "dunyo", mock: MOCK("Buddy-03-Dunyo.html"), app: "/dev/ui-v5/match?f=dunyo", boxes: DUNYO_BOXES },
  { name: "darslar", mock: MOCK("Buddy-04-Darslar.html"), app: "/dev/ui-v5/match?f=darslar", boxes: DARSLAR_BOXES },
  // the real dock (TabShell) on real routes: only the dock is compared (the screens above it belong to the screen sessions)
  { name: "dock-home", mock: MOCK("Buddy-03-Dunyo.html"), app: "/home", crop: [".dock", "nav.dock"], radius: 33 },
  { name: "dock-darslar", mock: MOCK("Buddy-04-Darslar.html"), app: "/fan/matematika", crop: [".dock", "nav.dock"], radius: 33 },
];

async function settle(p) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    // eager images only (a lazy one below the fold never loads), and never wait more than 5 s
    const imgs = [...document.images].filter((i) => !i.complete && i.loading !== "lazy");
    await Promise.race([Promise.all(imgs.map((i) => new Promise((r) => ((i.onload = r), (i.onerror = r))))), new Promise((r) => setTimeout(r, 5000))]);
  });
  await p.waitForTimeout(900); // the track's 500 ms fill transition, the dock's measure pass
}

const boxesOf = (p, sels) =>
  p.evaluate(
    (sels) =>
      sels.map((s) => {
        const e = document.querySelector(s);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10);
      }),
    sels,
  );

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, reducedMotion: "reduce" });
  await ctx.request.post(BASE + "/api/user", { data: { nickname: "Mehmon", grade: 9, characterId: "blokbek" } });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const canvas = await ctx.newPage();
  await canvas.setContent("<html><body></body></html>");
  const report = [];

  for (const pair of PAIRS) {
    await page.goto(pair.mock);
    await settle(page);
    let clip;
    let mockBoxes = [];
    if (pair.crop) {
      const [b] = await boxesOf(page, [pair.crop[0]]);
      clip = { x: b[0], y: b[1], width: b[2], height: b[3] };
    }
    if (pair.boxes) mockBoxes = await boxesOf(page, pair.boxes.map((b) => b[0]));
    const mockPng = await page.screenshot({ clip });

    await page.goto(BASE + pair.app, { waitUntil: "networkidle" }).catch(() => {});
    await settle(page);
    let appClip;
    let appBoxes = [];
    if (pair.crop) {
      const [b] = await boxesOf(page, [pair.crop[1]]);
      appClip = { x: b[0], y: b[1], width: b[2], height: b[3] };
    }
    if (pair.boxes) appBoxes = await boxesOf(page, pair.boxes.map((b) => b[1]));
    const appPng = await page.screenshot({ clip: appClip });

    const res = await canvas.evaluate(
      async ({ a, b, tol, radius, dsf, boxes }) => {
        const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
        const px = (img) => { const c = new OffscreenCanvas(w, h); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h); };
        const A = px(ia), B = px(ib);
        // mask: inside the rounded rect (dock crops), else everything
        // (1 css px in from the edge: the anti-aliased rim blends with whatever page is behind the dock)
        const r = radius ? radius * dsf : 0, e = dsf;
        const inside = (x, y) => {
          if (!r) return true;
          if (x < e || y < e || x >= w - e || y >= h - e) return false;
          const cx = x < r ? r : x > w - r ? w - r : x, cy = y < r ? r : y > h - r ? h - r : y;
          return (x - cx) ** 2 + (y - cy) ** 2 <= (r - e) * (r - e);
        };
        const D = new ImageData(w, h);
        let diff = 0, total = 0;
        const regionDiff = boxes.map(() => [0, 0]);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const k = (y * w + x) * 4;
            const g = 235 + (B.data[k] + B.data[k + 1] + B.data[k + 2]) / 3 / 255 * 20;
            D.data[k] = D.data[k + 1] = D.data[k + 2] = g; D.data[k + 3] = 255;
            if (!inside(x, y)) { D.data[k] = D.data[k + 1] = D.data[k + 2] = 255; continue; }
            total++;
            const m = Math.max(Math.abs(A.data[k] - B.data[k]), Math.abs(A.data[k + 1] - B.data[k + 1]), Math.abs(A.data[k + 2] - B.data[k + 2]));
            const off = m > tol;
            if (off) { diff++; D.data[k] = 230; D.data[k + 1] = 30; D.data[k + 2] = 40; }
            boxes.forEach((bx, i) => {
              if (bx && x >= bx[0] * dsf && x < (bx[0] + bx[2]) * dsf && y >= bx[1] * dsf && y < (bx[1] + bx[3]) * dsf) { regionDiff[i][1]++; if (off) regionDiff[i][0]++; }
            });
          }
        // composite: mockup | app | diff, with a 24 px gutter and labels
        const gap = 24 * dsf, head = 28 * dsf;
        const out = new OffscreenCanvas(w * 3 + gap * 2, h + head);
        const o = out.getContext("2d");
        o.fillStyle = "#fbf8f2"; o.fillRect(0, 0, out.width, out.height);
        o.fillStyle = "#161a19"; o.font = `700 ${14 * dsf}px system-ui, sans-serif`;
        ["mockup", "app", `diff (${(diff / total * 100).toFixed(2)} % of pixels off by > ${tol})`].forEach((t, i) => o.fillText(t, i * (w + gap), 19 * dsf));
        o.putImageData(A, 0, head); o.putImageData(B, w + gap, head); o.putImageData(D, (w + gap) * 2, head);
        const blob = await out.convertToBlob({ type: "image/png" });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        return { png: btoa(s), diff, total, regionDiff };
      },
      { a: "data:image/png;base64," + mockPng.toString("base64"), b: "data:image/png;base64," + appPng.toString("base64"), tol: TOL, radius: pair.radius || 0, dsf: DSF, boxes: mockBoxes },
    );
    const file = path.join(OUT, `${pair.name}.png`);
    fs.writeFileSync(file, Buffer.from(res.png, "base64"));
    const entry = { pair: pair.name, mockup: path.relative(process.cwd(), pair.mock.slice(7)), app: pair.app, png: path.relative(process.cwd(), file), diffPct: +((res.diff / res.total) * 100).toFixed(3) };
    if (pair.boxes)
      entry.boxes = pair.boxes.map(([, , label], i) => {
        const m = mockBoxes[i], a = appBoxes[i];
        const delta = m && a ? m.map((v, j) => Math.round((a[j] - v) * 10) / 10) : null;
        const [d, t] = res.regionDiff[i];
        return { label, mockup: m, app: a, delta, diffPct: t ? +((d / t) * 100).toFixed(2) : null };
      });
    report.push(entry);
    console.log(`${pair.name.padEnd(13)} ${entry.diffPct.toFixed(3).padStart(7)} %  → ${entry.png}`);
    for (const b of entry.boxes || []) {
      const off = b.delta && b.delta.some((v) => Math.abs(v) >= 0.5);
      console.log(`   ${off ? "≠" : "="} ${b.label.padEnd(26)} Δ[x y w h] ${b.delta ? b.delta.join(" ") : "missing"}  px-off ${b.diffPct ?? "-"} %`);
    }
  }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

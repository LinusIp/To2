// Contact sheet: node sheet.mjs out.png colWidth img1 img2 ... (labels = file names)
import { chromium } from "@playwright/test"; import fs from "node:fs"; import path from "node:path";
const [out, w, ...imgs] = process.argv.slice(2); const W = Number(w);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: (W + 10) * Math.min(imgs.length, Number(process.env.COLS ?? 4)) + 10, height: 400 } });
const url = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
await p.setContent(`<body style="margin:0;padding:5px;background:#888;font:700 11px system-ui;display:flex;flex-wrap:wrap;gap:10px">${imgs.map((f) => `<figure style="margin:0;width:${W}px"><figcaption style="color:#fff">${path.basename(path.dirname(f))}/${path.basename(f)}</figcaption><img src="${url(f)}" style="width:${W}px;display:block"></figure>`).join("")}</body>`);
await p.waitForTimeout(200); await p.screenshot({ path: out, fullPage: true }); await b.close();

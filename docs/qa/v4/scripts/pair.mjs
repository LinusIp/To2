// node pair.mjs out.png "label" mock.png built.png  — one mockup | built pair at 390x844
import { chromium } from "@playwright/test"; import fs from "node:fs";
const [out, label, mock, built] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 820, height: 880 } });
const url = (f) => (fs.existsSync(f) ? "data:image/png;base64," + fs.readFileSync(f).toString("base64") : "");
await p.setContent(`<body style="margin:0;background:#eef0f3;font:700 13px system-ui;display:flex;gap:20px;padding:8px 12px">
<figure style="margin:0"><figcaption>Mockup · ${label}</figcaption><img src="${url(mock)}" style="width:390px;height:844px;object-fit:cover;object-position:top;display:block;background:#fff"></figure>
<figure style="margin:0"><figcaption>Built · ${built.split("/").slice(-2).join("/")}</figcaption><img src="${url(built)}" style="width:390px;height:844px;object-fit:cover;object-position:top;display:block;background:#fff"></figure></body>`);
await p.waitForTimeout(150); await p.screenshot({ path: out }); await b.close();

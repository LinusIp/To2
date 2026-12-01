// node crop.mjs in.png out.png x y w h scale — crop + upscale a screenshot region (to judge chalk legibility)
import { chromium } from "@playwright/test"; import fs from "node:fs";
const [inp, out, x, y, w, h, s = 3] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: w * s, height: h * s } });
await p.setContent(`<body style="margin:0;overflow:hidden"><div style="width:${w * s}px;height:${h * s}px;background:url(data:image/png;base64,${fs.readFileSync(inp).toString("base64")}) -${x * s}px -${y * s}px / ${390 * s}px auto no-repeat;image-rendering:auto"></div></body>`);
await p.screenshot({ path: out }); await b.close();

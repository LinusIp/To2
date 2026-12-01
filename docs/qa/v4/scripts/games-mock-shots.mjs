// Renders docs/design/buddy-design-v4/mockup/games-v4/*.html (bundled, self-contained) to 390x844 PNGs.
import { chromium } from "@playwright/test";
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const DIR = path.resolve("docs/design/buddy-design-v4/mockup/games-v4");
const OUT = process.argv[2] ?? "docs/qa/v4/mock-games"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith(".html"))) {
  await p.goto(pathToFileURL(path.join(DIR, f)).href, { waitUntil: "load" }); await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(OUT, f.replace(".html", ".png")) }); console.log(f);
}
await b.close();

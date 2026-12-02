// One-off 390×844 screenshots of a few routes (before/after pairs): node scripts/v4-shot.mjs <suffix> [outDir] — 0 credits.
import { chromium } from "@playwright/test";
import fs from "node:fs";
const suffix = process.argv[2] ?? "shot";
const OUT = process.argv[3] ?? "docs/screenshots/v4/ui/fixes";
fs.mkdirSync(OUT, { recursive: true });
const ROUTES = [
  { id: "splash", route: "/?splash=hold", guest: false, wait: 1500 },
  { id: "tutors", route: "/tutors", wait: 4500 },
  { id: "path", route: "/tower/kasrlar?course=matematika", wait: 2500 },
];
const b = await chromium.launch();
for (const r of ROUTES) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, baseURL: "http://localhost:5211" });
  const p = await ctx.newPage();
  await p.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
  if (r.guest !== false) await p.request.post("/api/user", { data: { nickname: "Aziz", grade: 7, characterId: "ziyo" } });
  await p.goto(r.route, { waitUntil: "load" });
  await p.waitForTimeout(r.wait);
  await p.screenshot({ path: `${OUT}/${r.id}-${suffix}.png` });
  console.log(r.id);
  await ctx.close();
}
await b.close();

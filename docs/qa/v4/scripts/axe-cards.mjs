// To2-qa v4: details of the colour-contrast violation on /games/memory (Juftini top).
import AxeBuilder from "@axe-core/playwright"; import { chromium } from "@playwright/test";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, baseURL: process.argv[2] ?? "http://localhost:5218" });
const page = await ctx.newPage(); await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.goto("/games/memory"); await page.waitForTimeout(2500);
const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
for (const v of r.violations) for (const n of v.nodes) console.log(n.target.join(" "), "|", n.html.slice(0, 120), "|", n.any[0]?.message);
await b.close();

// To2-qa v4: loads routes fresh and records React hydration errors / page errors (dev server shows them as an overlay).
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218";
const slow = process.argv.includes("--slow-glb");
const routes = ["/lesson/nat-mul?ui=v4", "/lesson/frac-add-unlike?ui=v4", "/home", "/games/speed", "/practice/frac-add-like", "/profile", "/parent", "/review", "/onboarding?s=grade", "/"];
const b = await chromium.launch();
for (const r of routes) for (let i = 0; i < (r.includes("lesson") ? 3 : 1); i++) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
  if (slow) await page.route("**/*.glb*", async (x) => { await new Promise((y) => setTimeout(y, 2500)); await x.continue(); });
  const errs = [];
  page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
  page.on("pageerror", (e) => errs.push("pageerror: " + e.message.slice(0, 160)));
  await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
  await page.goto(r);
  await page.waitForTimeout(4000);
  const hyd = errs.filter((e) => /hydrat/i.test(e));
  console.log(`${r} #${i + 1}${slow ? " (slow glb)" : ""}: ${hyd.length} hydration errors, ${errs.length} console errors${errs.length ? " — " + [...new Set(errs)].slice(0, 3).join(" | ") : ""}`);
  await ctx.close();
}
await b.close();

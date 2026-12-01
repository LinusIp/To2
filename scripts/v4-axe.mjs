// Design v4 screens: axe (WCAG 2.1 AA, serious + critical) and "no sideways scroll" at 360 and 390 px, for every route
// in scripts/v4-compare.mjs. 0 credits (guest learner, /api/tts stubbed).
//   node scripts/v4-axe.mjs [baseUrl=http://localhost:5211] [--only=Main,Path]
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const BASE = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "http://localhost:5211";
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1]?.split(",");
// same table as v4-compare.mjs (kept in sync by hand: id → route)
const ROUTES = {
  Splash: "/?splash=hold", Welcome: "/", OnbTutor: "/onboarding?s=tutor", OnbGrade: "/onboarding?s=grade", OnbPlacement: "/onboarding?s=placement",
  OnbPlacementQ: "/onboarding?s=test", OnbGoal: "/onboarding?s=goal", OnbReminder: "/onboarding?s=reminder", OnbProfile: "/onboarding?s=profile",
  OnbReady: "/onboarding?s=ready", Main: "/home", Subject: "/fan/matematika", Locked: "/fan/matematika?locked=1", Path: "/tower/kasrlar?course=matematika",
  Loading: "/dev/screens?s=Loading", Report: "/dev/screens?s=Report", Flow: "/practice/frac-add-like", Q: "/practice/frac-add-like?demo=q",
  QSel: "/practice/frac-add-like?demo=sel", QRight: "/practice/frac-add-like?demo=right", QWrong: "/practice/frac-add-like?demo=wrong",
  Exit: "/practice/frac-add-like?demo=exit", Done: "/practice/frac-add-like?demo=done", GoalDone: "/practice/frac-add-like?demo=goal",
  Streak: "/practice/frac-add-like?demo=streak", Review: "/review", Tutors: "/tutors", AskTutor: "/tutors/ask", Profile: "/profile",
  Achievements: "/rewards", Settings: "/settings", ParentPin: "/parent", ParentDash: "/parent?demo=1", Offline: "/dev/screens?s=Offline",
  AIError: "/dev/screens?s=AIError", AllDone: "/all-done", Update: "/dev/screens?s=Update",
};
const FRESH = new Set(["Splash", "Welcome", "OnbTutor"]);

const browser = await chromium.launch();
let bad = 0;
for (const [id, route] of Object.entries(ROUTES)) {
  if (only && !only.includes(id)) continue;
  for (const width of [360, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, baseURL: BASE, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
    if (!FRESH.has(id)) await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 7, characterId: "ziyo" } });
    if (id === "Review") await page.request.post("/api/answer", { data: { skillId: "frac-add-like", expect: { kind: "fraction", answer: "5/7" }, given: "5/14", question: "2/7 + 3/7 = ?", source: "practice", firstTry: true, hintUsed: false, msTaken: 3000 } });
    await page.goto(route, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const side = await page.evaluate(async () => {
      window.scrollBy(200, 0);
      await new Promise((r) => setTimeout(r, 50));
      return { x: window.scrollX, over: document.body.scrollWidth - document.documentElement.clientWidth };
    });
    const msgs = [];
    if (side.x > 0 || side.over > 0) msgs.push(`sideways scroll ${side.x}/${side.over}px`);
    if (width === 390) {
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of res.violations.filter((v) => v.impact === "serious" || v.impact === "critical")) msgs.push(`${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    }
    if (msgs.length) {
      bad++;
      console.log(`✗ ${id} @${width}: ${msgs.join(" ;; ")}`);
    } else console.log(`✓ ${id} @${width}`);
    await ctx.close();
  }
}
await browser.close();
process.exit(bad ? 1 : 0);

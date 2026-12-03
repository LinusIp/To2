// To2-qa v4: axe (WCAG 2.0/2.1 A + AA) on every reachable v4 screen, incl. the lesson states and the race.
// Prints serious/critical violations per screen and the minor ones as ids.
//   node docs/qa/v4/scripts/axe-all.mjs http://localhost:5218
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:5218";
const R = [
  ["Welcome", "/", false], ["OnbTutor", "/onboarding?s=tutor", false], ["OnbGrade", "/onboarding?s=grade"], ["OnbPlacement", "/onboarding?s=placement"],
  ["OnbPlacementQ", "/onboarding?s=test"], ["OnbGoal", "/onboarding?s=goal"], ["OnbReminder", "/onboarding?s=reminder"], ["OnbProfile", "/onboarding?s=profile"],
  ["OnbReady", "/onboarding?s=ready"], ["Main", "/home"], ["Subject", "/fan/matematika"], ["Locked", "/fan/matematika?locked=1"], ["Path", "/tower/kasrlar?course=matematika"],
  ["Loading", "/dev/screens?s=Loading"], ["Report", "/dev/screens?s=Report"], ["Flow", "/practice/frac-add-like"], ["Q", "/practice/frac-add-like?demo=q"],
  ["QSel", "/practice/frac-add-like?demo=sel"], ["QRight", "/practice/frac-add-like?demo=right"], ["QWrong", "/practice/frac-add-like?demo=wrong"],
  ["Exit", "/practice/frac-add-like?demo=exit"], ["Done", "/practice/frac-add-like?demo=done"], ["GoalDone", "/practice/frac-add-like?demo=goal"],
  ["Streak", "/practice/frac-add-like?demo=streak"], ["Review", "/review"], ["Tutors", "/tutors"], ["AskTutor", "/tutors/ask"], ["Profile", "/profile"],
  ["Achievements", "/rewards"], ["Settings", "/settings"], ["ParentPin", "/parent"], ["ParentDash", "/parent?demo=1"], ["Offline", "/dev/screens?s=Offline"],
  ["AIError", "/dev/screens?s=AIError"], ["AllDone", "/all-done"], ["Update", "/dev/screens?s=Update"], ["Games", "/games"], ["Tower", "/games/tower"],
  ["Bus", "/games/bus"], ["Cards", "/games/memory"], ["RaceStart", "/games/speed"],
];
const b = await chromium.launch();
const lines = [];
const out = (l) => (lines.push(l), console.log(l));
let serious = 0;
const check = async (page, name) => {
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  serious += bad.length;
  const minor = res.violations.filter((v) => !bad.includes(v)).map((v) => `${v.id}(${v.impact})`);
  out(`${name}: ${bad.length ? "SERIOUS " + JSON.stringify(bad.map((v) => ({ id: v.id, n: v.nodes.length, t: v.nodes.slice(0, 2).map((n) => n.target.join(" ")) }))) : "0 serious/critical"}${minor.length ? " · minor " + minor.join(",") : ""}`);
};
for (const [name, route, guest = true] of R) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
  if (guest) await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
  await page.goto(route);
  await page.waitForTimeout(2200);
  await check(page, name);
  await ctx.close();
}
// lesson states
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
  await page.goto("/lesson/nat-mul?ui=v4&speed=3");
  const s = page.getByTestId("start");
  await s.waitFor({ timeout: 30000 }).catch(() => {});
  if (await s.isVisible()) await s.click();
  await page.waitForSelector('[data-ready="1"]', { timeout: 60000 });
  await page.waitForTimeout(1500);
  await check(page, "LessonIntro");
  await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
  await check(page, "LessonAsk");
  await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "15", exact: true }).click();
  await page.waitForTimeout(600);
  await check(page, "LessonHint");
  await page.getByTestId("hint-sheet").getByRole("button", { name: /Qayta urinish/ }).click();
  await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "20", exact: true }).click();
  await page.waitForTimeout(600);
  await check(page, "LessonRight");
  await page.getByRole("button", { name: "Darsni yopish" }).click();
  await page.waitForTimeout(600);
  await check(page, "LessonExit");
  await ctx.close();
}
out(`TOTAL serious/critical: ${serious}`);
fs.writeFileSync("docs/qa/v4/recheck/logs/axe-all.log", lines.join("\n") + "\n");
await b.close();

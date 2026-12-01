// Design v4: 390×844 screenshots of the built screens next to the mockup (docs/screenshots/v4/ui/mock/<Screen>.png,
// made by scripts/v4-mock-shots.mjs).
//   node scripts/v4-compare.mjs [baseUrl=http://localhost:5211] [outDir=docs/screenshots/v4/ui] [--only=Main,Path] [--no-pair]
// A guest learner is created per screen (POST /api/user) and /api/tts is stubbed: 0 VoiceLab credits.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const BASE = args[0] ?? "http://localhost:5211";
const OUT = args[1] ?? "docs/screenshots/v4/ui";
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1]?.split(",");
const noPair = process.argv.includes("--no-pair");
fs.mkdirSync(OUT, { recursive: true });

const click = (name) => async (page) => {
  await page.getByRole("button", { name }).first().click();
  await page.waitForTimeout(700);
};
const local = (kv) => async (page) => {
  await page.evaluate((kv) => Object.entries(kv).forEach(([k, v]) => localStorage.setItem(`to2-pref:${k}`, v)), kv);
};

const miss = async (page) => {
  for (const [skillId, q, answer, given] of [["frac-add-like", "2/7 + 3/7 = ?", "5/7", "5/14"], ["nat-mul", "3 × 5 = ?", "15", "8"], ["pct-of-number", "80 ning 25% i = ?", "20", "25"]])
    await page.request.post("/api/answer", { data: { skillId, expect: { kind: answer.includes("/") ? "fraction" : "number", answer }, given, question: q, source: "practice", firstTry: true, hintUsed: false, msTaken: 3000 } });
};

// canvas screen → how to reach it in the app. `guest:false` = a fresh visitor. `before` runs before the route loads
// (localStorage), `after` once it is on screen.
export const SCREENS = [
  { id: "Splash", route: "/?splash=hold", guest: false },
  { id: "Welcome", route: "/", guest: false },
  { id: "OnbTutor", route: "/onboarding?s=tutor", guest: false },
  { id: "OnbGrade", route: "/onboarding?s=grade" },
  { id: "OnbPlacement", route: "/onboarding?s=placement" },
  { id: "OnbPlacementQ", route: "/onboarding?s=test", wait: 2500 },
  { id: "OnbGoal", route: "/onboarding?s=goal" },
  { id: "OnbReminder", route: "/onboarding?s=reminder" },
  { id: "OnbProfile", route: "/onboarding?s=profile" },
  { id: "OnbReady", route: "/onboarding?s=ready", wait: 2500 },
  { id: "Main", route: "/home" },
  { id: "Subject", route: "/fan/matematika" },
  { id: "Locked", route: "/fan/matematika?locked=1" },
  { id: "Path", route: "/tower/kasrlar?course=matematika" },
  { id: "Loading", route: "/dev/screens?s=Loading" },
  { id: "Report", route: "/dev/screens?s=Report" },
  { id: "Flow", route: "/practice/frac-add-like" },
  { id: "Q", route: "/practice/frac-add-like?demo=q" },
  { id: "QSel", route: "/practice/frac-add-like?demo=sel" },
  { id: "QRight", route: "/practice/frac-add-like?demo=right" },
  { id: "QWrong", route: "/practice/frac-add-like?demo=wrong" },
  { id: "Exit", route: "/practice/frac-add-like?demo=exit" },
  { id: "Done", route: "/practice/frac-add-like?demo=done" },
  { id: "GoalDone", route: "/practice/frac-add-like?demo=goal" },
  { id: "Streak", route: "/practice/frac-add-like?demo=streak" },
  { id: "Review", route: "/review", before: miss },
  { id: "Tutors", route: "/tutors" },
  { id: "AskTutor", route: "/tutors/ask?q=6%2F8%20ni%20qanday%20qisqartiraman%3F", wait: 4000 },
  { id: "Profile", route: "/profile" },
  { id: "Achievements", route: "/rewards" },
  { id: "Settings", route: "/settings" },
  { id: "ParentPin", route: "/parent" },
  { id: "ParentDash", route: "/parent?demo=1" },
  { id: "Offline", route: "/dev/screens?s=Offline" },
  { id: "AIError", route: "/dev/screens?s=AIError" },
  { id: "AllDone", route: "/dev/screens?s=AllDone" },
  { id: "Update", route: "/dev/screens?s=Update" },
].filter((s) => !only || only.includes(s.id));

const browser = await chromium.launch();
for (const s of SCREENS) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, baseURL: BASE, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (s.guest !== false) {
    const r = await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 7, characterId: "ziyo" } });
    if (!r.ok()) console.warn("guest failed", r.status());
  }
  if (s.before) {
    await page.goto("/maxfiylik", { waitUntil: "load" });
    await s.before(page);
  }
  await page.goto(s.route, { waitUntil: "load" });
  await page.waitForTimeout(s.wait ?? 1800);
  if (s.after) await s.after(page);
  const built = path.join(OUT, `${s.id}-built.png`);
  await page.screenshot({ path: built });
  // no sideways scroll at 390 px
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (sideways > 0) console.warn(`${s.id}: scrolls sideways by ${sideways}px`);
  await ctx.close();
  if (noPair) {
    console.log(s.id);
    continue;
  }
  const mock = path.resolve("docs/screenshots/v4/ui/mock", `${s.id}.png`);
  const pair = await browser.newPage({ viewport: { width: 840, height: 900 }, deviceScaleFactor: 1 });
  const url = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  await pair.setContent(`<body style="margin:0;background:#eef0f3;font:700 14px system-ui;display:flex;gap:20px;padding:12px 20px">
    <figure style="margin:0"><figcaption>Mockup · ${s.id}</figcaption><img src="${fs.existsSync(mock) ? url(mock) : ""}" style="width:390px;height:844px;display:block;background:#fff"></figure>
    <figure style="margin:0"><figcaption>Built · ${s.route}</figcaption><img src="${url(built)}" style="width:390px;height:844px;display:block;background:#fff"></figure></body>`);
  await pair.waitForTimeout(300);
  await pair.screenshot({ path: path.join(OUT, `${s.id}-compare.png`) });
  await pair.close();
  fs.rmSync(built);
  console.log(`${s.id} → ${s.id}-compare.png`);
}
await browser.close();

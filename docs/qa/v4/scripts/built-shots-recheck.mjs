// To2-qa v4: 390x844 screenshots of the BUILT screens for every canvas.json board (+ games-v4 mockups), then
// mockup | built pairs. Independent of scripts/v4-compare.mjs, but uses the same entry routes where the app has no
// other way in (demo states are flagged "forced" in the output). Guest learner per screen, /api/tts stubbed: 0 credits.
//   node docs/qa/v4/scripts/built-shots.mjs http://localhost:5218 [--only=Main,Path]
import { chromium } from "@playwright/test";
import fs from "node:fs"; import path from "node:path";
const BASE = process.argv[2] ?? "http://localhost:5218";
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1]?.split(",");
const OUT = "docs/qa/v4/recheck/built", PAIRS = "docs/qa/v4/recheck/pairs";
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PAIRS, { recursive: true });
const miss = async (page) => {
  for (const [skillId, q, answer, given] of [["frac-add-like", "2/7 + 3/7 = ?", "5/7", "5/14"], ["nat-mul", "3 × 5 = ?", "15", "8"]])
    await page.request.post("/api/answer", { data: { skillId, expect: { kind: answer.includes("/") ? "fraction" : "number", answer }, given, question: q, source: "practice", firstTry: true, hintUsed: false, msTaken: 3000, attemptId: `qa-${skillId}-${Date.now()}` } });
};
const S = [
  ["Splash", "/?splash=hold", { guest: false, forced: 1 }], ["Welcome", "/", { guest: false }], ["OnbTutor", "/onboarding?s=tutor", { guest: false }],
  ["OnbGrade", "/onboarding?s=grade"], ["OnbPlacement", "/onboarding?s=placement"], ["OnbPlacementQ", "/onboarding?s=test", { wait: 2500 }],
  ["OnbGoal", "/onboarding?s=goal"], ["OnbReminder", "/onboarding?s=reminder"], ["OnbProfile", "/onboarding?s=profile"], ["OnbReady", "/onboarding?s=ready", { wait: 2500 }],
  ["Main", "/home"], ["Subject", "/fan/matematika"], ["Locked", "/fan/matematika?locked=1", { forced: 1 }], ["Path", "/tower/natural-sonlar?course=matematika"],
  ["Loading", "/dev/screens?s=Loading", { forced: 1 }], ["Report", "/dev/screens?s=Report", { forced: 1 }],
  ["Flow", "/practice/frac-add-like"], ["Q", "/practice/frac-add-like?demo=q", { forced: 1 }], ["QSel", "/practice/frac-add-like?demo=sel", { forced: 1 }],
  ["QRight", "/practice/frac-add-like?demo=right", { forced: 1 }], ["QWrong", "/practice/frac-add-like?demo=wrong", { forced: 1 }], ["Exit", "/practice/frac-add-like?demo=exit", { forced: 1 }],
  ["Done", "/practice/frac-add-like?demo=done", { forced: 1 }], ["GoalDone", "/practice/frac-add-like?demo=goal", { forced: 1 }], ["Streak", "/practice/frac-add-like?demo=streak", { forced: 1 }],
  ["Review", "/review", { before: miss }], ["Tutors", "/tutors"], ["AskTutor", "/tutors/ask?q=6%2F8%20ni%20qanday%20qisqartiraman%3F", { wait: 4000 }],
  ["Profile", "/profile"], ["Achievements", "/rewards"], ["Settings", "/settings"], ["ParentPin", "/parent"], ["ParentDash", "/parent?demo=1", { forced: 1 }],
  ["Offline", "/dev/screens?s=Offline", { forced: 1 }], ["AIError", "/dev/screens?s=AIError", { forced: 1 }], ["AllDone", "/all-done"], ["Update", "/dev/screens?s=Update", { forced: 1 }],
  ["Games", "/games"], ["Tower", "/games/tower", { wait: 4000 }], ["Bus", "/games/bus", { wait: 2500 }], ["Cards", "/games/memory", { wait: 2500 }], ["Race", "/games/speed", { wait: 2500 }],
].filter(([id]) => !only || only.includes(id));
const b = await chromium.launch();
const pair = async (id, mock, built, note) => {
  const p = await b.newPage({ viewport: { width: 820, height: 880 } });
  const url = (f) => (fs.existsSync(f) ? "data:image/png;base64," + fs.readFileSync(f).toString("base64") : "");
  await p.setContent(`<body style="margin:0;background:#eef0f3;font:700 13px system-ui;display:flex;gap:20px;padding:8px 12px">
  <figure style="margin:0"><figcaption>Mockup · ${id}</figcaption><img src="${url(mock)}" style="width:390px;height:844px;display:block;background:#fff"></figure>
  <figure style="margin:0"><figcaption>Built · ${note}</figcaption><img src="${url(built)}" style="width:390px;height:844px;display:block;background:#fff"></figure></body>`);
  await p.waitForTimeout(150); await p.screenshot({ path: path.join(PAIRS, `${id}.png`) }); await p.close();
};
for (const [id, route, o = {}] of S) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, baseURL: BASE, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (o.guest !== false) await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 5, characterId: "ziyo" } });
  if (o.before) { await page.goto("/maxfiylik"); await o.before(page); }
  await page.goto(route, { waitUntil: "load" }); await page.waitForTimeout(o.wait ?? 1800);
  const built = path.join(OUT, `${id}.png`); await page.screenshot({ path: built });
  const side = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await ctx.close();
  await pair(id, `docs/qa/v4/mock/${id}.png`, built, route + (o.forced ? " (forced demo state)" : ""));
  console.log(`${id}\t${route}\tsideways=${side}`);
}
await b.close();

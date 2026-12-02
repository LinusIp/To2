import { createRequire } from "node:module";
const require = createRequire("/home/user/To2/package.json");
const { chromium } = require("playwright");
const out = process.argv[2];
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const R = {};
for (const base of ["http://localhost:5218", "http://localhost:5219"]) {
  // lesson tutor row at 360 / 150 %
  const c = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  await p.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await p.request.post(base + "/api/user", { data: { nickname: "QA", grade: 6, characterId: "ziyo" } });
  await p.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ textScale: 1.5, asked: true })));
  await p.goto(base + "/lesson/nat-place-value");
  await p.waitForTimeout(5000);
  const tag = base.endsWith("5218") ? "cand" : "prod";
  await p.screenshot({ path: `${out}/lesson150-${tag}.png` });
  R[tag + "_lessonRow"] = await p.evaluate(() => ["report", "replay"].map((id) => { const e = document.querySelector(`[data-testid="${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { id, left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth }; }));
  await p.goto(base + "/");
  await p.waitForTimeout(1500);
  R[tag + "_splash"] = await p.evaluate(() => { const de = document.documentElement; window.scrollTo(50, 0); return { scrollW: de.scrollWidth, clientW: de.clientWidth, scrollX: window.scrollX, ox: getComputedStyle(de).overflowX + "/" + getComputedStyle(document.body).overflowX }; });
  await c.close();
}
// tutors: choose Lola → bubble + requests + wave (screenshots)
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const p = await c.newPage();
const net = [];
p.on("request", (q) => { const u = q.url(); if (/\/api\/tts|\/audio\/greetings\/.*wav/.test(u)) net.push(u.replace(/^https?:\/\/[^/]+/, "").slice(0, 140)); });
await p.request.post("http://localhost:5218/api/user", { data: { nickname: "QA", grade: 6, characterId: "ziyo" } });
await p.goto("http://localhost:5218/tutors");
await p.waitForTimeout(4000);
const n0 = net.length;
await p.getByText("Lola", { exact: true }).first().click();
const bub = [];
for (let i = 0; i < 16; i++) {
  await p.waitForTimeout(200);
  if (i === 2 || i === 5 || i === 9) await p.screenshot({ path: `${out}/tutor-lola-${i}.png` });
  bub.push(await p.evaluate(() => (document.body.innerText.match(/Men [A-Z][^\n]*/) || [""])[0]));
}
R.tutorChoose = { bubbles: [...new Set(bub)], netOpen: net.slice(0, n0), netChoose: net.slice(n0), btn: await p.getByRole("button", { name: /so.rash/i }).first().innerText().catch(() => null) };
// blokbek (static file exists?)
await p.getByText("Blokbek", { exact: true }).first().click();
await p.waitForTimeout(1500);
R.tutorChoose.netBlokbek = net.slice(n0);
R.tutorChoose.bubbleBlokbek = await p.evaluate(() => (document.body.innerText.match(/Men [A-Z][^\n]*/) || [""])[0]);
console.log(JSON.stringify(R, null, 1));
await b.close();

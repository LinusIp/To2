// How far each tutor reaches at the lesson's front spot, per horizontal band of image y, through every look, event and
// gesture — what must stay clear of the board's chalk (QA B4). Prints, per motion, the furthest reach right / left of
// the front spot in each band (image px, measured at the current TUTOR_HEIGHT), and a JSON table for
// src/components/stage/tutorEnvelope.ts. Mock dev server; 0 credits.
//   node scripts/tutor-envelope.mjs http://localhost:5212
import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:5212";
const GESTURES = ["wave", "point", "thumbsUp", "cheer", "think", "nod", "shake", "shrug", "celebrate", "encourage"];
const EDGES = Array.from({ length: 21 }, (_, i) => 380 + i * 40); // image y 380 … 1180
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.goto(`${base}/dev/stage`, { waitUntil: "load" });

const result = {};
for (const [id, name] of [["ziyo", "Ziyo"], ["lola", "Lola"], ["blokbek", "Blokbek"]]) {
  await page.getByRole("radio", { name }).click();
  await page.waitForFunction(() => { const s = window.__stage; return s && !s.tutorFallback && s.tutorBox(); }, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  result[id] = await page.evaluate(
    async ({ gestures, edges }) => {
      const s = window.__stage;
      await s.toFront();
      const fx = s.spots.front.x;
      let acc = null;
      const sample = () => {
        const bands = s.tutorBands(edges);
        acc = acc ?? bands.map(() => null);
        bands.forEach((b, i) => {
          if (!b) return;
          const r = { r: b.x1 - fx, l: fx - b.x0 };
          acc[i] = acc[i] ? { r: Math.max(acc[i].r, r.r), l: Math.max(acc[i].l, r.l) } : r;
        });
      };
      const timer = setInterval(sample, 30);
      const parts = {};
      const take = async (k, fn, ms) => {
        acc = null;
        await fn();
        await new Promise((r) => setTimeout(r, ms));
        sample();
        parts[k] = acc.map((b) => (b ? [Math.round(b.r), Math.round(b.l)] : null));
        s.tutor.lookAt("learner");
        s.tutor.event("idle");
        await new Promise((r) => setTimeout(r, 600));
      };
      await take("rest", async () => {}, 800);
      for (const look of ["learner", "board", "answers", "chalk"]) await take(`look:${look}`, async () => s.tutor.lookAt(look), 900);
      await take("talk", async () => s.tutor.event("speakStart"), 1500);
      s.tutor.event("speakEnd");
      for (const ev of ["askQuestion", "answerRight", "answerWrong"]) await take(`event:${ev}`, async () => s.tutor.event(ev), 1500);
      for (const g of gestures) await take(`gesture:${g}`, () => Promise.race([s.tutor.gesture(g), new Promise((r) => setTimeout(r, 2500))]), 300);
      clearInterval(timer);
      return { fx, height: s.tutorBox()?.h ?? 0, parts };
    },
    { gestures: GESTURES, edges: EDGES },
  );
  const maxR = (k) => Math.max(...result[id].parts[k].filter(Boolean).map((b) => b[0]));
  console.log(id, Object.keys(result[id].parts).map((k) => `${k.replace(/^(gesture|event|look):/, "")} ${maxR(k)}`).join(" · "));
}
console.log(JSON.stringify({ edges: EDGES, tutors: result }));
await browser.close();

// QA B4 runtime check: the tutor NEVER covers chalk — 9 lessons × 3 tutors on the real stage at 390×844.
// For every lesson it puts two boards on the stage (the final one, and the one that pushes the tutor furthest aside),
// sends the tutor to the front (stage.toFront picks the clear spot), plays the risky motions (cheer, celebrate, wave,
// point, the answerRight event, thumbs-up — the stage swaps the big swings for calm ones at the front) and samples the
// tutor's real meshes per 20 px band against the drawn chalk boxes. Exit 1 on any overlap. Mock dev server, 0 credits.
//   node scripts/tutor-chalk-check.mjs http://localhost:5212
import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:5212";
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.goto(`${base}/dev/stage`, { waitUntil: "load" });
let failures = 0;
for (const [id, name] of [["ziyo", "Ziyo"], ["lola", "Lola"], ["blokbek", "Blokbek"]]) {
  await page.getByRole("radio", { name }).click();
  await page.waitForFunction(() => { const s = window.__stage; return s && !s.tutorFallback && s.tutorBox() && window.__lessonScripts; }, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const rows = await page.evaluate(async () => {
    const s = window.__stage;
    const { applyCommand, emptyBoard } = window.__boardModel;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const edges = Array.from({ length: 41 }, (_, i) => 380 + i * 20);
    const chalkBoxes = () =>
      s.board.getState().els.flatMap((el) => {
        let b = null;
        for (const st of s.board.strokes(el.cmd, el.layer))
          for (const [px, py] of st.pts) {
            const w = s.flatToWorld(px, py); // world = image x, −image y
            const x = w.x;
            const y = -w.y;
            b = b ? { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), y0: Math.min(b.y0, y), y1: Math.max(b.y1, y), id: el.id } : { x0: x, x1: x, y0: y, y1: y, id: el.id };
          }
        return b ? [b] : [];
      });
    const out = [];
    for (const script of Object.values(window.__lessonScripts)) {
      // every board of the lesson (before each step + the end)
      const boards = [];
      let b = emptyBoard();
      for (const st of script.steps) {
        boards.push(b);
        for (const c of st.chalk ?? []) b = applyCommand(b, c);
      }
      boards.push(b);
      // the final board, and the board where the clear front spot is furthest left
      let worst = boards[boards.length - 1];
      let worstX = Infinity;
      for (const bd of boards) {
        s.board.setState(bd);
        const fx = await (async () => {
          // toFront's spot = the clear spot; read it from where the tutor ends up
          return null;
        })();
        void fx;
        const boxes = chalkBoxes();
        const minX = Math.min(Infinity, ...boxes.map((c) => c.x0));
        if (minX < worstX && boxes.some((c) => c.y0 > 650)) {
          worstX = minX;
          worst = bd;
        }
      }
      for (const [label, bd] of [["final", boards[boards.length - 1]], ["worst", worst]]) {
        s.board.setState(bd);
        await s.toFront();
        await wait(900); // the walk finishes (toFront's promise is bounded)
        const chalk = chalkBoxes();
        const hits = new Set();
        let minFx = Infinity;
        const sample = () => {
          minFx = Math.min(minFx, s.tutor.root.position.x);
          const bands = s.tutorBands(edges);
          bands.forEach((band, i) => {
            if (!band) return;
            for (const c of chalk) if (c.y0 < edges[i + 1] && edges[i] < c.y1 && band.x0 < c.x1 && c.x0 < band.x1) hits.add(c.id);
          });
        };
        const timer = setInterval(sample, 30);
        s.tutor.event("speakStart");
        await wait(600);
        s.tutor.event("speakEnd");
        s.tutor.event("answerRight");
        await wait(1300);
        for (const g of ["cheer", "celebrate", "wave", "point", "thumbsUp"]) {
          await Promise.race([s.tutor.gesture(g), wait(1800)]);
        }
        s.tutor.event("answerWrong");
        await wait(700);
        clearInterval(timer);
        out.push({ lesson: script.skillId, state: label, fx: Math.round(minFx), chalk: chalk.length, hits: [...hits] });
      }
    }
    return out;
  });
  for (const r of rows) {
    const ok = r.hits.length === 0;
    if (!ok) failures++;
    console.log(`${ok ? "ok  " : "FAIL"} ${id.padEnd(8)} ${r.lesson.padEnd(16)} ${r.state.padEnd(6)} tutor x ${r.fx}  chalk ${r.chalk}${ok ? "" : `  covers: ${r.hits.join(", ")}`}`);
  }
}
await browser.close();
console.log(failures ? `${failures} overlaps` : "no overlaps: the tutor never covers chalk");
process.exit(failures ? 1 : 0);

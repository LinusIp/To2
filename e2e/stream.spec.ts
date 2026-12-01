// "Tutors stop answering mid-way" (REPORT.md): every cause has a test here, on a phone viewport.
// 1. the lesson stream closes without `done`  → "Ustoz gapini tugatmadi. Davom etamizmi?" + retry that
//    resumes from the last segment (the server gets `resume.prior` and sends only the rest)
// 2. a TTS request hangs AFTER an earlier clip played → the line goes captions-only, the lesson goes on
// 3. a live answer's stream is cut → the same prompt on the note track → retry completes the answer
// TTS is stubbed (no VoiceLab credits). Uses the demo fractions lesson (deterministic content).
// Tests 1–3 drive the classic player (`?ui=v2`, the hidden fallback): its segment stream + note-track retry.
// Tests 4–5 are the same failures on the default v4 lesson (classroom stage + runner, /api/tutor format "steps").
import { expect, test, type Page, type Route } from "@playwright/test";
import { DEMO_LESSONS } from "../src/lib/ai/mock/lessons";

const SKILL = "frac-add-unlike";
const LESSON = DEMO_LESSONS[SKILL].segments;

/** 0.3 s of silence as a WAV: a real clip, so the shared <audio> element ends at currentTime 0.3 */
function silentWav(ms = 300) {
  const sr = 8000;
  const n = Math.round((sr * ms) / 1000);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  return b;
}

/** keep only the meta + the first `keep` segments of a real SSE body, and drop `done` */
function cut(body: string, keep: number) {
  const out: string[] = [];
  let segs = 0;
  for (const block of body.split("\n\n")) {
    if (!block.trim()) continue;
    if (block.startsWith("event: done")) continue;
    if (block.startsWith("event: segment")) {
      if (segs >= keep) continue;
      segs++;
    }
    out.push(block + "\n\n");
  }
  return out.join("");
}

async function guest(page: Page) {
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "blokbek" } });
  expect(r.ok()).toBeTruthy();
}

async function startLesson(page: Page) {
  await page.goto(`/lesson/${SKILL}?ui=v2`);
  await page.getByRole("button", { name: "Darsni boshlash" }).click();
}

const bubble = (page: Page) => page.locator('[aria-live="polite"]').first();

test("1. lesson stream closes without done → 'Davom etamizmi?' → retry resumes from the last segment", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await guest(page);
  const bodies: unknown[] = [];
  let calls = 0;
  await page.route("**/api/tutor", async (route: Route) => {
    const req = JSON.parse(route.request().postData() ?? "{}");
    if (req.mode !== "lesson") return route.continue();
    bodies.push(req);
    calls++;
    const res = await route.fetch();
    const text = await res.text();
    // first call: the Worker "dies" after 3 segments (no done); the retry goes through untouched
    await route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: calls === 1 ? cut(text, 3) : text });
  });
  await startLesson(page);
  // the 3 segments play (captions pace), then the prompt instead of a silent "lesson finished"
  await expect(page.getByTestId("stream-retry")).toBeVisible({ timeout: 60_000 });
  await expect(bubble(page)).toContainText("Davom etamizmi?");
  await expect(page.getByText("Dars tugadi")).toHaveCount(0);
  await page.getByTestId("stream-retry").click();
  // the retry sends what we already have and the lesson continues at segment 4
  await expect.poll(() => calls).toBe(2);
  const retry = bodies[1] as { resume?: { source: string; prior: { id: string }[] } };
  expect(retry.resume?.source).toBe("demo");
  expect(retry.resume?.prior.map((s) => s.id)).toEqual(LESSON.slice(0, 3).map((s) => s.id));
  await expect(bubble(page)).toContainText(LESSON[3].say.slice(0, 20), { timeout: 30_000 });
  await expect(page.getByTestId("stream-retry")).toHaveCount(0);
});

test("2. a line whose voice never comes: fillers while waiting, then captions-only after 15 s — the lesson goes on", async ({ page }) => {
  await guest(page);
  const line = encodeURIComponent(LESSON[1].say).slice(0, 30);
  const fillers: string[] = [];
  await page.route("**/api/tts**", async (r) => {
    const u = r.request().url();
    if (u.includes(line)) return; // this line's audio never answers (hung request on a bad network)
    if (/Hmm|Qani|Bir%20daqiqa/.test(u)) fillers.push(u);
    return r.fulfill({ status: 204 }); // everything else: captions-only
  });
  await startLesson(page);
  await expect(bubble(page)).toContainText(LESSON[1].say.slice(0, 20), { timeout: 30_000 });
  // waiting for the voice: the tutor thinks out loud (fillers), the board doesn't move yet
  const before = await page.locator('g[data-layer="main"]').count();
  await page.waitForTimeout(8000);
  expect(fillers.length).toBeGreaterThan(0);
  expect(await page.locator('g[data-layer="main"]').count()).toBe(before);
  // after 15 s: captions-only, the segment is written, the lesson moves on
  await expect(bubble(page)).toContainText(LESSON[2].say.slice(0, 20), { timeout: 40_000 });
});

test("3. a live answer cut mid-way → 'Davom etamizmi?' on the answer → retry completes it", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await guest(page);
  let calls = 0;
  const bodies: { resume?: { source: string; prior: unknown[] } }[] = [];
  await page.route("**/api/tutor", async (route: Route) => {
    const req = JSON.parse(route.request().postData() ?? "{}");
    if (req.mode !== "interrupt") return route.continue();
    calls++;
    bodies.push(req);
    const res = await route.fetch();
    const text = await res.text();
    await route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: calls === 1 ? cut(text, 1) : text });
  });
  await startLesson(page);
  await expect(bubble(page)).toContainText(LESSON[1].say.slice(0, 20), { timeout: 30_000 });
  await page.getByRole("button", { name: /Klaviatura|Yozib so'rash|keyboard/i }).first().click();
  await page.getByLabel(/Savolingizni yozing|savol/i).first().fill("Nega maxrajlarni ko'paytirdik?");
  await page.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByTestId("stream-retry")).toBeVisible({ timeout: 60_000 });
  await page.getByTestId("stream-retry").click();
  await expect.poll(() => calls).toBe(2);
  expect(bodies[1].resume?.source).toBe("pinned");
  expect(bodies[1].resume?.prior).toHaveLength(1);
  // the answer completes and ends with the usual check: [Davom et] / [Yana tushuntir]
  await expect(page.getByRole("button", { name: "Yana tushuntir" })).toBeVisible({ timeout: 60_000 });
});

// ── v4 lesson ─────────────────────────────────────────────────────────────────────────────────────

/** keep the meta + the first `keep` steps of a format "steps" SSE body, and drop `done` */
function cutSteps(body: string, keep: number) {
  const out: string[] = [];
  let n = 0;
  for (const block of body.split("\n\n")) {
    if (!block.trim() || block.startsWith("event: done")) continue;
    if (block.startsWith("event: step")) {
      if (n >= keep) continue;
      n++;
    }
    out.push(block + "\n\n");
  }
  return out.join("");
}
async function v4Ready(page: Page) {
  const lesson = page.getByTestId("stage-lesson");
  const start = page.getByTestId("start");
  await Promise.race([start.waitFor({ state: "visible", timeout: 60_000 }).then(() => start.click()), expect(lesson).toHaveAttribute("data-ready", "1", { timeout: 60_000 })]).catch(() => {});
  await expect(lesson).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
}

test("4. v4: a generated lesson whose stream closes early → 'Davom etamizmi?' → retry continues after the last step", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await guest(page);
  const GEN = "frac-equivalent"; // no demo script: the lesson comes from /api/tutor (mock: canned steps)
  let calls = 0;
  let total = 0;
  await page.route("**/api/tutor", async (route: Route) => {
    const req = JSON.parse(route.request().postData() ?? "{}");
    if (req.mode !== "lesson") return route.continue();
    calls++;
    const res = await route.fetch();
    const text = await res.text();
    total = text.split("event: step").length - 1;
    await route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: calls === 1 ? cutSteps(text, 2) : text });
  });
  await page.goto(`/lesson/${GEN}?speed=4`);
  await v4Ready(page);
  // the 2 steps play, then the prompt instead of a silent "lesson finished"
  const retry = page.getByTestId("stream-retry");
  await expect(retry).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText("Ustoz gapini tugatmadi. Davom etamizmi?")).toBeVisible();
  await expect(page.getByText("Dars tugadi!")).toHaveCount(0);
  expect(total).toBeGreaterThan(2);
  await retry.click();
  await expect.poll(() => calls).toBe(2);
  // the lesson continues at step 3 (index 2), not from the start
  await expect.poll(async () => Number(await page.getByTestId("stage-lesson").getAttribute("data-step")), { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
  await expect(retry).toHaveCount(0);
});

test("5. v4: a line whose voice never comes goes captions-only — the lesson goes on", async ({ page }) => {
  await guest(page);
  const lines: string[] = [];
  let hung = "";
  await page.route("**/api/tts**", async (r) => {
    const u = new URL(r.request().url()).searchParams.get("text") ?? "";
    lines.push(u);
    // the 2nd distinct line's audio never answers (a hung request on a bad network)
    if (!hung && new Set(lines).size === 2) hung = u;
    if (u === hung) return;
    return r.fulfill({ status: 204 });
  });
  await page.goto(`/lesson/${SKILL}`);
  await v4Ready(page);
  await expect.poll(() => hung, { timeout: 60_000 }).not.toBe("");
  const stepAtHang = Number(await page.getByTestId("stage-lesson").getAttribute("data-step"));
  // after the start timeout the line goes captions-only and the lesson moves on to the next step
  await expect.poll(async () => Number(await page.getByTestId("stage-lesson").getAttribute("data-step")), { timeout: 60_000 }).toBeGreaterThan(stepAtHang);
});

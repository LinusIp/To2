// "Xabar berish" (P6): flag a tutor line / an answer to the learner's question / a practice hint, then find it
// on /dev/reports. Mock mode, TTS stubbed (captions-only): 0 VoiceLab credits.
//   E2E_BASE=http://localhost:5184 pnpm e2e report
import { expect, test, type Page } from "@playwright/test";
import { DEV_ONLY, hasDevRoutes } from "./devRoutes";

const SKILL = "frac-add-unlike";
// letters only: long digit runs in a comment are scrubbed as phone numbers
const tag = (k: string) => `e2e-${k}-${Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 8)}`;

type Report = { kind: string; skillId: string; segmentId: string | null; answerLogId: number | null; source: string | null; question: string | null; answer: string; reason: string; comment: string | null } & Record<string, unknown>;

async function guest(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "ziyo" } });
  expect(r.ok()).toBeTruthy();
}
async function reportsWith(page: Page, comment: string): Promise<Report | undefined> {
  const r = await page.request.get("/dev/reports");
  expect(r.status()).toBe(200);
  const j = (await r.json()) as { reports: Report[] };
  return j.reports.find((x) => x.comment === comment);
}
/** the v4 lesson: ready once the runner plays ("Darsni boshlash" only on a page with no gesture yet) */
async function lessonReady(page: Page) {
  const lesson = page.getByTestId("stage-lesson");
  const start = page.getByTestId("start");
  await Promise.race([start.waitFor({ state: "visible", timeout: 60_000 }).then(() => start.click()), expect(lesson).toHaveAttribute("data-ready", "1", { timeout: 60_000 })]).catch(() => {});
  await expect(lesson).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
}
/** "Xabar" → the v4 Report sheet: a reason tile, a written comment, "Yuborish" */
async function report(page: Page, reason: string, comment: string) {
  await page.getByTestId("report").click();
  const sheet = page.getByRole("dialog", { name: "Nima noto‘g‘ri?" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: reason }).click();
  await sheet.getByRole("button", { name: "Ovozli izoh" }).click();
  await sheet.getByLabel("Izoh (ixtiyoriy)").fill(comment);
  await sheet.getByTestId("report-send").click();
  await expect(page.getByText("Rahmat! Tekshirib chiqamiz.")).toBeVisible();
  await expect(sheet).toHaveCount(0);
}

test("report a lesson line → it is on /dev/reports, with no personal data @dev", async ({ page }) => {
  test.skip(!(await hasDevRoutes(page.request)), DEV_ONLY);
  await guest(page);
  await page.goto(`/lesson/${SKILL}?speed=3`);
  await lessonReady(page);
  await expect.poll(async () => Number(await page.getByTestId("stage-lesson").getAttribute("data-step")), { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
  const btn = page.getByRole("button", { name: /xabar berish/i });
  await expect(btn).toBeEnabled({ timeout: 30_000 });
  // low-key but a real target: text label, aria-label and ≥ 44 px tall
  await expect(btn).toHaveText(/Xabar/);
  expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // the v4 sheet; "Yuborish" stays off until a reason is picked
  await btn.click();
  const sheet = page.getByRole("dialog", { name: "Nima noto‘g‘ri?" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId("report-send")).toBeDisabled();
  // the comment asks for no name / phone, and is ≥ 16 px so iOS does not zoom into it
  await sheet.getByRole("button", { name: "Ovozli izoh" }).click();
  const input = sheet.getByLabel("Izoh (ixtiyoriy)");
  await expect(sheet.getByText(/Ismingni yoki telefon raqamingni yozma/)).toBeVisible();
  expect(parseFloat(await input.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  const comment = tag("lesson");
  await report(page, "Noto‘g‘ri", comment);
  const row = await reportsWith(page, comment);
  expect(row).toMatchObject({ kind: "lesson", skillId: SKILL, reason: "math", tutor: "ziyo" });
  expect(row!.segmentId).toBeTruthy();
  expect(row!.answer.length).toBeGreaterThan(3);
  for (const k of ["userId", "user_id", "nickname", "ip"]) expect(row).not.toHaveProperty(k);
  expect(JSON.stringify(row)).not.toContain("E2E"); // the nickname never reaches a report
});

test("report an answer to the learner's question → linked to its answer_log row @dev", async ({ page }) => {
  test.skip(!(await hasDevRoutes(page.request)), DEV_ONLY);
  await guest(page);
  await page.goto(`/lesson/${SKILL}?speed=3`);
  await lessonReady(page);
  await page.getByTestId("keyboard").click();
  await page.getByLabel(/Savolingni yoz/).fill("Nega maxrajlarni ko'paytirdik?");
  await page.getByLabel(/Savolingni yoz/).press("Enter");
  await expect(page.getByRole("button", { name: "Davom et" })).toBeVisible({ timeout: 60_000 });

  const comment = tag("note");
  await report(page, "Tushunarsiz", comment);
  const row = await reportsWith(page, comment);
  expect(row).toMatchObject({ kind: "note", skillId: SKILL, reason: "unclear", source: "pinned", question: "Nega maxrajlarni ko'paytirdik?" });
  expect(row!.answerLogId).toEqual(expect.any(Number));
  expect(row!.answer).not.toMatch(/^Tushunarli bo/); // the answer itself, not just the closing check
  // the lesson still goes on after reporting
  await page.getByRole("button", { name: "Davom et" }).click();
  await expect(page.getByRole("button", { name: "Davom et" })).toHaveCount(0, { timeout: 10_000 });
});

// production (404 without DEV_REPORTS_KEY, 200 with it) is covered in src/app/dev/reports/route.test.ts:
// this server is the dev server, where the page stays open to an app session.
test("/dev/reports on the dev server needs an app session (same rule as /dev/answers) @dev", async ({ request }) => {
  test.skip(!(await hasDevRoutes(request)), DEV_ONLY);
  const r = await request.get("/dev/reports");
  expect(r.status()).toBe(401);
});

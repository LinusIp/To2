// "Xabar berish" (P6): flag a tutor line / an answer to the learner's question / a practice hint, then find it
// on /dev/reports. Mock mode, TTS stubbed (captions-only): 0 VoiceLab credits.
//   E2E_BASE=http://localhost:5184 pnpm e2e report
import { expect, test, type Page } from "@playwright/test";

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
/** open the picker under the current line, choose a reason, write a comment, send */
async function report(page: Page, reason: string, comment: string) {
  await page.getByRole("button", { name: /xabar berish/i }).click();
  const picker = page.locator('[data-report="picker"]');
  await expect(picker).toBeVisible();
  await picker.getByRole("radio", { name: reason }).click();
  await picker.getByLabel("Izoh (ixtiyoriy)").fill(comment);
  await picker.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByText(/Rahmat! Xabaring jamoaga yetib bordi/)).toBeVisible();
}

test("report a lesson line → it is on /dev/reports, with no personal data", async ({ page }) => {
  await guest(page);
  await page.goto(`/lesson/${SKILL}`);
  await page.getByRole("button", { name: "Darsni boshlash" }).click();
  await expect(page.getByRole("img", { name: /Qadam [2-9]\// })).toBeVisible({ timeout: 60_000 });
  const btn = page.getByRole("button", { name: /xabar berish/i });
  await expect(btn).toBeVisible({ timeout: 30_000 });
  // low-key but a real target: text label, aria-label and ≥ 44 px tall
  await expect(btn).toHaveText(/Xabar berish/);
  expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // the picker is inline (no dialog), and "Yuborish" without a reason only nudges
  await btn.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // the comment asks for no name / phone, and is ≥ 16 px so iOS does not zoom into it
  const input = page.locator('[data-report="picker"]').getByLabel("Izoh (ixtiyoriy)");
  await expect(page.getByText(/Ismingni yoki telefon raqamingni yozma/)).toBeVisible();
  await expect(input).toHaveAccessibleDescription(/telefon raqamingni yozma/);
  expect(parseFloat(await input.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await page.locator('[data-report="picker"]').getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByText("Avval sababni tanla.")).toBeVisible();
  await page.locator('[data-report="picker"]').getByRole("button", { name: "Bekor qilish" }).click();

  const comment = tag("lesson");
  await report(page, "Matematika xato", comment);
  const row = await reportsWith(page, comment);
  expect(row).toMatchObject({ kind: "lesson", skillId: SKILL, reason: "math", tutor: "ziyo" });
  expect(row!.segmentId).toBeTruthy();
  expect(row!.answer.length).toBeGreaterThan(3);
  for (const k of ["userId", "user_id", "nickname", "ip"]) expect(row).not.toHaveProperty(k);
  expect(JSON.stringify(row)).not.toContain("E2E"); // the nickname never reaches a report
});

test("report an answer to the learner's question → linked to its answer_log row", async ({ page }) => {
  await guest(page);
  await page.goto(`/lesson/${SKILL}`);
  await page.getByRole("button", { name: "Darsni boshlash" }).click();
  await expect(page.getByRole("img", { name: /Qadam [2-9]\// })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Klaviatura" }).click();
  await page.getByLabel(/Savolingni yoz/).fill("Nega maxrajlarni ko'paytirdik?");
  await page.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByRole("button", { name: "Davom et" })).toBeVisible({ timeout: 60_000 });

  const comment = tag("note");
  await report(page, "Tushunarsiz", comment);
  const row = await reportsWith(page, comment);
  expect(row).toMatchObject({ kind: "note", skillId: SKILL, reason: "unclear", source: "pinned", question: "Nega maxrajlarni ko'paytirdik?" });
  expect(row!.answerLogId).toEqual(expect.any(Number));
  expect(row!.answer).not.toMatch(/^Tushunarli bo'ldimi/); // the answer itself, not just the closing check
  // the lesson still goes on after reporting
  await page.getByRole("button", { name: "Davom et" }).click();
  await expect(page.getByRole("button", { name: "Davom et" })).toHaveCount(0, { timeout: 10_000 });
});

// production (404 without DEV_REPORTS_KEY, 200 with it) is covered in src/app/dev/reports/route.test.ts:
// this server is the dev server, where the page stays open to an app session.
test("/dev/reports on the dev server needs an app session (same rule as /dev/answers)", async ({ request }) => {
  const r = await request.get("/dev/reports");
  expect(r.status()).toBe(401);
});

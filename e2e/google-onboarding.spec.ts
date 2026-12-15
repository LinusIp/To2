// The short first run with Google-only accounts (owner decisions 10–11 Dec 2026, docs/plan/registration/google-only-report.md):
//   Welcome «Boshlash» → subject → tutor «Davom etish» → «Google bilan davom etish» or «Keyinroq» → the first lesson of
//   that subject (≤ 4 taps),
//   a guest saving later from Profil, /hisob for a Google account, the Android app (no sign-in step) and old ?s= URLs.
// Needs the dev server: Google is the local mock (/kirish/google-mock) there; a production build has no mock. TTS stubbed.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;

async function prep(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
}

/** Welcome → tap «Boshlash» → a subject → the tutor step, hydrated; counts the learner's taps */
async function toTutor(page: Page, taps: { n: number }, subject = "matematika") {
  await page.goto("/");
  await expect(page.getByTestId("welcome")).toBeVisible();
  await page.getByTestId("splash-cta").click();
  taps.n++;
  await expect(page.getByTestId("onb-subject")).toHaveAttribute("data-ready", "1");
  await page.getByTestId(`subject-${subject}`).click();
  taps.n++;
  await expect(page.getByTestId("onb-tutor")).toHaveAttribute("data-ready", "1");
}

/** the dev stand-in for Google's account picker */
async function googleMock(page: Page, email: string, name: string) {
  await expect(page.getByTestId("google-mock")).toHaveAttribute("data-ready", "1");
  await page.getByTestId("google-mock-email").fill(email);
  await page.getByTestId("google-mock-name").fill(name);
  await page.getByTestId("google-mock-continue").click();
}

const me = async (page: Page) =>
  (await (await page.request.get("/api/user")).json()) as { user: { nickname: string; grade: number; characterId: string; xp: number } | null; account: { displayName: string; email: string; method: string; age: number | null; consent: { status: string } } | null };

test("new learner: Welcome → tutor → Google → first lesson in 4 taps; the account has the Google name, grade 5", async ({ page }) => {
  await prep(page);
  const taps = { n: 0 };
  await toTutor(page, taps);
  // three steps: subject, tutor, sign-in
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "3");
  await page.getByTestId("pick-lola").getByRole("radio").click(); // a choice, not a step (Blokbek is preselected)
  await page.getByTestId("onb-next").click();
  taps.n++;
  const signin = page.getByTestId("onb-signin");
  await expect(signin).toBeVisible();
  await expect(signin.getByRole("heading", { level: 1 })).toHaveText("Yutuqlaringni saqlab qo‘yamizmi?");
  await expect(signin.getByText("istalgan qurilmada ochiladi")).toBeVisible();
  await expect(page.getByTestId("auth-later")).toHaveText("Keyinroq");
  await page.getByTestId("auth-google").click();
  taps.n++;
  const email = `e2e-${stamp()}@gmail.com`;
  await googleMock(page, email, "Aziz Karimov"); // Google's own screen, not one of ours
  await expect(page).toHaveURL(/\/lesson\/[\w-]+$/);
  expect(taps.n).toBeLessThanOrEqual(4);
  const m = await me(page);
  expect(m.user).toMatchObject({ nickname: "Aziz", grade: 5, characterId: "lola" });
  expect(m.account).toMatchObject({ displayName: "Aziz Karimov", email, method: "google", age: null, consent: { status: "not_asked" } });
  // the progress defaults the removed steps used to set
  const s = (await (await page.request.get("/api/progress")).json()) as { snapshot: { settings: { goalId: string; reminder: { on: boolean; time: string }; avatarColor: string; withParent: boolean } } };
  expect(s.snapshot.settings).toMatchObject({ goalId: "medium", reminder: { on: false, time: "19:00" }, avatarColor: "brand", withParent: true });

  // /hisob: name, Google email, «Chiqish», «Hisobni o‘chirish»; no consent group, no verify row
  await page.goto("/hisob");
  await expect(page.getByTestId("account-name")).toHaveText("Aziz Karimov");
  await expect(page.getByTestId("account-email")).toHaveText(email);
  await expect(page.getByText("Google orqali kiriladi")).toBeVisible();
  await expect(page.getByRole("button", { name: "Chiqish", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Hisobni o‘chirish/ })).toBeVisible();
  await expect(page.getByText("Ota-ona roziligi")).toHaveCount(0);
  await expect(page.getByText(/Email (hali )?tasdiq/)).toHaveCount(0);
});

test("tutor → «Keyinroq» → the first lesson as a guest (4 taps)", async ({ page }) => {
  await prep(page);
  const taps = { n: 0 };
  await toTutor(page, taps);
  await page.getByTestId("onb-next").click();
  taps.n++;
  await expect(page.getByTestId("onb-signin")).toBeVisible();
  // the phone's back button returns to the tutor step, which still works
  await page.goBack();
  await expect(page.getByTestId("onb-next")).toBeEnabled();
  await page.goForward();
  await expect(page.getByTestId("onb-signin")).toBeVisible();
  await page.getByTestId("auth-later").click();
  taps.n++;
  await expect(page).toHaveURL(/\/lesson\/[\w-]+$/);
  expect(taps.n).toBe(4);
  const m = await me(page);
  expect(m.user).toMatchObject({ grade: 5, characterId: "blokbek" });
  expect(m.account).toBeNull();
});

test("a guest saves later from Profil: the save card → Google → back on Profil, progress kept", async ({ page }) => {
  await prep(page);
  expect((await page.request.post("/api/user", { data: { nickname: "Mehmon", grade: 6, characterId: "ziyo" } })).ok()).toBeTruthy();
  // some progress as a guest: a right practice answer
  await page.request.post("/api/answer", { data: { skillId: "nat-mul", expect: { kind: "number", answer: "15" }, given: "15", question: "3 × 5 = ?", source: "practice", firstTry: true, hintUsed: false, msTaken: 2000 } });
  const before = await me(page);
  expect(before.user!.xp).toBeGreaterThan(0);
  await page.goto("/profile");
  const card = page.getByTestId("profile-save");
  await expect(card).toBeVisible();
  await card.getByRole("link").click();
  await expect(page.getByTestId("auth-google-only")).toBeVisible();
  await page.getByTestId("auth-google").click();
  await googleMock(page, `e2e-${stamp()}@gmail.com`, "Lola Rahimova");
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByTestId("profile-save")).toHaveCount(0);
  const after = await me(page);
  expect(after.account).toMatchObject({ displayName: "Lola Rahimova", method: "google" });
  expect(after.user).toMatchObject({ xp: before.user!.xp, grade: 6, characterId: "ziyo", nickname: "Lola" });
});

test("a returning Google learner on a fresh device: «Menda hisob bor» → Google → Home with their progress", async ({ page, browser }) => {
  await prep(page);
  const email = `e2e-${stamp()}@gmail.com`;
  // the account, made on another device
  const other = await browser.newContext();
  const op = await other.newPage();
  await prep(op);
  expect((await op.request.post("/api/user", { data: { nickname: "Mehmon", grade: 8, characterId: "lola" } })).ok()).toBeTruthy();
  await op.goto("/profil-yarat?next=/home");
  await op.getByTestId("auth-google").click();
  await googleMock(op, email, "Sardor");
  await expect(op).toHaveURL(/\/home$/);
  await other.close();
  // this device: Welcome → «Menda hisob bor» starts Google straight away
  await page.goto("/");
  await page.getByTestId("splash-login").click();
  await googleMock(page, email, "Sardor");
  await expect(page).toHaveURL(/\/home$/);
  expect((await me(page)).user).toMatchObject({ grade: 8, characterId: "lola" });
});

test("the Android app: tutor → first lesson, no sign-in step and no «Keyinroq»", async ({ page }) => {
  await prep(page);
  await page.addInitScript(() => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
  });
  const taps = { n: 0 };
  await toTutor(page, taps);
  await expect(page.getByTestId("splash-login")).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "2"); // subject, tutor
  await page.getByTestId("onb-next").click();
  await expect(page).toHaveURL(/\/lesson\/[\w-]+$/);
  await expect(page.getByTestId("onb-signin")).toHaveCount(0);
  // the save card would need Google: the app shows none
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("profile-save")).toHaveCount(0);
});

test("old onboarding URLs (?s=grade, goal, ready…) fall back to the first step", async ({ page }) => {
  await prep(page);
  for (const s of ["grade", "placement", "test", "goal", "reminder", "profile", "ready"]) {
    await page.goto(`/onboarding?s=${s}`);
    await expect(page.getByTestId("onb-subject")).toBeVisible();
  }
  // the sign-in step without a learner goes back to the first step
  await page.goto("/onboarding?s=signin");
  await expect(page.getByTestId("onb-subject")).toBeVisible();
});

for (const [subject, lesson] of [["ingliz", "en-alphabet"], ["matematika", "nat-place-value"], ["fizika", "fiz-masofa-vaqt"]] as const)
  test(`the chosen subject (${subject}) opens its own first lesson, and Dunyo and Darslar follow it`, async ({ page }) => {
    await prep(page);
    await toTutor(page, { n: 0 }, subject);
    await page.getByTestId("onb-next").click();
    await page.getByTestId("auth-later").click();
    await expect(page).toHaveURL(new RegExp(`/lesson/${lesson}$`));
    await page.goto("/home");
    await expect(page.getByTestId("home-today").getByRole("link")).toHaveAttribute("href", `/lesson/${lesson}`);
    await expect(page.getByTestId("tabbar").getByRole("link", { name: "Darslar", exact: true })).toHaveAttribute("href", `/fan/${subject}`);
  });

test("an inclusive mode already on (hands-free): /qulaylik comes before the first lesson", async ({ page }) => {
  await prep(page);
  await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ handsFree: true, presets: ["motor"], asked: true })));
  const taps = { n: 0 };
  await toTutor(page, taps);
  await page.getByTestId("onb-next").click();
  await page.getByTestId("auth-later").click();
  await expect(page).toHaveURL(/\/qulaylik\?next=%2Flesson%2F/);
  await page.getByTestId("a11y-continue").click();
  await expect(page).toHaveURL(/\/lesson\/[\w-]+$/);
});

for (const [route, id] of [["/onboarding?s=signin", "onb-signin"], ["/profil-yarat?next=/profile", "auth-google-only"], ["/kirish", "login"]] as const)
  test(`axe: the Google sign-in screen (${route}) has no serious / critical violations`, async ({ page }) => {
    await prep(page);
    expect((await page.request.post("/api/user", { data: { nickname: "Mehmon", grade: 7, characterId: "blokbek" } })).ok()).toBeTruthy();
    await page.goto(route);
    await expect(page.getByTestId(id)).toBeVisible();
    await expect(page.getByTestId("auth-google")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });

// Google refuses to sign in inside Instagram's built-in browser (Instagram ad, 15 Dec 2026): the way out instead of the button
const IG = {
  android: "Mozilla/5.0 (Linux; Android 14; SM-A155F Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 Instagram 400.0.0.30.109 Android",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 400.0.0.30.109 (iPhone15,2; iOS 18_1)",
};
for (const [phone, userAgent] of Object.entries(IG)) {
  test.describe(`inside Instagram (${phone})`, () => {
    test.use({ userAgent });
    test("no sign-in step: tutor → the first lesson", async ({ page }) => {
      await prep(page);
      await toTutor(page, { n: 0 });
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "2");
      await page.getByTestId("onb-next").click();
      await expect(page).toHaveURL(/\/lesson\/[\w-]+$/);
      await page.goto("/onboarding?s=signin"); // an old link: straight to the lesson too
      await expect(page).toHaveURL(/\/lesson\/[\w-]+$/);
    });
    test("Profil → save: the phone's own browser instead of Google, or going on without signing in", async ({ page }) => {
      await prep(page);
      await page.request.post("/api/user", { data: { nickname: "Mehmon", grade: 5, characterId: "ziyo" } });
      await page.goto("/profil-yarat?next=/profile");
      await expect(page.getByTestId("open-in-browser")).toBeVisible();
      await expect(page.getByTestId("auth-google")).toHaveCount(0);
      const go = page.getByTestId("open-in-browser-go");
      if (phone === "android") await expect(go).toHaveAttribute("href", /^intent:\/\/[^/]+\/kirish#Intent;scheme=https;/);
      else await expect(go).toHaveCount(0);
      await expect(page.getByTestId("open-in-browser-copy")).toBeInViewport();
      await expect(page.getByTestId("auth-later")).toHaveText("Kirmasdan davom etish");
      await page.getByTestId("auth-later").click();
      await expect(page).toHaveURL(/\/profile$/);
    });
    test("«Menda hisob bor» goes to the sign-in page, not to Google", async ({ page }) => {
      await page.goto("/");
      await page.getByTestId("splash-login").click();
      await expect(page).toHaveURL(/\/kirish/);
      await expect(page.getByTestId("open-in-browser")).toBeVisible();
    });
  });
}

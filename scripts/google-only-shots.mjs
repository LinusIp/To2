// Phone screenshots of the shortened onboarding + Google-only accounts (docs/plan/registration/google-only-report.md) at
// 412×915 and 360×640, against the dev server (Google = the local mock, mock AI, TTS stubbed: 0 credits).
//   node scripts/google-only-shots.mjs [baseURL] [outDir]     (PW_CHROMIUM=/path/to/chrome for another browser)
// PNGs; the report's copies are converted to WebP.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:5173";
const OUT = process.argv[3] ?? "docs/plan/registration/shots/png";
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [
  { w: 412, h: 915 },
  { w: 360, h: 640 },
];
const stamp = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;

/** each shot: how to get there in a fresh context (guest = a guest exists first; account = a Google account exists) */
const SHOTS = [
  { id: "1-welcome", go: async (p) => (await p.goto("/"), await p.getByTestId("welcome").waitFor(), await p.waitForTimeout(800)) },
  { id: "2-tutor", go: async (p) => (await p.goto("/onboarding"), await p.getByTestId("onb-tutor").waitFor(), await p.waitForTimeout(1200)) },
  { id: "3-signin", guest: true, go: async (p) => (await p.goto("/onboarding?s=signin"), await p.getByTestId("onb-signin").waitFor(), await p.waitForTimeout(1200)) },
  { id: "4-profil-save", guest: true, go: async (p) => (await p.goto("/profile"), await p.getByTestId("profile-save").waitFor(), await p.waitForTimeout(1200)) },
  { id: "5-profil-yarat", guest: true, go: async (p) => (await p.goto("/profil-yarat?next=/profile"), await p.getByTestId("auth-google-only").waitFor(), await p.waitForTimeout(1200)) },
  { id: "6-hisob-google", account: true, go: async (p) => (await p.goto("/hisob"), await p.getByTestId("account-name").waitFor(), await p.waitForTimeout(600)) },
  {
    id: "7-settings-goal",
    guest: true,
    go: async (p) => {
      await p.goto("/settings");
      await p.waitForFunction(() => !!sessionStorage.getItem("to2:nav"));
      await p.getByRole("button", { name: /Kunlik maqsad/ }).click();
      await p.waitForTimeout(700);
    },
  },
];

const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
for (const s of SIZES)
  for (const shot of SHOTS) {
    const ctx = await b.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: BASE });
    const p = await ctx.newPage();
    await p.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
    if (shot.guest || shot.account) await p.request.post("/api/user", { data: { nickname: "Mehmon", grade: 7, characterId: "lola" } });
    if (shot.account) {
      await p.goto("/profil-yarat?next=/home");
      // a tap before React hydrates is lost: tap until the mock picker opens
      for (let i = 0; i < 6 && !/google-mock/.test(p.url()); i++) {
        await p.getByTestId("auth-google").click();
        await p.waitForURL(/google-mock/, { timeout: 5000 }).catch(() => {});
      }
      await p.locator('[data-testid="google-mock"][data-ready="1"]').waitFor({ timeout: 60_000 }).catch(async (e) => {
        console.error("mock not ready at", p.url());
        await p.screenshot({ path: `${OUT}/debug.png` });
        throw e;
      });
      await p.getByTestId("google-mock-email").fill(`aziz.${stamp()}@gmail.com`);
      await p.getByTestId("google-mock-name").fill("Aziz Karimov");
      await p.getByTestId("google-mock-continue").click();
      await p.waitForURL(/\/home$/);
    }
    await shot.go(p);
    await p.screenshot({ path: `${OUT}/${shot.id}-${s.w}x${s.h}.png` });
    console.log(`${shot.id} ${s.w}x${s.h}`);
    await ctx.close();
  }
await b.close();

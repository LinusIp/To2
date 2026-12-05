# HANDOFF — read this first (new account, 30 Nov 2026)

You're the new **orchestrator** for **Buddy** (the code still says Ilmobod / to2). The previous sessions are gone; this file +
`docs/AGENTS.md` are the context. Then read `CLAUDE.md` (original spec; its "Design update" and later sections are history),
`docs/mockups/v2/README.md` (the current UI source of truth) and the bottom of `REPORT.md` (newest release notes).

**State:** production https://to2.locallabs-io.workers.dev = **`63ccea8`** (Buddy UI v2 + tab fix). `main` = production + docs.
Two work-in-progress branches are saved on GitHub, unreviewed: `feat/tutor-embed` (`12e0ede`) and `feat/blok-3d` (`bdc44fb`).

---

## 1. Priorities, in order

### P1 — Mockup v2 UI: ✅ done and live (finish the small gaps)
All 15 screens of `docs/mockups/v2/*.png` are built and released (`916f359`). Side-by-sides (mockup | production, 390×844) are in
`docs/screenshots/v2/compare/`; regenerate them with `node scripts/v2-compare.mjs <baseUrl> <outDir>` (guest + stubbed TTS, 0 credits).
Left to do:
- **Accessibility review pass** over every new screen (contrast, big text 125/150 %, voice-first, reduced motion), by the a11y role.
  Axe passes on all e2e-covered screens; a human-style review of each screen was planned but never done.
- No "Iliq" (warm) colour option in Qulaylik. It needs a new setting, which is the a11y role's call.
- Only `public/art/tower-kasrlar.webp` exists, and every section's tower uses it. New tower paintings go in `src/config/towers.ts`.
- Lesson stops show "6 daqiqa · +40 XP" as constants (no per-lesson length data yet).

### P2 — 3D Blok minorasi (games role) + tutor embed (tutor role) — **games part dropped 4 Dec 2026** (games removed, chore/focus-core-tutor)
WIP on `feat/blok-3d` and `feat/tutor-embed`; see docs/AGENTS.md for exact state. **The user's spec, in full:**

Gameplay stays the same: questions, answers, server checks, mastery, XP. Only the scene, motion and a few UX details change.
- **Crane:** `public/art/crane.glb` (on main; 0.38 MB, Draco, ~29k tris, Tripo + Blender). **Don't re-export.**
  - 1.0 wide × 0.87 tall glTF units, origin at the bottom centre of the base (verified bounds: x ±0.50, y 0…0.865, z ±0.15).
  - Scale it so the base fits one ground tile, at the back corner.
  - Hook's lowest point ≈ (x 0.38, y 0.39, z −0.01), glTF Y-up: hang the block's cable there.
  - If it fails to load, fall back to a simple yellow box crane.
- **Scene (three.js):**
  - Blocks: RoundedBoxGeometry (radius ≈ 12 %), MeshStandardMaterial roughness 0.35. Colours: blue #3b82f6, orange #f28c38,
    green #2f9a4f, yellow #ffc42e, red #e5533d, purple #8b5cf6. The multiplier label (×2, ×3) on the front face as a CanvasTexture.
  - Ground: a 3×3 grid of rounded tiles, grass top and brown soil, matching `public/art/game-blok-minorasi.webp`.
  - The tutor (learner's own; Lola in the spec) stands beside the tower.
  - Soft sky with a few soft clouds (no pixel clouds).
  - Fixed 3/4 isometric camera that rises as the tower grows.
  - Warm key light from the top-left, soft fill, soft contact shadows under the blocks, crane and tutor.
- **Motion:**
  - The block hangs from the hook and swings while the question is shown.
  - Right: it lowers, lands with a bounce, the tower wobbles, the tutor cheers, +XP flies to the counter.
  - Wrong: it tips off, falls and fades; the tutor hints (a cached voice line only if `check=1` says it's cached, otherwise a text bubble).
  - Goal: confetti, the tutor waves, an end card with XP.
  - Reduced motion or calm mode: no swing, wobble or fall; blocks just appear.
- **UX:**
  - The chalkboard heading shows the topic name (e.g. "Proporsiya").
  - Progress in ONE place only: "7 / 10" with the goal line on the tower (remove the separate "n blok").
  - 4 big coloured answer buttons numbered 1–4, ≥ 64 px tall.
- **Performance:**
  - 60 fps on a mid-range Android, devicePixelRatio ≤ 1.5, ONE shadow-casting light.
  - Reuse geometries and materials, dispose everything on exit.
  - Lazy-load the scene and `crane.glb` only when the game opens.
- **Accessibility:** voice answers ("javob 2") and screen readers work, and the question and answers are real DOM text. Keep the
  GameVoice / `to2:voice` / keys 1–4 / calm hooks.
- **Decided:**
  - ONE canvas, via `createTutor(scene, id)` from `feat/tutor-embed`.
  - The learner's own tutor (one-line switch if the user wants Lola always).
  - A climbing crane (the mast extends with the tower).
- **Done when:** vitest, tsc, build and e2e pass (mock, own port), plus 390×844 shots of a right answer, a wrong answer and the goal,
  sent to the user.

### P3 — Native feel + Duolingo-style UX (not started; agree the scope with the user first)
The user wants the web app to feel like a native, Duolingo-style learning app. There's no written spec. Make a short plan, get the
user's OK, then dispatch. Candidates to propose (NOT decided):
- Streak and XP celebrations between lessons, a daily goal ring, hearts or a gentle retry system (no harsh penalties: the UX rules
  forbid red error screens).
- Haptics on answers (Capacitor Haptics in the app, `navigator.vibrate` on the web).
- Native-like transitions, safe areas, no web-y overscroll, hardware back button.
- Splash and icon, offline screen, and a push reminder for the streak (needs a notification decision and parental consent for under-16s).
Keep the existing rules: one green main button per screen, friendly hints, calm mode and reduced motion respected, 0 VoiceLab credits
unless the user sets a budget.

### P4 — Play Store prep: Capacitor 8 / SDK 36 (not started)
Current Android shell (`mobile/`):
- **Shell:** Capacitor **6.2.0**, `minSdk 22`, `compileSdk/targetSdk 34`, `versionCode 1` / `versionName 1.0`.
- **What it loads:** the production site from `production.json` (`server.url`), with `errorPath: offline.html` for no-internet.
- **CI:** `.github/workflows/android.yml` (Java 17, Node 20) builds a debug APK and a signed release APK when the secrets
  `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS` and `KEY_PASSWORD` exist (the agent never sees their values).
Steps:
1. Upgrade Capacitor 6 → 7 → 8 with the official migration guides (`npx cap migrate`, one major at a time). Check each major's Node,
   Java/JDK, Android Gradle Plugin and Android Studio requirements against the docs, and update CI to match.
2. compileSdk/targetSdk → **36** in `mobile/android/variables.gradle` (and the androidx versions the migration bumps). Check Google
   Play's current target-API requirement.
3. **Final appId BEFORE the first upload** (P5). Play never lets you change it later.
4. Produce an **AAB** (`bundleRelease`) for Play, not only APKs. Enrol in Play App Signing and keep the upload key in CI secrets
   (the user creates the keystore; never commit it).
5. Store listing: name, short and full description (Uzbek), icon, feature graphic, screenshots (reuse `scripts/v2-compare.mjs`
   shots), privacy policy URL (`/maxfiylik`), Data safety form, and the content rating. It's a **children's app**, so the
   Families policy applies: no ads SDKs, minimal data, parental consent.
6. The app is a WebView shell around the live site. Play reviews "web wrapper" apps; the native feel from P3 (offline screen,
   haptics, back button, no browser chrome) helps it pass.

### P5 — The Buddy name + final appId (not started; user decisions needed)
- Today: `src/config/brand.ts` name "Ilmobod" (`uz.ts` reads it via `productName = brand.name`), Android `appName` "Ilmobod",
  `appId`/`namespace`/`applicationId` **`uz.to2.app`**, the PWA manifest, page title, offline page, the hoodie art "[To2]" (painted in
  the 3D models and portraits), and the pitch docs and README (partly "Buddy").
- The user wants **Buddy**. Ask them for:
  (a) the exact display name ("Buddy" alone? "Buddy — …"?);
  (b) the final appId (e.g. `uz.buddy.app`; it must be a domain they control or are happy to own forever);
  (c) whether the worker URL/domain changes.
- Then rename in one PR:
  - brand.ts, the manifest, `mobile/capacitor.config.ts` appName + appId, `build.gradle` namespace/applicationId, the Java package
    folder, CI names;
  - the README.
  - Leave code identifiers, D1 and the worker as `to2` unless the user asks.
- The hoodie text needs new renders (Blender; the 3D role) if "[To2]" must go.

### P6 — AI report button (not started; spec needed)
The user asked for an "AI report button". There's no spec. Ask:
- what's reported (a wrong or unsafe AI answer in a lesson? a bug report? a weekly progress report for parents?);
- where it goes (D1 table + `/dev` page? email? Telegram?);
- who sees it.
Hooks that already exist:
- every live answer records its source in D1 `answer_log` (see `/dev/answers`);
- lesson segments have ids;
- `REPORT.md` §legal: minimal data, no recordings kept.
A likely shape: a "Xabar berish" (report) button on tutor answers that stores {skillId, segment/answer id, question, answer text,
reason} with NO personal data.

---

## 2. Release process (only the orchestrator deploys)
1. Agents push to their own branch, in their own worktree, and message the orchestrator with the commit. They never deploy or push
   to main.
2. The orchestrator merges into its integration branch (`git merge --no-ff <commit>`; REPORT.md conflicts: keep both sides), then runs:
   - `pnpm tsc --noEmit` (the only known errors are `src/lib/env.ts` / `src/db/client.ts` worker types)
   - `pnpm vitest run` (380 tests)
   - `pnpm build`
   - full e2e, 1 worker, mock mode (a folder with NO `.dev.vars`, or one that only says `MOCK_AI=1`), in TWO runs (wave 2):
     1. on the **built app**: `pnpm build`, `pnpm start --port 5182 --strictPort`, then `E2E_BASE=http://localhost:5182 pnpm e2e`.
        The tests tagged `@dev` need the `/dev/*` routes, which a production build answers with 404 by design: they show as
        **skipped** with the reason (`e2e/devRoutes.ts`), never as failures. Anything that FAILS here is real.
     2. the `@dev` tests on its OWN mock **dev server**: `.claude/launch.json` config `to2-integration-mock` =
        `pnpm dev --port 5181 --strictPort`, then `E2E_BASE=http://localhost:5181 pnpm e2e --grep @dev` (today: the 3 report
        specs, the practice hint/report spec and the `/dev/stage` handle spec).
   - phone check at 390×844 (browser pane or `scripts/v2-compare.mjs`)
   - Laptop-light alternative for tsc + vitest + build: push the integration branch and run
     `gh workflow run release.yml --ref <branch> -f dry_run=true` (GitHub builds it, nothing is deployed; `gh run watch` to follow).
3. `git merge origin/main` (the release refuses anything that is not a fast-forward of origin/main).
4. **`node scripts/release.mjs`** — GitHub builds and deploys, the laptop only pushes and waits (since 5 Dec 2026):
   - checks `gh auth status` and that origin/main is an ancestor of HEAD (fast-forward)
   - `git push origin HEAD:main`
   - `gh workflow run release.yml --ref main -f expected_sha=<HEAD>` and `gh run watch` until it ends
   - the workflow (`.github/workflows/release.yml`, ubuntu runner): checks main is still `<HEAD>` → `pnpm install --frozen-lockfile`
     (pnpm 12.21.0, Node 24) → `node scripts/tsc-ci.mjs` (tsc; the 2 known worker-type files are allowed, any other error fails)
     → `pnpm vitest run` → `pnpm build` → checks the bundle carries the commit and the tree is clean → `scripts/deploy.mjs`
     (wrangler with the repo secrets) → polls `<production.json url>/version` until it shows the commit with `dirty:false`
   - then one more `/version` check from the laptop
   - `concurrency: release-production`: a second release waits for the running one (never two deploys at once)
   - options: `--dry-run` (push + everything except the deploy), `--no-push` (release origin/main, HEAD must equal it),
     `--ci-only` (release origin/main as it is, no checks of this folder)
   - **Emergency only** (Actions down / secrets missing): `node scripts/release.mjs --local` = the old laptop path (pull --rebase →
     clean worktree → install → vitest → push → build → deploy with this machine's `wrangler login` → `/version`). Heavy: avoid.
   - `/version` stamping is unchanged: `vite.config.ts` writes `git rev-parse HEAD` + `git status` of the clean checkout.
5. Free production checks:
   - `curl …/version`
   - the key routes return 200
   - `node scripts/demo-check.mjs 1 --no-gen=blokbek,lola,ziyo` (cached audio only; expect 72/72 cached-v2)
   - `curl …/dev/credits` (spend today, by source)
6. Record it in REPORT.md (a release section) and docs/AGENTS.md (production commit, statuses), then push (docs-only, no redeploy).
- **Rollback:** fastest, no build: `pnpm wrangler rollback` (previous Cloudflare deployment; or dashboard → Workers → to2 →
  Deployments → Rollback), then check `/version`. Then fix forward: `git revert <bad commits>` and `node scripts/release.mjs`
  (an old commit is not a fast-forward of main, so the CI release won't deploy it directly). Last known good: `63ccea8`, before it `916f359`.

### 2a. One-time setup for CI releases (the owner does this; agents never see or set the values)
1. **Cloudflare API token** — dash.cloudflare.com → My Profile → API Tokens → Create Token → **Create Custom Token**:
   - Name: `to2-github-release`
   - Permissions (all **Account** level):
     - `Workers Scripts` → **Edit** — required: uploads the worker + static assets, keeps the workers.dev route
     - `D1` → **Edit** — the `DB` binding (and `wrangler d1 migrations apply --remote` if CI ever runs migrations)
     - `Workers KV Storage` → **Edit** — the `KV` binding
     - `Account Settings` → **Read** — wrangler reads the account
   - Account Resources: **Include → only the To2 account**. Zone Resources: none (we deploy to `*.workers.dev`, no custom domain).
   - Client IP filtering: leave empty (GitHub runners change IPs). TTL: optional (e.g. 6 months; renew = replace the secret).
   - Not needed: R2 (not enabled), Pages, Zone/DNS, Workers Routes, User Details, Memberships.
   - Copy the token once (it is shown only once).
2. **Account ID** — dashboard → Workers & Pages → right column "Account ID" (or `pnpm wrangler whoami`).
3. **Add the 2 repository secrets** (github.com/LinusIp/To2 → Settings → Secrets and variables → Actions → New repository secret,
   or `gh secret set CLOUDFLARE_API_TOKEN` / `gh secret set CLOUDFLARE_ACCOUNT_ID`, which ask for the value without echoing it):
   - `CLOUDFLARE_API_TOKEN` = the token
   - `CLOUDFLARE_ACCOUNT_ID` = the account id
4. The workflow must be on `main` before `gh workflow run` can start it. First run: `node scripts/release.mjs --dry-run`
   (proves install/tsc/tests/build on Linux, deploys nothing), then a real `node scripts/release.mjs`.
- App secrets (`VOICELAB_API_KEY`, `DEV_REPORTS_KEY`, …) are **not** in GitHub: they stay Worker secrets on Cloudflare
  (`pnpm wrangler secret put`), and `wrangler deploy` keeps them.

## 3. Budget, secrets and data rules
- **VoiceLab credits:**
  - Agents generate **NO** TTS unless the user gives a number for that day.
  - Always run a free dry-run first (`/api/tts?…&check=1` reports cached/credits).
  - Never mix voice models per tutor: blokbek/lola/ziyo use `lison-v2`, the 5 locked tutors `lison`.
  - Live learners do spend credits: non-demo lessons are voiced on the fly via the player's prefetch, e.g. 501 credits on 29 Nov
    from one Ziyo lesson. Caps: warning 15,000/day, hard 60,000/day (`/dev/credits`).
- **Secrets:** `VOICELAB_API_KEY`, `GEMINI_API_KEY` (NOT set → English 🔊 hidden), Cloudflare login/tokens, Android keystore + passwords.
  - Never print, log, commit or put them in client code.
  - Never set them yourself; a human runs `pnpm wrangler secret put <NAME>`.
  - `.dev.vars` is local only and git-ignored.
- **Storage:**
  - Cloudflare KV allows only 1,000 writes/day, so ALL app writes go through `src/lib/server/store.ts` → D1 `kv_store`.
  - Never add `env.KV.put`.
  - R2 isn't enabled.
- **Children's data** (`docs/pitch/legal.md`): minimal data (nickname + grade), voice never stored, no ads/trackers, parental consent
  under 16, privacy page `/maxfiylik`. Personal data must move to an Uzbek data centre for production scale.
- **Fonts and art** are self-hosted (Outfit, Nunito, Kalam, Lexend; OFL licences in `public/fonts/`), so there are no Google Fonts
  requests. Painted art goes only on the map, tower, game scenes and tutor base.
- **Downloads and new paid services** need the user's explicit OK.

## 4. How to restart the team on the new account
Start one session per active role from docs/AGENTS.md ("Suggested role"), each in its own worktree from fresh `main`.
Give each one:
- its row and "What each area is in the middle of" (for #4 / #10: check out the saved WIP branch, run the checks, then continue);
- the rules (own branch, push in small parts, no deploy, 0 credits, own mock port, report the commit).
Re-create the memory notes if the new account has none; their content is in §2–§3 above and in docs/AGENTS.md "Known traps".

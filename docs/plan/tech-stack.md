# Buddy: tech-stack plan (Gate 2 · agent A)

> Planning only: this changes no code. Base: `origin/chore/focus-core-tutor` (games removed). Written 4 Dec 2026.
> Every non-obvious claim has a source in §12 or is marked **[ASSUMPTION]**. Prices come from search-engine excerpts of the
> official pages, because the cloud session couldn't open developers.cloudflare.com, elevenlabs.io or capacitorjs.com directly.
> Re-check them before you commit money.

## Summary (10 lines)
1. **Front end:** replace vinext (beta, RSC) with **one Vite + React 19 + react-router 7 SPA**. Workers static assets serve it on the web, and Capacitor bundles it in `www/`, so the app runs offline-first and no longer loads `server.url`. All 32 pages are already client code: 18 have `"use client"` and the other 14 are thin wrappers.
2. **API:** a **Hono 4** app on **Workers Paid** ($5/month). It keeps today's `/api/*` paths, so the client hardly changes. Moved routes run inside the current Worker first (strangler pattern), then vinext is removed.
3. **Sessions:** web uses an HttpOnly cookie, the app a Bearer token, both backed by a D1 `sessions` table. Rate limits use the Workers Rate Limiting binding plus a per-learner daily AI budget in D1.
4. **Storage:** D1 holds **state only**. TTS audio and 3D/art go to **R2 behind a custom domain** (CDN-cached, immutable content-hash keys). The 66 MB of base64 audio in `kv_store` is copied out, then dual-read, then deleted.
5. ⚠️ **Trap:** today, binding R2 would make `getStoredAudio()` stop reading D1 and silently re-buy every cached line. Fix that before binding R2.
6. **AI:** keep the `STT`/`TTS`/`LLM` interfaces in `src/lib/ai/types.ts`. Add a provider registry chosen by `AI_TTS_PROVIDER` / `AI_STT_PROVIDER` / `AI_LLM_PROVIDER` and route it through **Cloudflare AI Gateway**, which supports ElevenLabs natively. Audio cache keys carry the provider, so voices never mix.
7. **Assets:** `public/` holds 77 MB, and about **70 MB of it is never loaded** (PNG masters, Blender renders, old GLBs, texture sources). Drop those, move to meshopt + WebP textures, and switch MP3 for WAV. The app bundle then fits in about 4–5 MB, with everything else on the CDN on demand.
8. **Hygiene:** pin **29 of 41** dependencies to exact lockfile versions, add Renovate with a 7-day cooldown, and add the first web CI (there is none today). Add Sentry on web, app and Worker with PII collection off.
9. **Play:** the app must target **API 36** (required since 31 Aug 2026), which means **Capacitor 6 → 8**. It must also meet the Families policy, the in-app flag for AI output (already built) and a conservative Data safety form.
10. **Cost at 100k DAU:** infrastructure is about **$0.5k/month**. Live AI is **$16k–$120k/month**, depending on spoken barge-ins and their TTS cache hit rate. So pre-voice every scripted line once (about $0.3–0.5k one-time) and cap live voice per learner.

---

## 0. Where we are (measured on this branch)

| Fact | Value | Where |
|---|---|---|
| Framework | vinext 1.4.6 (Next App Router on Vite 8.3.0, RSC), React 19.3.1, `@cloudflare/vite-plugin` 2.0.0-beta | `package.json`, `pnpm-lock.yaml`, `vite.config.ts` |
| Pages | 32 `page.tsx`: 18 `"use client"`, 14 server wrappers that only read `params` and render a client component | `src/app/**/page.tsx` |
| Next APIs in use | `next/navigation` ×34 files, `next/link` ×24, `next/server` `after()` ×1 (TTS) | grep |
| API routes | 24 under `/api`, 3 under `/dev`, plus `/version` | `src/app/api/**/route.ts` |
| Floating deps | **29 of 41** use `latest`, `beta`, `^` or `~` (incl. react, vinext, typescript, tailwind) | `package.json` |
| `public/` | **77 MB**. Never loaded: `characters/*.png` 37.5 MB (WebP twins exist), `characters/blender` 15.7 MB, `characters/3d` 5.4 MB, `models/*.glb` 4.8 MB, `models/tripo/*.jpg` 3.2 MB, `art/crane.glb` 0.38 MB (games) | `du`; `TutorPortrait.tsx` serves `.webp` with a `.png` fallback; only `models/tripo/<id>.glb` is loaded |
| Storage | All writes go to D1 `kv_store`, because KV allows 1,000 writes/day on the free plan. TTS is stored as base64 µ-law WAV, about 66 MB. D1 hit its 500 MB free cap on 3 Dec | `src/lib/server/store.ts`, `REPORT.md` |
| R2 | Not enabled (account error 10042). The code already has an `env.AUDIO` branch | `cloudflare.config.ts`, `src/lib/ai/audioCache.ts` |
| AI | VoiceLab STT/TTS/LLM (`aisha-gemma-4`); Gemini TTS for English 🔊 in `src/lib/english/say.ts`; `MOCK_AI=1` mode | `src/lib/ai/` |
| Android | Capacitor **6.2.0**, minSdk 22, target 34, loads the live site through `server.url` | `mobile/` |
| CI | Android APK only. **No web CI** (no tsc, vitest or e2e on PRs) | `.github/workflows/android.yml` |
| Tests | 79 vitest files; 11 Playwright specs (mock, Pixel 7 viewport) | `src/**/*.test.ts`, `e2e/` |
| Deploy | Only `scripts/release.mjs` (clean worktree → vitest → build → `deploy.mjs` → poll `/version`) | unchanged by this plan |

---

## 1. Front end: vinext → Vite + React SPA with react-router, bundled in Capacitor

**Recommendation: do it.** Build one static `dist/` and ship it twice: Workers static assets on the web (SPA fallback), and
Capacitor `webDir` in the app.

**Why**
- **Offline and Play review:** the app is a WebView pointed at a URL. With no internet it shows an error page, and Google treats
  website wrappers as "webview spam" (Minimum Functionality) [S-play-webview]. A bundled SPA opens instantly, works
  offline for downloaded lessons, and is clearly an app.
- **No benefit from RSC:** every screen is a client component. The 14 server pages only unwrap `params` (e.g.
  `lesson/[skillId]/page.tsx` calls `demoScriptFor()` from `src/data/lessons`, which is under 316 KB and can be a lazy client chunk).
- **Risk:** vinext, `@vitejs/plugin-rsc`, `react-server-dom-webpack`, `cf@beta` and `@cloudflare/vite-plugin@beta` are all
  pre-release, and they make up 5 of the 29 floating deps. The SPA removes all five.
- **A simpler Worker:** it becomes API-only, so no RSC render competes for CPU with TTS and the D1 reads.

**Cost and trade-offs:** no SSR, which only mattered for the landing page and `/maxfiylik` (prerender those two as static HTML
in the build). Changes to the app shell need a store release, but content (lessons, audio, models) comes from the CDN through a
manifest, so most updates don't. **No over-the-air JS updates in phase 1** [ASSUMPTION: Play permits JS in a WebView, but we
keep to the simplest reading of the policy].

**Stack:** Vite 8.3.0, `@vitejs/plugin-react`, react-router 7 in *library/data* mode (`createBrowserRouter`, `lazy:` per route;
not framework mode, which brings its own SSR build). Keep zustand, motion, three, mathjs, @xyflow/react and Tailwind 4.

**Mechanical part:** add `src/lib/router.ts`, a shim that exports `Link`, `useRouter`, `usePathname`, `useSearchParams` and
`useParams` with the Next signatures, built on react-router. A codemod then rewrites the 58 `next/*` imports. Layout
`metadata` moves to `index.html` plus a `useTitle()` hook, and `"use client"` becomes a no-op.

### Route-by-route migration

"Client" means the screen moves into the SPA. The API column is what it calls, all served by Hono (§2). **Offline** marks what
must work with no network.

| Route(s) | Today | In the SPA | API | Offline |
|---|---|---|---|---|
| `/` (Splash/Welcome) | server wrapper → `Start` | client; prerendered HTML shell | `GET /api/user` | ✅ cached user |
| `/onboarding` | server wrapper | client | `POST /api/user` (creates guest + token) | ❌ needs a first sync |
| `/diagnostic` | client | client; question generators are already local | `POST /api/diagnostic` | ⚠️ queue answers, score on sync |
| `/home`, `/map`, `/towns`, `/town/:id`, `/tower/:section`, `/roadmap`, `/fan/:subjectId` | mixed | client; skill graph bundled (`src/data`) | `GET /api/roadmap`, `GET/POST /api/town`, `GET /api/progress` | ✅ last response cached |
| `/lesson`, `/lesson/:skillId` | server (`demoScriptFor`) | client: the scripted lesson is a **lazy JSON chunk**; non-scripted skills stream steps | `POST /api/tutor` (SSE), `POST /api/lesson`, audio from the CDN | ✅ downloaded lessons (audio + script) |
| `/practice`, `/practice/:skillId`, `/review` | mixed | client; mathjs check locally for instant feedback; **the server re-checks** before XP/mastery | `GET /api/practice`, `POST /api/answer`, `GET /api/review`, `POST /api/review/answer` | ✅ answers queued (`POST /api/sync`) |
| `/profile`, `/progress`, `/rewards`, `/settings`, `/qulaylik`, `/all-done` | client | client | `GET/PATCH /api/progress`, `/api/progress/*`, `/api/achievements` | ✅ read-only cache |
| `/tutors`, `/tutors/ask` | client | client | `PATCH /api/user`, `POST /api/tutor`, `POST /api/stt` | ❌ (voice needs network; typed text queues) |
| `/parent`, `/teacher` | client | client (lazy chunk) | `/api/parent/{pin,unlock,lock,summary}` | ❌ |
| `/maxfiylik` | server wrapper | **static prerendered page** (Play needs a public privacy-policy URL) | — | ✅ |
| `/games/*` | redirect | `<Navigate to="/home">` | — | — |
| `/dev/*` pages | dev tools | only when `import.meta.env.DEV`; never in the app bundle | — | — |
| `/version` | route | `GET /api/version` + `build.json` bundled in the app | — | — |

**Done when:** all 11 e2e specs pass against the SPA in mock mode, at 390×844, with the same screenshots as vinext
(`scripts/v2-compare.mjs`).

---

## 2. API: Hono on Cloudflare Workers Paid

**Recommendation:** Hono 4.x (v5 is still a prerelease [S-hono]) on **Workers Paid**. Paid costs $5/month and includes 10M
requests and 30M CPU-ms [S-workers]. It ends the free plan's 10 ms CPU limit that caused the random 1102 errors on audio
(`store.ts` comment) and the KV write cap (unlimited on Paid, 1M/month included [S-kv]).

**Migration (strangler):** in the existing Worker entry, `app.route("/api", api)` goes first and everything else falls through
to vinext. Move one route group per PR: ops → progress → learning → parent → AI. When §1 lands, delete vinext and serve
`dist/` with `assets.not_found_handling = "single-page-application"`. `after()` in `/api/tts` becomes
`c.executionCtx.waitUntil()`. Route logic stays in `src/lib/**`; only the HTTP glue moves to `src/server/routes/*.ts`.

### Endpoints (paths kept)

| Group | Endpoints | Notes |
|---|---|---|
| Session/user | `POST /api/user` (new guest → `{token}` + cookie), `GET/PATCH/DELETE /api/user` | DELETE = "Hisobni yangidan boshlash", which deletes everything |
| Learning | `POST /api/diagnostic`, `GET /api/roadmap`, `GET/POST /api/town`, `POST /api/lesson`, `GET /api/practice`, `POST /api/answer`, `GET /api/review`, `POST /api/review/answer` | answers always server-checked (mathjs) |
| Progress | `GET/PATCH /api/progress`, `POST /api/progress/time`, `POST /api/progress/goal-shown`, `GET/POST /api/achievements` | |
| **New** | `POST /api/sync` (batch of queued offline events, idempotent by client event id), `GET /api/manifest` (asset + lesson-audio manifest), `POST /api/parent/link` (§6) | `sync` uses one `DB.batch()` to save writes |
| AI | `POST /api/tutor` (SSE), `POST /api/stt`, `GET /api/tts` (cache hit → **302 to the CDN URL**; miss → generate, store, 302), `GET /api/english/say` | all metered (§2 rate limits) |
| Parent | `/api/parent/{pin,unlock,lock,summary}` | PBKDF2 PIN + lockout already exist |
| Safety | `POST /api/report` ("Flag a bad AI answer") | required by Play (§7) |
| Ops | `GET /api/health`, `GET /api/version`; `/admin/{credits,answers,reports,migrate}` | **Cloudflare Access** in front of `/admin/*` instead of today's secret-key 404 [ASSUMPTION: the Access free tier is enough for the team] |

**Middleware order:** request id → Sentry → CORS (allow the web origin plus `https://localhost`, Capacitor's `androidScheme:
https`) → session → `@hono/zod-validator` → rate limit → handler → error handler (Uzbek message, no stack trace).

### Auth and sessions
- **Token:** 32 random bytes, sent as the `to2_sid` HttpOnly `SameSite=Lax` cookie on the web, and as
  `Authorization: Bearer` in the app (stored with `@capacitor/preferences`). The app needs a token because a cookie from
  `https://localhost` to the API origin is cross-site.
- **D1 table** `sessions(token_hash PK, user_id, kind web|app, created_at, last_seen_day, expires_at)`. It stores `sha256(token)`,
  never the token. `last_seen_day` is written at most once a day, to save writes.
- **Migration:** on a miss, fall back to the old `kv_store` `sess:<sid>` row and upsert it into `sessions` (lazy, no downtime).

### Rate limits

| Layer | What | Values (start) |
|---|---|---|
| Workers Rate Limiting binding [S-ratelimit] | burst per `user_id` or IP. Counters are **per location**, which is fine for abuse control | tutor 20/min · stt 20/min · tts-generate 60/min · report 5/min · pin 10/min · new guest 10/min/IP |
| D1 `ai_usage(user_id, day, stt_sec, llm_calls, tts_chars)` | **daily budget per learner**, checked before any provider call | free plan: 5 spoken barge-ins/day, then typed answers only [ASSUMPTION: product decision] |
| `credits_log` global caps (exist) | the whole app's daily spend | keep 15k warning / 60k hard cap, per provider |
| AI Gateway rate limit | last line of defence at the provider | returns 429 (§4) |

This replaces today's in-memory per-isolate `rateLimit()`, which every isolate counts separately.

---

## 3. Data: D1 for state, R2 for audio and 3D/art

### D1 (state only)
- **Keep:** `users`, `skill_mastery`, `attempts`, `lessons`, `roadmaps`, `ai_reports`, `progress_profile`, `daily_activity`,
  `achievements`, `parent_pins`, `review_items`, `answer_log`, `credits_log`. **Add:** `sessions`, `ai_usage`, `sync_events`
  (idempotency ids, 7-day TTL).
- **`kv_store` keeps only small, expiring JSON caches** (LLM lesson/answer caches, diagnostic state). Add a **Cron Trigger**
  that deletes expired rows daily: today, expired rows are only ignored on read and never removed.
- **Limits that matter at scale:** 10 GB maximum per database on Paid (cannot be raised), 2 MB per row [S-d1-limits].
  - Raw `attempts` + `answer_log` at 100k DAU: about 30 rows × 250 B × 100k ≈ **0.75 GB/day** [ASSUMPTION], so one database fills in under two weeks.
  - **Policy:** D1 keeps the aggregates (mastery, daily activity, review items) plus 14 days of raw attempts. Older raw events go
    as daily NDJSON to R2 `events/`, or to Workers Analytics Engine.
  - Keep all SQL in `src/lib/server/repo.ts`, so D1 can be sharded per user, or personal tables moved to an Uzbek
    data centre (§7), without touching the routes.
- `drizzle/0003_drop_games.sql` stays unapplied until the owner's OK (Gate 1 rule).

### R2: buckets, keys, caching
One bucket, `buddy-media`, served on a **custom domain** (e.g. `media.<domain>`; R2 is cached by the CDN only behind a custom
domain, not on `r2.dev` [S-r2-public]). Storage costs $0.015/GB-month, Class A $4.50/M, Class B $0.36/M, egress free [S-r2].

| Prefix / key | What | Cache-Control |
|---|---|---|
| `tts/<sha256 hex>` | **migrated rows, same key as today** (`audioKey()` = sha256(voiceId+text), plus the clip keys), µ-law WAV as stored | `public, max-age=31536000, immutable` |
| `tts/v2/<provider>/<voiceId>/<model>/<sha256(normText·speed·emotion·format)>.mp3` | new generations (MP3 mono 32 kbps; about 4 KB/s versus 32 KB/s for today's expanded WAV) | immutable |
| `tts/v2/…/<same>.env.json` | lip-sync envelope sidecar (today a separate `kv_store` text row) | immutable |
| `assets/<kind>/<name>.<hash8>.<ext>` | e.g. `assets/models/tutor-lola.3f9a1c2e.glb`, `assets/portraits/lola_wave_half.<h>.webp`, `assets/audio/greet-lola.<h>.mp3` | immutable |
| `manifests/assets.json`, `manifests/lessons/<lessonId>.<tutor>.json` | name → hashed URL; per-lesson list of audio URLs for prefetch or "download for offline" | `public, max-age=300, stale-while-revalidate=86400` |
| `masters/…` | PNG/Blender/texture sources moved out of `public/` (never served) | private |
| `events/<yyyy-mm-dd>/…` | archived raw answer events (above) | private |

Also set: a bucket CORS rule allowing GET from the web origin and `https://localhost` (three.js loaders and `fetch` for
WebAudio need it), and a Cache Rule so `.glb` and `.json` are cached, not only the default file types [S-r2-public].

### Migrating the `kv_store` audio rows (about 66 MB) without spending credits
0. **Owner:** enable R2 (code 10042 earlier) and upgrade to Workers Paid.
1. **Code first.** `getStoredAudio()` returns `null` on an R2 miss once `env.AUDIO` exists, and `persistCached()` /
   `deleteCached()` act only on R2. Binding R2 today would therefore make every D1-cached line look missing and get re-bought.
   Change all three to **R2 → D1 fallback** (with a background copy into R2 on a D1 hit), plus unit tests. Ship that.
2. **Bind** `AUDIO` (writes now go to R2, reads fall back to D1).
3. **Backfill, off production.** `wrangler d1 export to2 --remote --table kv_store` → a local Node script decodes the
   `b64:` rows for keys `tts/%` and their envelope keys → uploads to the same keys over the R2 S3 API with `Content-Type`
   (`audio/wav`) and `x-amz-meta-sha256`. It is idempotent (skips existing objects) and only reads D1.
4. **Verify:** row count equals object count, the byte totals match, 20 random checksums agree, and
   `node scripts/demo-check.mjs 1 --no-gen=…` still reports 72/72 cached.
5. **Dual-read for 14 days.** Log D1-fallback hits (Analytics Engine counter) until they stay at 0.
6. **Delete** the audio rows from D1 in batches of 500 (`DELETE … WHERE key IN (…)`) and confirm the size in
   `wrangler d1 info`. Rollback is possible at every step before this one, because the rows stay untouched.
7. **Later, a separate step:** transcode the lesson lines to MP3 under `tts/v2/…` keys (offline, with ffmpeg). The client gets
   their URLs from the lesson manifest.

---

## 4. AI: VoiceLab now, ElevenLabs later, through AI Gateway

**Recommendation:** keep the three interfaces and make the provider **pure configuration**. ElevenLabs is a native AI Gateway
provider, TTS included [S-aig-11]. VoiceLab isn't, and Custom Providers only cover OpenAI-compatible APIs [S-aig-custom]. So
VoiceLab's **LLM** (OpenAI-compatible `/v1/chat/completions`) can go through the gateway, while VoiceLab STT/TTS stay direct
calls, logged by our `credits_log`. Don't use the Universal Endpoint, which is deprecated [S-aig-universal].

### Interfaces (extend `src/lib/ai/types.ts`; additive, the existing callers keep working)
```ts
export type Provider = "voicelab" | "elevenlabs" | "gemini" | "mock";
export interface VoiceRef { provider: Provider; voiceId: string; model: string }      // resolved from the character config
export interface TTSOut { audio: ArrayBuffer; mime: string; provider: Provider; model: string;
  alignment?: { chars: string[]; startMs: number[]; endMs: number[] } }               // ElevenLabs timestamps → word-synced chalk
export interface TTS { synthesize(text: string, voice: VoiceRef, opts?: { speed?: number; format?: "mp3_22050_32" | "wav" }): Promise<TTSOut> }
export interface STT { transcribe(audio: ArrayBuffer, mime: string, opts?: { lang?: string }): Promise<{ text: string }> }
export interface LLM { complete(m: Msg[], o?: LlmOpts): Promise<string>; stream(m: Msg[], o?: LlmOpts): AsyncIterable<string> }
export interface LlmOpts { maxTokens?: number; temperature?: number; json?: boolean }
```
- `getAI(env)` in `src/lib/ai/index.ts` becomes a registry: `{ voicelab: {stt,tts,llm}, elevenlabs: {stt,tts}, gemini: {tts}, mock }`.
- New files: `src/lib/ai/elevenlabs/{tts,stt}.ts`. Move `src/lib/english/say.ts` (Gemini) to `src/lib/ai/gemini/tts.ts`, so English
  🔊 uses the same adapter, cache and meter.
- A shared **contract test** runs every adapter against recorded fixtures. CI makes no live calls.

### Config keys that do the switch

| Key | Kind | Example | Effect |
|---|---|---|---|
| `AI_TTS_PROVIDER` | var | `voicelab` → `elevenlabs` | which TTS adapter |
| `AI_STT_PROVIDER` | var | `voicelab` → `elevenlabs` | which STT adapter (ElevenLabs Scribe supports Uzbek [S-11-stt-uz]) |
| `AI_LLM_PROVIDER` | var | `voicelab` | LLM stays VoiceLab until we test another model on Uzbek |
| `VOICE_IDS` | var (JSON) | `{"voicelab":{"lola":"voice_…"},"elevenlabs":{"lola":"…"}}` | per-provider voices (today it's flat) |
| `TTS_MODEL` | var (JSON) | `{"voicelab":{"lola":"lison-v2"},"elevenlabs":"eleven_multilingual_v2"}` | model per provider and tutor; keeps the "one model per tutor" rule |
| `AI_GATEWAY_ID`, `CF_ACCOUNT_ID` | var | `buddy` | base URL `https://gateway.ai.cloudflare.com/v1/<acct>/<gw>/<provider>`; empty = direct |
| `CF_AIG_TOKEN` | secret | — | `cf-aig-authorization` for an authenticated gateway |
| `ELEVENLABS_API_KEY`, `VOICELAB_API_KEY`, `GEMINI_API_KEY` | secret | — | set by a human with `wrangler secret put` only |
| `MOCK_AI` | var | `1` | unchanged: no network calls |

**Switch procedure (no mixed voices):**
1. Because keys include the provider (§3), old and new audio never collide.
2. **Warm up first:** voice every scripted line under ElevenLabs (budgeted, dry run first) while production still says `voicelab`.
3. Flip `AI_TTS_PROVIDER`, without a deploy if it's a dashboard var.
4. Roll back by flipping it back.
5. **No automatic cross-provider TTS fallback:** it would change a tutor's voice mid-lesson. On a failure, show captions only
   (today's 204 path).
6. LLM fallback between models is fine.

**Open points:**
- Which ElevenLabs TTS model speaks good Uzbek is **unverified**. A marketing page exists, but no model is named
  [S-11-tts-uz]. Test before you fund it.
- VoiceLab has no public price list; it bills per character against a prepaid balance [S-voicelab]. TODO(team): get prices.
- Children's voice data would go to a US processor. You need a DPA, and should check whether a zero-retention mode is
  available on our plan. TODO(team) + lawyer (§7).

---

## 5. Shrinking assets below about 5 MB in the app bundle

Rule: **the bundle holds what the first session needs** (shell, the three playable tutors, UI art, fonts). Everything else
comes from `media.<domain>` on demand and stays cached after that.

| Files (today) | Size | Action | After | Where |
|---|---|---|---|---|
| `public/characters/*.png` (153) | 37.5 MB | delete from `public/` (WebP twins exist; Android WebView supports WebP); drop the `<source>`/PNG fallback in `TutorPortrait.tsx`; masters → R2 `masters/` | 0 | — |
| `public/characters/blender/`, `public/characters/3d/` | 15.7 + 5.4 MB | never loaded (the manifest reads top-level files only) → R2 `masters/` | 0 | — |
| `public/models/*.glb` (8, not `tripo/`) | 4.8 MB | never loaded → R2 `masters/` | 0 | — |
| `public/models/tripo/*.jpg` | 3.2 MB | texture sources, never loaded → `masters/` | 0 | — |
| `public/art/crane.glb` | 0.38 MB | games removed, unreferenced → delete | 0 | — |
| `public/models/tripo/{blokbek,lola,ziyo}.glb` | 0.92 MB (Draco) | `gltf-transform` → **meshopt** + `EXT_texture_webp` textures at ≤1024 px [S-gltf] | ≈0.5 MB [ASSUMPTION] | bundle |
| `public/draco/*` | 0.75 MB | replace DRACOLoader with `MeshoptDecoder` (a few tens of KB). **No KTX2:** the Basis transcoder (several hundred KB of wasm) would cost more than it saves on three small models [ASSUMPTION] | ≈0.03 MB | bundle |
| `public/characters/*.webp` (153: 8 tutors × poses × 3 frames) | 3.0 MB | bundle the 3 playable tutors' `half` + `face` frames; the rest, locked tutors and `full` poses lazy | ≈0.6 MB bundled [ASSUMPTION] | bundle + CDN |
| `public/audio/greetings/*.wav` (8) | 1.8 MB | MP3 32 kbps mono; bundle the 3 playable | ≈0.06 MB | bundle |
| `public/ui/*` | 1.4 MB | keep; town paintings lazy per screen | ≈0.9 MB | bundle + CDN |
| `public/art/{tower-kasrlar,tutor-base,world-map}.webp` | 0.3 MB | keep | 0.3 MB | bundle |
| `public/fonts/*` | 0.2 MB | keep, subset to Latin | 0.15 MB | bundle |
| JS (three, React, app) | ? (measure) | route-level `lazy()`; three.js only in lesson/tutor chunks; KaTeX only where used | ≈1.5 MB [ASSUMPTION] | bundle |
| Lesson audio | (R2) | never bundled; "download this lesson" stores its manifest URLs in Cache Storage | — | CDN |
| **Total bundled** | 77 MB | | **≈4–4.5 MB** | |

- **Guard:** `scripts/size-guard.mjs` in CI fails if `dist/` exceeds 5 MB or a file exceeds 500 KB without an allowlist entry.
- **AVIF** would save more on portraits, but test it on old WebViews first; it's optional.

---

## 6. Dependency pinning, Sentry, and auth for kids

### Pinning and update policy
- **Pin now:** set every dependency to the exact version in `pnpm-lock.yaml`. For example `react`/`react-dom` 19.3.1,
  `typescript` 7.0.2, `tailwindcss`/`@tailwindcss/postcss` 4.3.5, `vite` 8.3.0 (already), `vitest` 5.1.0, `zod` 4.6.7,
  `wrangler` 4.163.0, `three` 0.180.0 (already), `vinext` 1.4.6 (until it's removed).
- **Also pin:** `"packageManager": "pnpm@<exact>"` (today just `"pnpm"`), `engines.node` plus `.nvmrc` (Node 22, needed by
  Capacitor 8 [S-cap8]), and `save-exact=true` in `.npmrc`.
- **Renovate** (GitHub app):
  - weekly grouped PRs for patches and minors, with `minimumReleaseAge: "7 days"`;
  - majors in their own PR, reviewed once a month;
  - security advisories at once.
  - A PR merges only with CI green.
- **Fixed groups:**
  - `@sentry/capacitor` needs an exact `@sentry/react` sibling (v4.0.0 pins 10.43.0) [S-sentry-cap];
  - the `@capacitor/*` packages move together;
  - three.js and `@types/three` move together.
- **No `latest`, `beta` or `*` in `package.json`.** CI enforces it with a one-line check.

### Sentry (web, Capacitor and Worker)
- **Packages:**
  - app and web: `@sentry/capacitor` + `@sentry/react`, on the versions the Capacitor SDK pins (it's not yet confirmed that v11
    of the JS SDK works with Capacitor [S-sentry-v11]);
  - Worker: `@sentry/cloudflare` `withSentry` [S-sentry-cf].
- **Kids' settings:**
  - `sendDefaultPii: false`, and set the v11 `dataCollection` explicitly (v11 collects everything when it's unset)
    [S-sentry-v11];
  - no Session Replay;
  - `beforeSend` drops query strings (`/api/tts?text=…`), request bodies and typed questions;
  - `tracesSampleRate: 0.05`;
  - EU data region [ASSUMPTION: closer to the UZ-law position than US].
- **Plan:** Developer (free, 5k errors/month) to start; Team at $26/month for 50k errors [S-sentry-price].
- **Data safety:** declare "Crash logs" and "Diagnostics" (§7).

### Auth for kids (guest-first, parent link)
- **Child:**
  - anonymous guest with a nickname and grade only; no email, phone, photo, social login or birthdate (the grade stands in for age);
  - token per device (§2).
- **New device / reinstall:** a **recovery code** (8 characters, also shown as a QR code) appears only behind the parent PIN.
  Entering it on the new device moves the `user_id` to a new session.
- **Parent link (optional, needed for paid plans and verifiable consent):**
  - an adult signs in with an email or phone OTP **on the parent side only**;
  - `POST /api/parent/link` binds the child's `user_id` to the parent account via a code typed on the child's device;
  - the parent can see the summary, export the data and delete it.
- **Deletion:** in-app ("Hisobni yangidan boshlash" deletes everything) plus a public web page for deletion requests, which
  Play asks for when an app creates accounts [ASSUMPTION: verify for guest-only accounts].

---

## 7. Play Store

**Platform:**
- Since **31 Aug 2026** new apps and updates must target **API 36** [S-play-target]. Capacitor 8 targets compileSdk/targetSdk 36
  with minSdk 24 and needs Node 22 [S-cap8].
- So: Capacitor 6 → 7 → 8 (`npx cap migrate`, one major at a time), then update the CI Java/Node versions.
- Upload an **AAB** with Play App Signing, and finalise the appId first (it can't change later; the HANDOFF P5 decision).
- **Closed testing:** new personal developer accounts must run a closed test with ≥12 testers for 14 days before production
  [ASSUMPTION: verify for our account type].

**Designed for Families** (the target audience is 10–15, so the app is child-directed) [S-play-families-ids][S-play-families-ads]:
- **Ads:** none, and no ads SDKs. Keep it that way.
- **Identifiers:**
  - don't transmit AAID, serials, MAC, SSID, IMEI or IMSI;
  - don't request the phone number;
  - remove the AD_ID permission explicitly in the manifest (`tools:node="remove"`).
- **SDKs:**
  - only Sentry (crash reporting) and Capacitor core and plugins;
  - check that each SDK version is acceptable for Families [ASSUMPTION: Sentry isn't an ads SDK, so self-certification may not apply].
- **Permissions:** `RECORD_AUDIO` is requested at runtime only when the mic is tapped, with an Uzbek explanation. No location.
- **Chat:** since 26 Aug 2026, anonymous-chat apps may not target children [S-play-families-ads]. "Ask the tutor" is an AI tutor,
  not chat between users. Say so in the listing and the app-content answers.
- **Teacher Approved:** don't plan on it. Uzbek is very likely not a supported language (unverified) [S-play-teacher].

**AI-generated content policy:**
- Requirement: an **in-app way to report or flag offensive AI output without leaving the app**, covering text and voice
  [S-play-ai]. The "Xabar berish" (Flag a bad AI answer) button with `POST /api/report` already does this.
- Also:
  - keep `src/lib/ai/safety.ts` filters + the system prompt;
  - review `/admin/reports` weekly;
  - mention the AI tutor and the reporting in the listing.

**Data safety form (conservative answers):**
Sending data off the device counts as "collected". Ephemeral processing must still be declared, but it isn't shown on the
listing [S-play-datasafety].

| Data type | Collected | Shared | Ephemeral | Required | Purpose |
|---|---|---|---|---|---|
| Personal info → Name (the **nickname**) | yes | no | no | yes | App functionality |
| App activity → App interactions (answers, progress, XP) | yes | no | no | yes | App functionality, personalisation (learning path) |
| App activity → Other user-generated content (typed questions, AI reports) | yes | no | no | no | App functionality, safety |
| Audio → **Voice or sound recordings** [S-play-audio] | yes (sent for transcription) | no (VoiceLab/ElevenLabs are **service providers**) | **yes** (never stored) | no (typing works) | App functionality |
| App info and performance → Crash logs, Diagnostics (Sentry) | yes | no | no | yes | Analytics (stability) |
| Device or other IDs (random app/session id) | yes | no | no | yes | App functionality, fraud prevention |
| Location, contacts, photos, financial, health | no | — | — | — | — |

Other answers: encrypted in transit = **yes**; users can request deletion = **yes** (in-app + web URL); no data sold.

**Uzbekistan personal-data law** (see `docs/pitch/legal.md`):
- ZRU-547 Art. 27¹ (2021) required local storage of citizens' personal data. A March 2026 amendment reportedly narrows mandatory
  localisation to biometric and genetic (and telecom) data, and allows other processing abroad under conditions. These are press
  sources, not the enacted text.
- **This plan's position, same as legal.md:**
  - store no biometrics (voice is transcribed and dropped);
  - minimal data;
  - keep all personal SQL behind `repo.ts`, so the personal tables (`users`, `skill_mastery`, `attempts`, `sessions`, parent
    links) can move to an Uzbek data centre without client changes;
  - non-personal content (lesson audio, models, scripts) stays on Cloudflare.
- TODO(team): a lawyer confirms the enacted text, registration duties, and whether a child's learning record or a voice clip
  sent to a foreign processor needs more. Get DPAs with VoiceLab, ElevenLabs and Sentry.

---

## 8. Cost model at 100k DAU

All figures are monthly (30 days). Prices from §12; **every usage number is an [ASSUMPTION]** until we have real analytics.
Formulas are given so the owner can plug in their own numbers.

### Inputs

| Symbol | Meaning | Value | Basis |
|---|---|---|---|
| `D` | daily active learners | 100,000 | target |
| `L` | lessons per learner per day | 1.0 | [ASSUMPTION] |
| `Rq` | Worker requests per learner per day (audio served from the CDN, not the Worker) | 60 | [ASSUMPTION] |
| `cpu` | average CPU per request | 4 ms | [ASSUMPTION] |
| `Wr` | D1 rows written per learner per day, indexes included | 150 | [ASSUMPTION] (20 answers × ~6 rows + progress) |
| `Rr` | D1 rows read per learner per day | 3,000 | [ASSUMPTION] |
| `chars_lesson` | spoken characters per scripted lesson | 2,230 | **measured:** 10,040 credits ÷ 3 tutors ÷ 1.5 credits/char (REPORT.md, 2 Dec) |
| `N_les`, `T` | scripted lessons × tutors to voice | 300 × 8 | [ASSUMPTION] |
| `B` | spoken barge-ins (questions) per lesson | 1.5 | [ASSUMPTION] |
| `c_ans` | characters per spoken answer | 250 (cap: 150) | [ASSUMPTION] |
| `h_ans` | TTS cache hit rate on answers (normalised question per skill step) | 10% (with tuning: 40%) | [ASSUMPTION] |
| `u`, `h_dyn` | share of non-scripted lessons, and their cache hit rate per (skill, tutor) | 20%, 90% | [ASSUMPTION] |
| `s_stt` | seconds of audio per question | 6 s | [ASSUMPTION] |
| `tok_in`, `tok_out` | LLM tokens per barge-in | 2,500 / 400 | [ASSUMPTION] |
| `p_in`, `p_out` | LLM price per 1M tokens (VoiceLab: no public price) | $0.30 / $1.20 | **[ASSUMPTION]**, TODO(team) |
| `p_tts` | TTS price per character (ElevenLabs) | Multilingual $0.10/1k · Flash $0.05/1k | [S-11-price] |
| `p_stt` | STT price per hour (Scribe) | $0.20 | [S-11-price] |

### Infrastructure

| Item | Formula | Result |
|---|---|---|
| Workers requests | `5 + max(0, D·Rq·30/1e6 − 10)·0.30` = 5 + (180 − 10)·0.30 | **$56** |
| Workers CPU | `max(0, D·Rq·30·cpu/1e6 − 30)·0.02` = (720 − 30)·0.02 | **$14** |
| D1 writes | `max(0, D·Wr·30/1e6 − 50)·1.00` = (450 − 50)·1.00 | **$400** |
| D1 reads | `max(0, D·Rr·30/1e6 − 25,000)·0.001` → 9,000 M < 25,000 M included | **$0** |
| D1 storage | `max(0, GB − 5)·0.75`, held at ≈8 GB by the 14-day raw retention (§3) | **$2** (the pricing page conflicts with $0.20/GB elsewhere [S-d1]) |
| R2 storage | audio `N_les·T·36 lines·24 KB` ≈ 2.1 GB + assets 0.2 GB → `2.3·0.015` | **$0.03** |
| R2 Class A (new objects) | ≈6M live clips/month → `(6 − 1)·4.50` | **$23** |
| R2 Class B | `lines served·(1 − CDN hit)` = 108M·5% = 5.4M < 10M free | **$0** |
| AI Gateway | core free; about 24M logged requests/month → disable logs or sample (new gateways follow Workers Logs pricing [S-aig-price]) | **≈$0–5** [ASSUMPTION] |
| Sentry | Team | **$26** |
| **Infrastructure total** | | **≈ $520/month** (D1 writes ≈ 77%) → batch writes through `/api/sync` and keep raw events out of D1 |

### AI per lesson
- One-time pre-voicing of all scripted lessons: `N_les·T·chars_lesson·p_tts` = 300·8·2,230·$0.0001 = **$535**
  (Multilingual) or **$268** (Flash). The **marginal** cost of scripted lines per lesson is then ≈ 0.
- Live cost per lesson:
  `C = B·( s_stt/3600·p_stt + tok_in·p_in + tok_out·p_out + (1 − h_ans)·c_ans·p_tts ) + u·(1 − h_dyn)·chars_lesson·p_tts`

| Scenario | STT | LLM | TTS per barge-in | per lesson | **per month (`D·L·30·C`)** |
|---|---|---|---|---|---|
| Today's behaviour, Multilingual, `h_ans` 10% | $0.00033 | $0.00123 | $0.0225 | $0.0406 | **≈ $122k** |
| Flash, `h_ans` 10% | 0.00033 | 0.00123 | 0.01125 | $0.0215 | **≈ $64k** |
| Flash, answers capped to 150 chars, `h_ans` 40% | 0.00033 | 0.00123 | 0.0045 | $0.0113 | **≈ $34k** |
| As above + 3 spoken barge-ins/day free cap (`B` ≈ 0.5 effective) | | | | $0.0053 | **≈ $16k** |

**Takeaways:**
- Live TTS on barge-ins costs about 30–230× the infrastructure. Pre-voice everything that's scripted, cap the length of spoken
  answers, cache answers per (skill, step, normalised question), and meter per learner (§2).
- At about $0.15–$1.20 of AI per DAU per month, the free tier must be capped, and Premium (the B2 model in
  `docs/pitch/business.md`) has to cover the rest.
- TODO(team): replace `p_in`/`p_out` and the VoiceLab per-character price with real quotes.

---

## 9. Tests: unit, e2e, devices, CI

| Level | Tooling | What | Runs |
|---|---|---|---|
| Unit | vitest (79 files today) | learning logic, board, safety, prosody, audio compaction **+ new:** adapter contract tests (fixtures), the R2→D1 fallback (§3 step 1), rate-limit/budget maths, router shim | every PR |
| API | vitest + `@cloudflare/vitest-pool-workers` (Miniflare D1/R2) + Hono `app.request()` | every endpoint: zod 400s, auth, 429s, idempotent `/api/sync`, 302 on a TTS hit | every PR |
| E2E | Playwright, 11 specs (mock, 390×844) + axe | the full learner flow, barge-in, practice, reports, tab bar, a11y; runs against `vite preview` + `wrangler dev` on its **own port, mock, no `.dev.vars`** | every PR (known flakes: 1 retry in CI, tracked) |
| Size/perf | `size-guard.mjs`; `scripts/perf-lesson.mjs` with 4× CPU throttle | bundle ≤ 5 MB; lesson ≥ 50 fps throttled [ASSUMPTION threshold] | PR (size), nightly (perf) |
| Android build | Gradle in GitHub Actions | debug APK on PR; signed **AAB** on tag | PR / tag |
| Android smoke | emulator (`reactivecircus/android-emulator-runner`) + `adb` + Playwright `_android` (experimental) | app opens offline, onboarding, a captions-only downloaded lesson, the mic permission prompt, the back button | nightly + before release |
| Real devices | Firebase Test Lab Robo (spot runs) [ASSUMPTION: the free quota is enough] + a manual checklist on 1 mid-range and 1 low-end Android, sound on, voice-first on | real audio, WebView version, heat and fps | before each store release |
| Production | `demo-check.mjs` (cached only), `/api/version`, key routes 200 | after each release (already in HANDOFF) | release |

**CI** (new `.github/workflows/web.yml`):
- Order: pinned-deps check → `pnpm install --frozen-lockfile` → `tsc` → vitest → build → size guard → e2e (mock) →
  `pnpm audit --prod` (fails on high).
- **No live AI and no deploy in CI.** Deploys stay with `scripts/release.mjs`, run by the orchestrator with the owner's OK.

---

## 10. Phased roadmap (small shippable steps; each needs its own gate)

| Phase | Step | Ships | Risk / rollback |
|---|---|---|---|
| **P0: hygiene** (no behaviour change) | 0a pin deps + `packageManager` + `.nvmrc` · 0b `web.yml` CI · 0c move the about 70 MB of unreferenced assets to `masters/` (outside `public/`) · 0d fix the `getStoredAudio`/`persistCached`/`deleteCached` R2→D1 fallback + tests | 4 small PRs | none; revert a PR |
| **P1: platform** (owner actions) | Workers Paid; enable R2 + custom domain; create an AI Gateway (logs off) | config | cost +$5/month |
| **P2: storage** | bind `AUDIO` → offline backfill → verify → 14-day dual-read → delete D1 audio rows; `kv_store` cleanup cron; `sessions` table | D1 shrinks by about 66 MB | rows kept until the last step |
| **P3: API** | Hono in the current Worker; move route groups one PR at a time; Rate Limiting binding + `ai_usage`; `/admin` behind Access; Sentry on the Worker | same URLs | per-group revert |
| **P4: SPA** | router shim + codemod; SPA built next to vinext on a preview URL; e2e parity; switch the web to the SPA; delete vinext/RSC deps | web on the SPA | keep the last vinext commit for rollback |
| **P5: app** | Capacitor 6→7→8, SDK 36, bundled `dist/` (drop `server.url`), Bearer sessions, offline lesson download, meshopt/WebP/MP3 pipeline + size guard, Sentry Capacitor, haptics/back button | AAB to internal testing | previous APK stays installed |
| **P6: AI switch** | provider registry + ElevenLabs adapters (mock/fixtures only) → owner budget → Uzbek A/B listening test → warm-up → flip `AI_TTS_PROVIDER` | config flip | flip back |
| **P7: store** | final appId, listing, Data safety, Families, AI declaration, closed test (≥12 testers × 14 days) → production | Play release | staged rollout 10% → 100% |

## 11. Top-5 actions (in order)
1. **Fix the R2 read path before anything touches R2** (`src/lib/ai/audioCache.ts`: R2 → D1 fallback in `getStoredAudio`,
   `persistCached` and `deleteCached`). Otherwise enabling R2 silently re-buys every cached line.
2. **Owner: upgrade to Workers Paid and enable R2** (with a custom domain). Then migrate the 66 MB of `kv_store` audio with the
   offline, read-only backfill in §3.
3. **Pin the 29 floating dependencies to exact versions and add web CI** (tsc, vitest, build, e2e in mock mode, size guard). No
   PR merges without it.
4. **Move the about 70 MB of unreferenced art out of `public/`** and start the asset pipeline (meshopt, WebP, MP3), so the app
   bundle reaches about 4–5 MB. This is a prerequisite for bundling the SPA in Capacitor.
5. **Decide the SPA + Capacitor 8 / API 36 track** (P4–P5) and the appId. API 36 is already mandatory for any Play upload.
   In parallel, **get real VoiceLab and ElevenLabs Uzbek prices and a voice test**, because live TTS drives the cost (§8).

---

## 12. Sources
Collected 4 Dec 2026 by a research sub-agent from search-engine excerpts of these official pages; the pages themselves could not
be opened from the cloud session. "Unverified" means the agent couldn't confirm the value.
- [S-workers] Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/ ($5/month; 10M requests + 30M CPU-ms; $0.30/M requests; $0.02/M CPU-ms)
- [S-d1] D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/ (25B reads, 50M writes included; $0.001/M reads, $1.00/M writes; 5 GB included, $0.75/GB-month, while https://cloudflare.com/pricing/ shows $0.20)
- [S-d1-limits] D1 limits: https://developers.cloudflare.com/d1/platform/limits/ (10 GB per DB on Paid, 500 MB on Free, 2 MB per row); 50 MB query-result cap from 4 Nov 2026: https://developers.cloudflare.com/changelog/post/2026-10-30-query-result-size-limit/
- [S-r2] R2 pricing: https://developers.cloudflare.com/r2/pricing/ ($0.015/GB-month; Class A $4.50/M; Class B $0.36/M; free 10 GB / 1M A / 10M B; no egress fees)
- [S-r2-public] R2 public buckets: https://developers.cloudflare.com/r2/buckets/public-buckets/ (CDN cache only on a custom domain; `r2.dev` uncached; Cache Rules for other file types)
- [S-kv] KV limits and pricing: https://developers.cloudflare.com/kv/platform/limits · https://developers.cloudflare.com/kv/platform/pricing (Free 1,000 writes/day; Paid 1M/month included, then $5/M)
- [S-ratelimit] Rate Limiting binding: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ (GA 2025-09-19; per-location counters; period 10 or 60 s)
- [S-aig-price] AI Gateway pricing and limits: https://developers.cloudflare.com/ai-gateway/reference/pricing · …/reference/limits (core free; logs 100k Free / 10M per gateway Paid; Workers Logs pricing for gateways created after 24 Sep 2026)
- [S-aig-11] AI Gateway ElevenLabs: https://developers.cloudflare.com/ai-gateway/providers/elevenlabs/
- [S-aig-custom] Custom providers (OpenAI-compatible): https://developers.cloudflare.com/ai-gateway/configuration/custom-providers
- [S-aig-universal] Universal endpoint (deprecated): https://developers.cloudflare.com/ai-gateway/usage/universal/
- [S-11-price] ElevenLabs API pricing: https://elevenlabs.io/pricing/api (TTS Flash/Turbo $0.05/1k chars, Multilingual v2/v3 $0.10/1k; Scribe $0.20/h. Third-party reports of lower prices are unverified)
- [S-11-stt-uz] ElevenLabs Uzbek STT: https://elevenlabs.io/speech-to-text/uzbek (conflicting error rates quoted)
- [S-11-tts-uz] ElevenLabs Uzbek TTS page: https://elevenlabs.io/text-to-speech/uzbek (doesn't name a model: **test it**)
- [S-voicelab] VoiceLab/Aisha API docs: https://aisha.group/uz/api-documentation/text-to-speech (per-character prepaid billing; no public prices)
- [S-play-target] Target API: https://developer.android.com/google/play/requirements/target-sdk (API 36 for new apps and updates from 31 Aug 2026)
- [S-play-families-ids] Families device identifiers: https://support.google.com/googleplay/android-developer/answer/11043825
- [S-play-families-ads] Families ads, neutral age screen, anonymous chat: https://support.google.com/googleplay/android-developer/answer/12918983
- [S-play-teacher] Teacher Approved: https://support.google.com/googleplay/android-developer/answer/10075896
- [S-play-ai] AI-generated content: https://support.google.com/googleplay/android-developer/answer/13985936 · …/answer/14094294
- [S-play-datasafety] Data safety: https://support.google.com/googleplay/android-developer/answer/10787469
- [S-play-audio] Data types: https://developer.android.com/privacy-and-security/declare-data-use
- [S-play-webview] Webview spam / Minimum Functionality: https://android-developers.googleblog.com/2020/10/developer-tips-and-guides-common-policy.html (2020; the current wording is unverified)
- [S-cap8] Capacitor 8: https://capacitorjs.com/docs/updating/8-0 · https://capacitorjs.com/docs/v8/main/reference/support-policy (Node 22+, SDK 36, minSdk 24; JDK version unverified)
- [S-sentry-cap] Sentry Capacitor: https://docs.sentry.io/platforms/javascript/guides/capacitor/migration/v2-to-v3 · https://cdn.jsdelivr.net/npm/@sentry/capacitor@4.0.0/package.json
- [S-sentry-v11] Sentry JS v11: https://sentry.io/changelog/javascript-sdk-v11/
- [S-sentry-cf] Sentry Cloudflare: https://docs.sentry.io/platforms/javascript/guides/cloudflare/install/wrangler/
- [S-sentry-price] Sentry pricing: https://sentry.io/pricing (Developer free 5k errors; Team $26/month, 50k errors; via third-party excerpts)
- [S-hono] Hono releases: https://releasebot.io/updates/hono (v4.13.x; v5 prerelease; unverified against npm)
- [S-gltf] gltf-transform CLI: https://www.npmjs.com/package/@gltf-transform/cli · three.js GLTFLoader (`setMeshoptDecoder`, `setKTX2Loader`): https://threejs.org/docs/pages/GLTFLoader.html
- Repo facts: `REPORT.md` (D1 incident 3 Dec, credits per lesson 2 Dec), `docs/HANDOFF.md`, `docs/pitch/legal.md`, and the files named in §0.

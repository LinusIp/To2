# W5 (wave 1) — audio cache: R2 → D1 fallback

Branch `fix/audio-r2-read` (from `chore/focus-core-tutor` @ `1e7e99d`). Files: `src/lib/ai/audioCache.ts`, `src/lib/ai/audioCache.test.ts`.

## Bug
`docs/plan/tech-stack.md` §3 "Trap": in `audioCache.ts`, once `env.AUDIO` (R2) is bound, `getStoredAudio()` read only R2,
`persistCached()` checked only `R2.head`, and `deleteCached()` deleted only from R2. All ~66 MB of already-paid TTS audio is
in D1 `kv_store` (base64). So binding R2 would make every cached line look missing → bought again from VoiceLab.

## Fix
| Path | Before (R2 bound) | Now |
|---|---|---|
| `getStoredAudio` (read; also behind `getCachedAudio`) | R2 only | R2 first; on miss or R2 error → D1 (then old KV, as `store.ts` does). A D1 hit is copied into R2 (best effort, try/catch, never fails the request; same key, bytes and mime as stored). The D1 row is left untouched. |
| `persistCached` (exists + make permanent) | `R2.head` only | true if in R2; else the existing D1 path (clear expiry). An old KV-only entry is copied into R2 when bound (else D1, unchanged). Text values (lip-sync envelopes) never touch R2, as before. |
| `deleteCached` | R2 only | R2 (when bound) **and** D1, each best effort |
| `putCachedAudio` (write) | R2 | unchanged: R2 when bound, else D1 (60-day TTL, or none with `keep`) |

No R2 bound (production today): behaviour is unchanged except `deleteCached`, which already used D1 only in that case.
No KV writes, no `wrangler.jsonc` change, no new dependency.

## Tests — `src/lib/ai/audioCache.test.ts` (17, fake R2 bucket + fake D1 store via `vi.mock("@/lib/server/store")`)
R2 hit (D1 not read) · R2 miss → D1 hit + copy into R2 · copy failure still serves · R2 read error → D1 · both miss → null ·
no R2 → D1 only · `getCachedAudio` serves a D1 compact row with R2 bound · exists via R2 / via D1 only / R2 head error / neither ·
envelopes skip R2 · delete from both · delete with no R2 · write path unchanged (R2 only; D1 TTL vs keep).
8 of them fail against the old code.

## Checks (cloud session, `.dev.vars` = `MOCK_AI=1`, not committed)
- `pnpm install --frozen-lockfile` ✅ · `pnpm cf-typegen` ✅
- `pnpm typecheck` ✅
- `pnpm vitest run` ✅ 80 files, 1075 passed, 1 skipped
- `pnpm build` ✅

## Open issues (outside this file's ownership)
1. `src/lib/server/exists.ts` `cachedExists()` (used by `/api/tts?check=1`) checks D1 + KV only. After R2 is bound, audio
   **written only to R2** reports `cached: false` on `check=1` (the demo-check script would then count it as missing; it would
   not re-buy on a normal request, because `getCachedAudio` finds it). Add an R2 `head` there before binding R2.
2. The copy-on-D1-hit is awaited (one R2 PUT, once per key) on the request path; the route could move it to `after()` if
   latency matters. A D1 row with a TTL becomes a non-expiring R2 object (R2 has no TTL here); fine for the migration plan.
3. `putCachedAudio` with R2 bound does not fall back to D1 if the R2 write fails (unchanged, reported as `stored: false`).
4. Keys removed via `deleteCached` now cost one D1 DELETE each even when R2 is bound (rare: clip cleanup only).

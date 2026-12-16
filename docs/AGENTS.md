# Agents on Buddy (app name in code: Ilmobod · repo/worker: to2)

Snapshot **2026-11-30**, written by To2-Orchestrator v2 right before the user moves to a **new Claude account**.
**None of the sessions below carry over.** A new account starts with fresh sessions and no memory of these chats. This file plus
`docs/HANDOFF.md` (priorities, release process, rules) are the whole context; read both before doing anything.

- **Production:** https://to2.locallabs-io.workers.dev, live commit **`4cd5a05`** (16 Dec, a finger tap on the talk button no longer cancels listening; rollback `cde30c6`. Before it `cde30c6`, 16 Dec, visits are recorded per day; rollback `ad182da`. Before it `ad182da`, 16 Dec, the first voice press no longer ends in «eshitmadi»; rollback `be22c15`. Before it `be22c15`, 16 Dec, a lesson link gives a new visitor a guest profile; rollback `a558ce6`. Before it `a558ce6`, 16 Dec, /ingliz: the English ad's one-tap link; rollback `9697a8b`. Before it `9697a8b`, 15 Dec, finished lessons are recorded again; rollback `a90a975`. Before it `a90a975`, no sign-in step for new learners inside Instagram; rollback `c9de986`. Before it `c9de986`, Instagram's browser: the sign-in screen offers the phone's browser instead of Google; rollback `1bd25a0`. Before it `1bd25a0`, first testers' fixes: opening video removed, subject step first, new learners start in grade 5, the tutor waits for «Tayyorman!», Dunyo tour, hand-written expr-eval lesson (fully voiced 15 Dec, 93 lines); rollback `26016c8`. 12 Dec: 6 pronunciation drills voiced, daily cap 100k; 5 English lessons voiced b5882cc; smoother English lessons 7af3e24; 11 Dec: English rework c2d1e5d; installable web app + owner's icon, install card on Dunyo; Lilita One wordmark + tab icon, new-classroom loading backdrop; 3-tap first run + Google-only sign-in on buddyapp.uz; 10 Dec: also at https://buddyapp.uz, scroll fix, Android bars, alive picker with hi-res tutors; 9 Dec: Buddy v5 redesign + opening video + voice-asking fix, accounts shipped but off; rollback `6e5eb84` / `ec990ce`. Before it, 8 Dec: English speaking section with speaking-buddy, voice on the 6 First steps units only, their main lines pre-voiced; phone cutoff fix `3d2f089`; before it `0ce8e86` board drawing in every lesson; rollback `0ce8e86`). Releases run on GitHub Actions (`node scripts/release.mjs`). Migration `0003_drop_games` applied 5 Dec.
- **main:** `origin/main` = production + docs (this handoff). Nothing on main is waiting to deploy.
- **Repo:** github.com/LinusIp/To2 · **machine:** the user's Windows PC, `C:\Users\Progress service\Desktop\To2`.

## Sessions (old account, for history: they stop existing after the move)

The **suggested role** column is how to recreate the team with fresh sessions on the new account: one session per row with work left.

| # | Old title | Suggested role on the new account | Last branch / worktree | Status at handoff |
|---|---|---|---|---|
| 1 | To2-Orchestrator v2 · release | **Orchestrator** (merges, tests, releases, writes this file) | `claude/to2-integration-release-3ff198` · `.claude/worktrees/to2-integration-release-3ff198` | handing off |
| 2 | To2-Orchestrator v1 (retired) | — | main checkout | retired |
| 3 | To2-Core · original build (retired) | — (it deployed in the past; never let a session like it deploy again) | main checkout | retired |
| 4 | To2-Tutor · animation | **3D tutor + lesson** (TutorCanvas, TutorHero, animator, lesson player, practice) | `feat/tutor-embed` · `.claude/worktrees/feat+tutor-embed` | ⏸ **WIP `12e0ede`**: createTutor API, stopped at its 5-hour limit, saved by the orchestrator, **not reviewed** |
| 5 | To2-UI · design system & brand | **UI / design system** (tokens, AppShell + tab bar, Home, topics, picker, profile, Qulaylik, brand) | `fix/tab-darslar` · `.claude/worktrees/ui-polish-kids-game-79ea75` | ✅ idle, all merged |
| 6 | To2-Roadmap · planner (duplicate) | — | — | archive |
| 7 | To2-Roadmap · towns & mind map | **Learning path** (towns, mind map, path engine, topic tower) | `feat/v2-tower` · `Desktop/To2-v2-tower` (outside .claude/worktrees) | ✅ idle, tower merged |
| 8 | To2-Subjects · physics & engine | subjects / tutor prompts (only if new subjects come) | `feat/subjects-2` | ✅ done (18 Nov) |
| 9 | To2-Subjects · English course | English course (only if needed) | `feat/languages` | ✅ done (18 Nov) |
| 10 | ~~To2-Games · arena & careers~~ | **Retired 4 Dec 2026:** the games were removed (chore/focus-core-tutor) | — | — |
| 11 | To2-Access · inclusive mode | **Accessibility** (inclusive mode, voice commands, text scale, typed board, a11y review of new screens) | `feat/typed-board` | ✅ idle |
| 12 | To2-Pitch · story & docs | pitch docs (only if needed) | `docs/pitch-numbers` | ✅ done |
| 13 | To2-Ops · chat restore | — | — | done |
| 14 | To2-3D · tutor re-export | 3D / Blender (only with Blender + its MCP server running) | `fix/3d-reexport` | ✅ done (tutors ~30k tris, AgX portraits) |

### What each active area is in the middle of

**#4 → 3D tutor embed (`feat/tutor-embed`, WIP `12e0ede` on top of `da0bf47`)**
- Goal: `createTutor(scene, id, opts?) → Promise<{ root: Object3D, update(dt, input), dispose() }>`. World units, feet at y = 0, no lights
  of its own (the host scene owns them), casts and receives shadows, same GLB/Draco/animator/fallbacks as TutorCanvas.
  TutorCanvas and TutorHero should be refactored onto it, so there's ONE code path.
- State: new `src/components/characters/tutor3d.ts` + `tutor3d.test.ts`; edits in TutorCanvas.tsx, glbTutor.ts, voxel.ts; a REPORT
  section; `docs/screenshots/tutor-embed/`. **Not tested.**
- Next: finish, run vitest/tsc/build/e2e, check that a lesson looks and behaves exactly as before (screenshot before/after), push, and
  hand the API to the games agent.

**#10 → 3D Blok minorasi (`feat/blok-3d`, WIP `df73df7` + `bdc44fb` on top of `da0bf47`)**
- Full spec in `docs/HANDOFF.md` §2. Files: `src/components/games/tower3d/{Tower3D.tsx,layout.ts,scene.ts}`, screenshots in
  `docs/screenshots/blok-3d/`.
- Decisions already made:
  - ONE canvas: the tutor is mounted into the game scene with #4's `createTutor`. Until that lands, use TutorCanvas as a temporary
    overlay behind an adapter. Don't release a 2-canvas version without an fps comparison.
  - The learner's own tutor, not always Lola (the user was told; it's a one-line switch if they want Lola always).
  - A climbing crane whose mast extends as the tower grows. The hook in `crane.glb` is far below a 10-floor tower; keep the spec's hook
    point as the cable anchor relative to the mast top.
- Next: finish the scene, motion, UX fixes and perf → switch to createTutor → checks → 390×844 shots of a right answer, a wrong answer
  and the goal.

## Open items (no owner yet)
1. **3D Blok minorasi** (#10) + **tutor embed** (#4): above, priority 2 in HANDOFF.md.
2. **Native feel + Duolingo-style UX**: priority 3 in HANDOFF.md (not started).
3. **Play Store prep**: Capacitor 6.2 → 8, compile/target SDK 34 → 36, signing, store listing. Priority 4 (not started).
4. **Buddy name + final appId**: the app still says **Ilmobod** (`src/config/brand.ts`), appId `uz.to2.app`, the hoodie art says
   "[To2]". The user wants **Buddy**. The appId must be final BEFORE the first Play Store upload (it can't change later). Priority 5.
5. **AI report button**: requested by the user; spec not written yet. Ask the user what it reports (a wrong AI answer? a bug? to
   whom?). Priority 6.
6. Small gaps:
   - Qulaylik has no "Iliq" (warm) colour setting.
   - Every section uses `tower-kasrlar.webp` until more tower art is painted.
   - Lesson stops show "6 daqiqa · +40 XP" as constants.
   - English 🔊 is off until `GEMINI_API_KEY` is set.
   - Real-phone checks (mid-range Android + iPhone, sound on, voice-first on) have never been done.

## Known traps (read before you touch anything)
- **Your main checkout `Desktop\To2` is stale** (at `6e6a352`, 18 Nov) and full of untracked files:
  - `video/` (98 MB of Buddy demo videos)
  - `public/art/` (originals + `crane.glb`)
  - `public/ui/town-*` and `tools/blender/town_*.py`
  - `buddy-pitch-deck.pdf`
  Don't `git clean` it, and don't release from it without `git pull` first. Better: work and release from a worktree on fresh `main`.
- **Two worktrees still have local build noise** (`public/draco/*`, `src/config/character{Models,Renders}.json`, `.claude/launch.json`).
  The build regenerates these; they were left out of the WIP commits on purpose.
- **`scripts/release.mjs` starts with `git pull --rebase`.** If your branch has merge commits not on `origin/main`, the rebase replays
  them and fails. Always merge `origin/main` into your branch, push `HEAD:main` as a fast-forward, THEN run the release.
- **Never reuse port 5173** for tests: that's the main checkout's dev server, which has the REAL VoiceLab key. Run your own dev server
  on another port, in a folder with no `.dev.vars` (mock mode, 0 credits).
- **`e2e/a11y.spec.ts` can't load in `.claude/worktrees/*`** (`@axe-core/playwright` isn't in the shared node_modules). Agents run the
  other specs by name; the orchestrator runs a11y from its own worktree.
- **Known e2e flakes** (rerun before calling them failures):
  - `flow` "quit mid-quiz" (Playwright reads a response body after navigation)
  - `answers` "bug 2"
  - `stream` #3
  - the first tests hitting a cold dev server (ECONNREFUSED)
  The two unit flakes (blink test, bytes perf test) were fixed on 28–29 Nov.
- **Fresh dev servers** redirect `/home` to onboarding until a guest exists. In scripts use `POST /api/user` (see
  `scripts/v2-compare.mjs`).
- **Screenshot timing:** the first capture of a page in the background preview pane can show a faded or empty frame, so re-capture before
  calling it a bug.
- **Usage limits:** agents hit their 5-hour limit mid-task several times. Tell every agent to push in small parts.

## File ownership (one owner per file; ask the orchestrator before crossing)
| Area | Owner role | Files |
|---|---|---|
| Tokens, fonts, AppShell/tab bar, brand | UI | `src/app/globals.css` (tokens), `src/components/ui/AppShell.tsx`, `src/config/brand.ts`, `src/app/{home,fan,tutors,profile,qulaylik,onboarding,settings}/`, `src/components/v2/` |
| 3D tutor + lesson | Tutor | `src/components/characters/{TutorCanvas,TutorHero,glbTutor,voxel,tutor3d}.ts(x)`, `characters/anim/`, `src/components/lesson/`, `src/app/practice/`, `Board.tsx`, `ClassroomStage.tsx` |
| ~~Games~~ | — | **Removed 4 Dec 2026** (chore/focus-core-tutor); only `src/app/games/[[...rest]]` remains, a redirect to /home |
| Path + tower | Learning path | `src/app/{tower,town,towns,map,roadmap}/`, `src/components/{tower,town,roadmap}/`, `src/lib/learning/` |
| Accessibility | Access | `src/lib/a11y/`, `src/components/a11y/`, `docs/INCLUSIVE.md`, the a11y blocks in `globals.css` |
| Shared/hot | ask first | `LessonPlayer.tsx`, `src/i18n/uz.ts` (add keys in your own block), `src/lib/audio/player.ts`, `REPORT.md` (append only) |

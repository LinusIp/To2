# Interfaces — agreed contracts between To2- agents

Owner: the orchestrator. Agents read this before they start. They never change a contract on their own; they ask the
orchestrator, who updates this file. **Base for Phase B:** the integration branch `claude/start-3e8a21` (from `5722631`
on). It contains Phase A (To2-tokens), `feat/blok-3d` (incl. `feat/tutor-embed`) and `feat/ai-report`.

Source of truth for the look: **Mockup v2 only** (`docs/mockups/v2/*.png` + README). Don't use a newer mockup. What still
differs is listed in `docs/screenshots/v2/MISMATCHES-baseline.md`, with the user's decisions at its bottom.

---

## 1. Design tokens (Phase A, To2-tokens)
- **One source, two forms:** CSS variables in `@theme static` in `src/app/globals.css`, and the typed export
  `src/config/tokens.ts`. The vitest `src/config/tokens.test.ts` fails if they differ, or if a `.v2-*` class holds a raw hex.
- **Groups:**
  - `color` (paper, ink, card, line, cta / cta-pressed, gold, tan, navy…, block-{blue,orange,green,red}(+edge),
    hint-tip / hint-soft (+ink), success / success-soft, soft-wrong / soft-wrong-bg, bus-red)
  - `font` (body, head, chalk)
  - `text` (display … caption, label, pill, btn, main, choice): `--text-*`, so the inclusive text scale applies
  - `weight`, `typeScale` (= the `t-*` utilities)
  - `space` (gutter 16, stack 12, section 24, tap 44, tap-lg 56, cta 60, tile 64)
  - `radius` (sm 20, md 24, lg 30, tile 18, main 22, panel 34, pill)
  - `press` (3 / 4 / 5 px)
  - `shadow`
  - `motion`
- **In screens:** Tailwind classes generated from the tokens (`bg-paper`, `text-ink`, `rounded-lg`, `p-gutter`…),
  `var(--…)`, or `tokenVar.*` from TS.
- **Not allowed in screens:** raw hex/rgb colours, px font sizes, or new shadows.
- **One exception, flat SVG illustration art:** art-only colours may sit in ONE named const palette at the top of the art
  file (e.g. `const ART = {...} as const` in `PracticePicture.tsx`). Colours that have a token use the token.
- **Games scene colours:** they live in the `game-*` block at the end of `@theme` / `gameColor` in `tokens.ts`
  (owner: To2-ui-ux/games).
- **Approved additions to the primitives** (To2-tokens, after the gate): Pill `tone="red"|"green"`, `Switch`,
  `SegmentedControl`, `BackspaceIcon`, `RoundButton` (48 px round white icon button, which ExitButton wraps), sky tokens
  `sky` `#d6e8fd` / `sky-soft` `#eaf3fd` / `sky-hill` `#c4e0f6`, no glow under `.btn-primary` / `.btn-green`, and lighter
  answer-block colours (blue `#3b82f6`, orange `#e0721a`, green `#2e9a4c`, red `#e5533f`).
- **Extra Phase B ownership:** `src/config/towers.ts` and `e2e/tower.spec.ts` belong to To2-ui-ux/learn.
- **Wrong answers are never red:** use `soft-wrong` (tan). Red exists only as an answer-block colour and for the Qizil
  avtobus button.

## 2. Primitives (`src/components/ui`, Phase A)
Every interactive primitive has a ≥ 44 px target, an ink focus ring and press-in, and no motion under reduced motion or calm mode.

| Component | Key props |
|---|---|
| `MainButton` (the ONE green CTA per screen) | `tone="green"\|"red"`, `block`, `icon`, `href` |
| `GhostButton` | `block`, `icon`, `href` |
| `ChoiceTile` | `variant="block"\|"card"`, `index` 0–3, `state="idle"\|"selected"\|"right"\|"wrong"`, `disabled`, `showKey`, `selectable` |
| `ChoiceTiles` | `count`, `onPick`, `disabled`, `label`, `cols` (keys 1–4 pick) |
| `Card` / `LinkCard` | `tone="white"\|"line"\|"navy"` (+ `CardHeader`, `IconTile`) |
| `Pill` (info only) | `icon`, `tone="default"\|"warm"` |
| `Hint` | `tone="tip"\|"soft"\|"plain"`, `icon`, `live` |
| `ExitButton` (✕, 48 px) | `href` or `onClick`, `label`, `ring="ink"\|"gold"`, `testId` |
| `ProgressBar` | `value`, `max`, `segments`, `tone`, `label` (required), `height` |
| `BottomSheet` (alias `Sheet`) | `open`, `onClose`, `title`, `description`, `footer` (focus trap, Esc, backdrop) |
| icons | `src/components/ui/icons.tsx` is the one icon set (`games/icons.tsx` re-exports it) |

Living gallery: `/dev/ui` (dev only). **Missing a primitive or a state? Ask the orchestrator.** Don't build a local copy;
the orchestrator decides who adds it to `src/components/ui`.

## 3. App shell and navigation
- `TabShell` is mounted ONCE in `src/app/layout.tsx`. `shellFor(path)` in `src/components/ui/shellRoutes.ts` picks the
  chrome per route (tab bar / sidebar only / none; navy on `/games`).
- **Pages never wrap themselves in `AppShell`** (it's a no-op kept for old branches). To change a route's chrome, ask the
  orchestrator: `shellRoutes.ts` has one owner.
- Navigation is client-side only: `next/link` or `useRouter`, and `navigateInApp()` (`src/lib/client/navigate.ts`) outside
  React. No plain `<a href>` to app routes and no `window.location` assignment.
- Bottom padding for the tab bar is `--tabbar-h`, applied by the shell. Pages add no padding of their own for it.
- `e2e/tabbar.spec.ts` proves the bar is the same DOM node across all 5 tabs, with 0 page loads. It must keep passing.

## 4. Strings
- `src/i18n/uz.ts` / `uz-ui.ts`: each agent adds keys **only in its own block** (e.g. `ui.home.*`, `ui.practice.*`).
- Uzbek o‘/g‘ use the typographic `‘` in NEW visible strings (baseline item S2). Don't mass-rewrite existing strings, ids or
  test selectors.

## 5. 3D: tutor and Blok minorasi (owned by the tutor / blok-3d sessions, not by Phase B)
- `createTutor(scene, id, opts?) → Promise<{ root, update(dt, input), dispose() }>` in
  `src/components/characters/tutor3d.ts`: world units, feet at y = 0, no lights of its own.
- `Tower3D` (`src/components/games/tower3d/Tower3D.tsx`), props `{ characterId, calm, blocks }`. Handle:
  `hang(show)`, `land(m)`, `fall()`, `celebrate()`, `showAll()`, `setBlocks(blocks)`, `topOnScreen()`, `cheer()`,
  `point()`, `wave()`. Game rules stay in `TowerGame.tsx`; scene code holds no rules.

## 6. Phase B file ownership (one owner per file)
| Run | Screens | Owns | Must NOT edit |
|---|---|---|---|
| **To2-ui-ux/home** | 1 Welcome, 2 Home + shared S1–S3 (tab-bar label colours, CTA shadow) | `src/app/page.tsx`, `src/components/landing/*`, `src/app/home/*`, `src/components/home/*`, `src/components/v2/TopicArt.tsx`, `src/components/roadmap/IslandMap.tsx`, the tab-bar CSS block in globals.css | everything else |
| **To2-ui-ux/learn** | 3 topics, 4 topic tower, 5 lesson (bottom panel only) | `src/app/fan/*`, `src/app/towns/*`, `src/app/tower/*`, `src/components/tower/*`, `src/app/lesson/*`, `src/components/lesson/{LessonPlayer,MicButton,ClassroomStage,QuizThinker}.tsx` | `src/components/characters/*`, `src/components/board/*`, `src/lib/audio/*`, `AnswerInput.tsx`, `src/components/report/*` |
| **To2-ui-ux/practice** | 6 practice | `src/app/practice/*`, `src/components/practice/*`, `src/components/lesson/AnswerInput.tsx` (also used by lesson + diagnostic: keep its API compatible) | lesson files |
| **To2-ui-ux/games** | 7 hub, 9 bus, 9a memory, 9b speed, 10 mission | `src/app/games/{page.tsx,bus,memory,speed,mission}`, `src/components/games/*` **except** `TowerGame.tsx` and `tower3d/*`; `GameKit.tsx` (shared with the tower: keep it working) | `TowerGame.tsx`, `tower3d/*`, `src/app/games/tower/*`, `QuizThinker.tsx` |
| **To2-ui-ux/profile** | 11 tutor picker, 12 profile, 13 Qulaylik | `src/app/{tutors,profile,qulaylik,settings,progress,rewards}/*`; presentation only in `src/components/characters/TutorPicker.tsx` (also used by `/onboarding`) and `src/components/a11y/QulaylikPanel.tsx` (approved 30 Nov) | `TutorHero.tsx`, `TutorPortrait`, `tutor3d`, `glbTutor`, `src/lib/a11y/*` (ask) |

- Shared, orchestrator only: `globals.css` outside your own block, `tokens.ts`, `src/components/ui/*`, `shellRoutes.ts`,
  `layout.tsx`, `REPORT.md` (append only).
- Each run commits as `To2-ui-ux/<group>: …` on its own worktree branch and reports to the orchestrator. Never push to main,
  never deploy.

## 7. Test rules for every agent
- Run your own mock dev server on your own port, in a folder with no `.dev.vars`. Ports: home 5191 · learn 5192 · practice 5193 ·
  games 5194 · profile 5195 · qa 5196. Never use 5173.
- 0 VoiceLab credits.
- Checks: `./node_modules/.bin/tsc --noEmit` (`pnpm tsc` may try a pre-install), `pnpm vitest run`, `pnpm build`,
  `E2E_BASE=http://localhost:<port> pnpm e2e <specs>` (skip `a11y.spec.ts` in worktrees; the orchestrator runs it).
- Screenshots: `node scripts/v2-compare.mjs http://localhost:<port> <outDir> --only=<ids>`.

---

# v4 sessions (from 1 Dec 2026)
The v4 contracts are in **`docs/interfaces-v4.md`** (tokens/primitives §1–1b, tutor runtime §2, ClassroomStage §3, lesson script §4,
runner §5). Each dedicated session writes any cross-session need or decision in its own section below. Never edit another
session's section; ask in yours, and the owner answers there.

| Session | Branch | Owns |
|---|---|---|
| To2-ui-ux: v4 screens | `feat/v4-ui` | tokens, `src/components/ui/**`, TabShell, `/dev/ui`, every screen except the lesson stage and the games |
| To2-scene: ClassroomStage | `feat/classroom-stage` | `src/components/stage/**`, `src/components/board/**`, `/dev/stage`, the lesson screens (LessonIntro…LessonRight, LessonExit) on the stage |
| To2-scene-animation: natural tutor | `feat/tutor-animation` | `src/lib/tutor/**`, `/dev/tutor`, `docs/recordings/tutor-anim/` |
| To2-games: hub + race | `feat/games-v4` | `src/app/games/**`, `src/components/games/**`, `src/lib/games/**` |
| To2-learning-content: lesson scripts | `feat/lesson-scripts` | `src/lib/lesson/script.ts`, `src/data/lessons/**` |
| To2-ai-tutor: lesson runner | `feat/lesson-runner` | `src/lib/lesson/runner.ts` (+ tests), `/api/tutor` script output, `src/lib/ai/**` |
| To2-progress: v4 data | `feat/progress-v4` | `src/db/**` + `drizzle/**` migrations, `src/lib/progress/**`, the progress APIs (`src/app/api/{goal,streak,achievements,parent,review}/**`) |

Board coordinates: the board engine uses a 1000×625 flat board (CLAUDE.md §5). The user's brief says 1000×620. To2-scene and
To2-learning-content agree on one value here, and To2-scene records it.

## To2-ui-ux: v4 screens
Branch `feat/v4-ui`. Built: every canvas screen except the lesson stage (LessonIntro…LessonRight, LessonExit) and the
games. Components + props: `docs/interfaces-v4.md` §1b.

**Routes.** `/` Splash → Welcome (new) or `/home` (returning) · `/onboarding?s=tutor|grade|placement|test|goal|reminder|profile|ready`
· `/home` Main · `/fan/<subject>` Subject (+ Locked sheet) · `/tower/<unit>` Path · `/practice/<skill>` Flow/Q…Streak (+ Fail)
· `/review` · `/tutors` · `/tutors/ask` · `/profile` · `/rewards` Achievements · `/settings` · `/parent` PIN → dashboard ·
`/all-done` · `/diagnostic` (re-check, same placement test) · `/dev/screens?s=Loading|Report|Offline|AIError|AllDone|Update`.

**For To2-scene (lesson screens):** please show `<LessonLoading tutorId progress?>` while the stage loads (the mockup's
Loading), open `<ReportSheet>` from the lesson's flag (the mockup's Report), and `<AIErrorScreen>` when STT hears nothing.
All in `src/components/screens/`. The practice + Path pages link into `/lesson/<skill>` as before.

**For To2-scene, one line touched in your file:** `src/components/lesson/LessonPlayer.tsx:174`, the lesson chip `text-cta` → `text-success-ink` (v4 green on success-soft is 4.31:1 at 12 px; a11y.spec failed). Keep it when you rework the lesson chrome.

**For To2-games:** `/all-done` and the Main card send the learner to `/games` when today's plan is done.

**Stubs for To2-progress: v4 data (`feat/progress-v4`)** — all in `src/lib/client/progress.ts`, device-local
(localStorage `to2-pref:*`), no server tables or APIs. Screens import only these names; To2-progress says below (in its
section) which `src/lib/progress/client.ts` function replaces each one, and the bodies here then forward to it.
```ts
// types
type GoalId = "light" | "medium" | "serious" | "intense";
const GOALS: { id: GoalId; minutes: number; xp: number }[];           // 5/10 · 10/20 · 15/30 · 20/50
interface Reminder { on: boolean; time: string /* "19:00" */ }
const AVATAR_COLORS: readonly ["brand", "success", "purple", "orange", "teal"]; type AvatarColor = (typeof AVATAR_COLORS)[number];
type AchievementId = "fiery" | "scholar" | "builder" | "sharp" | "fast" | "traveller";
interface Achievement { id: AchievementId; value: number; goal: number }
interface ReviewItem { skillId: string; q: string; given: string; answer: string; at: number }

// daily goal                                    used by: OnbGoal, Main ring, practice end, GoalDone, AllDone
goalOf(id: string): { id: GoalId; minutes: number; xp: number };
getDailyGoal(): GoalId;
setDailyGoal(id: GoalId): void;
getTodayXp(): number;                                    // XP earned today
addTodayXp(xp: number): { before: number; after: number };   // practice end
goalJustReached(before: number, after: number): boolean;     // true once a day, when the goal is crossed
// time                                          used by: practice end, GoalDone, Streak week, ParentDash
addTodayMinutes(ms: number): void;
getTodayMinutes(): number;
getWeekMinutes(): number[];                              // Mon..Sun, this week
activeDays(): boolean[];                                 // Mon..Sun practised (the Streak screen's week)
// reminder                                      used by: OnbReminder, Settings (To2-native schedules the notification)
getReminder(): Reminder;
setReminder(r: Reminder): void;
// profile extras                                used by: OnbProfile, Profile
getAvatarColor(): AvatarColor;  setAvatarColor(c: AvatarColor): void;
getWithParent(): boolean;       setWithParent(v: boolean): void;
joinedAt(): Date;                                        // "Noyabr 2026 dan beri"
// parent PIN                                    used by: ParentPin
hasParentPin(): boolean;
checkParentPin(pin: string): "ok" | "set" | "wrong";     // first PIN entered sets it
// achievements                                  used by: Profile, Achievements, GoalDone ("Yangi yutuq")
achievements(s: { streak: number; lessonsFinished: number; bestCombo?: number; worldsVisited?: number; towerFloors?: number; raceWins?: number }): Achievement[];
getBestCombo(): number;  noteCombo(n: number): void;     // practice reports each first-try streak
// review queue                                  used by: practice (2nd miss → push, right → clear), Review, AllDone
getReviewQueue(): ReviewItem[];                          // newest first, max 12
pushReview(item: ReviewItem): void;
clearReview(q: string): void;
// all done / update                             used by: Main card, practice end (→ /all-done), SystemOverlay
dailyPlanDone(): boolean;                                // goal reached && review queue empty
checkForUpdate(): Promise<{ version: string; url?: string } | null>;   // To2-native fills it; null today
```
Streak and best streak: screens read `user.streak` from `/api/user` (no best-streak stub; Streak shows the current one).
Data the parent dashboard reads besides `getWeekMinutes`: per-topic mastery from `useMe().mastery` (real).

**Not built, on purpose:** Welcome's "Menda hisob bor" (guest-only app, no accounts yet); the Report sheet's "Ovozli izoh"
is a written comment (recording a child's voice would spend STT credits and store voice); the list of reported answers in
Settings (no per-learner report listing API yet).

## To2-scene: ClassroomStage
## To2-scene-animation: natural tutor
## To2-games: hub + race
## To2-learning-content: lesson scripts
## To2-ai-tutor: lesson runner
## To2-progress: v4 data
Branch `feat/progress-v4`. Data for OnbGoal, GoalDone, OnbReminder, Streak, Achievements, ParentPin, ParentDash, Review,
AllDone, OnbProfile (avatar colour / with parent) and OnbPlacement. **Screens import only `@/lib/progress/client`**
(`"use client"`, typed, never throws; offline / no profile → `null` and the screen keeps its local default).

**Tables** (migration `drizzle/0002_progress_v4.sql`, also bootstrapped by `src/db/client.ts`; orchestrator applies it at
release: `pnpm wrangler d1 execute to2 --remote --file drizzle/0002_progress_v4.sql --yes`):
`progress_profile` (goal, reminder pref + permission, avatar colour, with-parent, streak current/best/last day, combo,
race wins, tower best) · `daily_activity` (per learner per Tashkent day: XP, active ms, answers, lessons, goal done/shown,
double-submit keys) · `achievements` (badge + unlocked/seen dates) · `parent_pins` (PBKDF2 hash + salt, failed count, lock)
· `review_items` (missed questions, Leitner box, due date). No names/phones/IPs/device ids. All writes go to D1.

**Rules.** Days = Asia/Tashkent calendar days from the SERVER clock (device time zone never used). Streak: any answer
(right or wrong), finished lesson or XP counts; same day = no change; next day +1; a gap → 1; `best` = server "Rekord";
shown as 0 after a missed day. Goal is met by XP (minutes shown). Review: a miss comes back in 10 min (box 0), then
+1/+3/+7 days at 00:00 Tashkent, then done; a miss resets to box 0. PIN: 4 digits, hash only; 5 wrong → locked 1 min, then
5/15/60 min; the panel stays open 15 min (HttpOnly cookie).

**Stub → real function** (stubs: `src/lib/client/progress.ts` on `feat/v4-ui`). All real ones are `async`.
| UI stub | Replace with (`@/lib/progress/client`) |
|---|---|
| `GOALS`, `goalOf`, `GoalId` | same names (identical ids/minutes/XP) |
| `getDailyGoal()` / `setDailyGoal(id)` | `(await getProgress())?.settings.goalId` / `setDailyGoal(id)` |
| `getTodayXp()`, `getTodayMinutes()` | `getProgress()` → `today.xp`, `today.minutes`, `today.ratio` |
| `addTodayXp(xp)` | nothing: the server counts XP from `/api/answer`, lessons, diagnostic. `/api/answer` now returns `progress: ActivityOutcome` (`todayXp`, `goalXp`, `goalJustDone`, `streak`, `bestStreak`, `newBadges`) |
| `addTodayMinutes(ms)` | `addTime(ms, key?)` (≤ 10 min per call, ≤ 4 h a day; same key counted once) |
| `goalJustReached(before, after)` | `progress.goalJustDone` from the answer response, or `today.goalDone && !today.goalShown`; then `markGoalShown()` |
| `getWeekMinutes()` / `activeDays()` | `getParentSummary().week.minutes` / `getProgress().streak.week` (Mon..Sun) |
| `getReminder()` / `setReminder(r)` | `settings.reminder` (`{on, time, permission}`) / `setReminder({on?, time?, permission?})` — permission `unknown|granted|denied|later`; scheduling the notification is To2-native's |
| `getAvatarColor()` / `setAvatarColor(c)` | `settings.avatarColor` / `setAvatarColor(c)` (same `AVATAR_COLORS`) |
| `getWithParent()` / `setWithParent(v)` | `settings.withParent` / `setWithParent(v)` |
| `joinedAt()` | keep local for now (not stored server-side) |
| `hasParentPin()` | `(await getPinStatus())?.hasPin` (also `locked`, `lockedUntil`, `triesLeft`, `unlocked`) |
| `checkParentPin(pin)` → ok/set/wrong | no PIN yet: `setParentPin(pin)` (also opens the panel); else `unlockParent(pin)` → `{result:"ok"}` \| `{result:"wrong", triesLeft, lockedUntil}` \| `{result:"locked", lockedUntil}` \| `{result:"no-pin"}` \| `{result:"offline"}`. Change: `setParentPin(new, current)`. Close: `lockParent()` |
| ParentDash data | `getParentSummary()` → `ParentSummary` (`nickname`, `week{days,minutes,totalMinutes}`, `streak`, `goal`, `skills[{title,section,subject,p,level}]`, `counts{mastered,inProgress,weak,lessonsFinished,badges}`, `weakest` for the tutor tip, `recent[]`); `null` = locked → show ParentPin |
| `achievements(stats)`, `AchievementId` | `getProgress().badges` or `getAchievements()` → `BadgeView[]` (`id, value, goal, unlocked, unlockedAt, isNew`); same 6 ids; `newBadges` + `markBadgesSeen(ids?)` |
| `noteCombo(n)` / `getBestCombo()` | nothing: the server counts right-in-a-row from answers |
| `readPref("tower-floors")`, `readPref("race-wins")` | To2-games calls `noteTower(floors)` at tower end and `noteRaceWin()` on a won race (both return newly unlocked badges) |
| `getReviewQueue()` | `getReview()` → `{today: ReviewItemView[] (q, given, answer, skillTitle, box, dueAt), dueToday, later, nextDueAt}` |
| `pushReview(item)` / `clearReview(q)` | nothing: every wrong `/api/answer` with `question` is queued; answer on the Review screen with `answerReview(id, given, attemptId?)` |
| `dailyPlanDone()` | `getProgress().today.planDone` (goal met AND `today.reviewDue === 0`) |
| placement (`/api/diagnostic`) | unchanged API; typed wrappers `startPlacement()`, `answerPlacement(a)`, `dontKnowPlacement()` (= answer `""`), `skipPlacement()`, `PLACEMENT_LENGTH = 8`; `getProgress().placementDone` |
| `checkForUpdate()` | not mine (To2-native) |

**One call for Home:** `getProgress()` → `ProgressSnapshot { day, settings, today{goal,xp,minutes,ratio,goalDone,goalShown,
reviewDue,planDone,…}, streak{current,best,doneToday,week}, badges, newBadges, placementDone }`.

**Asks / notes for other sessions**
- Answer screens (practice, lesson quiz, games): send `attemptId: crypto.randomUUID()` per tap in `/api/answer` (optional;
  a double tap is then recorded once) and pass `question` (text) so misses reach the review queue.
- To2-games: `noteTower(floors)` / `noteRaceWin()`; `/api/games/answer` already feeds XP, streak and combo through
  `recordAnswer` (its response does not carry `progress` yet; call `getProgress()` after a round).
- Lesson/practice/game screens: `addTime(ms, key)` when the screen closes (and every ~5 min while open).
- Shared files touched (additive only): `src/lib/server/repo.ts` (`recordAnswer` takes `attemptId`, returns `progress`;
  hooks in `addXp`, `finishLessonRow`, `deleteUser`) and `src/app/api/answer/route.ts` (`attemptId` in, `progress` +
  `duplicate` out).
- Known limit: the first PIN can be set by whoever opens the panel first (no parent account yet). A forgotten PIN has no
  reset except "Boshidan boshlash" (deletes the profile). TODO(team) with a parent account later.

# Interfaces v4: contracts between To2- agents (design v4, from 1 Dec 2026)

The orchestrator owns this file. Agents build against it. To change a contract, an agent asks the orchestrator, who edits
this file; agents don't change contracts on their own. `docs/interfaces.md` (v2) still applies wherever this file doesn't override it: shell/nav,
strings, test rules, ports, 0 credits, no deploy, no push to main.

**Source of truth:** `docs/design/buddy-design-v4/`. It replaces the v2 mockup.
- `mockup/project/*.dc.html` + `canvas.json`: 51 screens at 390×844.
- `prototype/index.html`: the lesson.
- `generator/v3ds.py`: exact tokens and components.
- `/_blob/...` URLs only resolve on claude.ai. Use the real art instead: `public/ui/*` (tutor poses and faces,
  classroom, towns, island), `public/models/tripo/*` (3D tutors), and `docs/design/buddy-design-v4/renders/*`.

**Integration branch:** `claude/start-3e8a21`. Every agent first runs `git merge claude/start-3e8a21`, because worktrees may be
cut from an older main.

## 0. Screen groups → owners (Phase 2)
| Group (canvas page) | Screens | Run |
|---|---|---|
| onboard (10) | Splash, Welcome, OnbTutor, OnbGrade, OnbPlacement, OnbPlacementQ, OnbGoal, OnbReminder, OnbProfile, OnbReady | To2-ui-ux/onboard |
| learn (14) | Main, Subject, Locked, Path, Loading, LessonIntro, LessonWrite, LessonAsk, LessonListen, LessonType, LessonHint, LessonRight, LessonExit, Report | To2-ui-ux/learn (world screens) + To2-ui-ux/lesson (lesson chrome around the stage) |
| practice (10) | Flow, Q, QSel, QRight, QWrong, Exit, Done, GoalDone, Streak, Review | To2-ui-ux/practice |
| ~~games (6)~~ | **Removed 4 Dec 2026** (chore/focus-core-tutor): Buddy focuses on the tutor, diagnostics, path, lessons and practice. `/games/*` redirects home. | — |
| tutor + me (7) | Tutors, AskTutor, Profile, Achievements, Settings, ParentPin, ParentDash | To2-ui-ux/me |
| system (4) | Offline, AIError, AllDone, Update | To2-ui-ux/onboard (small) |

## 1. Design tokens + primitives v4 (To2-ui-ux/tokens, Phase 1)
- **Same infrastructure as v2:** `@theme static` in `src/app/globals.css`, the typed `src/config/tokens.ts`, and the parity test
  `tokens.test.ts`. The values come from `generator/v3ds.py`:
  - white ground, 2 px `#E5E7EB` lines;
  - a 4 px tactile bottom edge on everything you can press;
  - Nunito 700–900;
  - colours: **green** = continue/correct, **blue** = brand/selection, **amber** = wrong (never red), **orange** = streak, **gold** = XP;
  - one primary button per screen.
- Keep semantic token names (`cta`, `cta-pressed`, `line`, `ink`, `card`, `soft-wrong`…) and change their values. Add
  `brand`, `brand-pressed`, `wrong` / `wrong-soft` (amber), `streak`, `xp`, `ground`. Keep old v2 names as aliases until
  Phase 2 removes their last use, so nothing breaks in between.
- **Primitives:** keep the APIs of `src/components/ui/*` (MainButton, GhostButton, ChoiceTile(s), Card, Pill, Hint,
  ExitButton, RoundButton, ProgressBar, BottomSheet, Switch, SegmentedControl, icons) and restyle them to v4. Add the v4 components
  that `v3ds.py` defines and several screens need, for example the top HUD (streak, gems/XP, hearts if any), the lesson progress bar,
  answer feedback sheets (right = green, wrong = amber), the voxel block tile, the path node, and the chest/castle node.
  List every new component with its props in §1b of this file when you land it.
- Restyle the tab bar (still mounted once in `TabShell`) to v4.
- Respect safe areas (`env(safe-area-inset-*)`). There must be no white flash: the screen background is set on `html`/`body` and per route.
- `/dev/ui` shows every token and primitive in every state.

## 1b. v4 components as built (To2-ui-ux: v4 screens, 1 Dec 2026)
All in `src/components/ui/v4` (import from `@/components/ui/v4`), tokens only, ≥ 44 px targets, motion off under
reduced motion / calm mode. The restyled v2 primitives (`MainButton` tones `green|blue|amber|red`, `GhostButton` tones
`secondary|text`, `ChoiceTile(s)`, `Card`, `Pill`, `Hint`, `ExitButton` tone `scene|plain|boxed`, `RoundButton`, `ProgressBar`
tones `cta|success|brand|gold|navy|ink` + track `line|scene|dark`, `BottomSheet` with `hero`, `Switch`, `SegmentedControl`,
icons) keep their v2 APIs. Every component is shown in every state on `/dev/ui`.

| Component | Props | Used by |
|---|---|---|
| `TopHud` | `left?` (e.g. a `SubjectFlag`) · `title?` (h1 instead of `left`) · `streak?` `xp?` `hearts?` · `streakHref?` `xpHref?` · `right?` · `surface="white"\|"scene"\|"navy"` | Main, Tutors, Profile, Games hub |
| `HudStat` | `kind="streak"\|"xp"\|"hearts"` · `value` · `label?` (sr text) · `href?` | TopHud, Subject header |
| `SubjectFlag` | `label` · `glyph?` (½) · `color?` (token var) · `href?` / `onClick?` | Main |
| `ScreenHeader` | `title` · `subtitle?` · `back?` (href or handler) · `backLabel?` · `right?` | Settings, Achievements, Review, ParentDash, AskTutor (own header) |
| `LessonHeader` | `value` 0–100 · `label` (bar name) · `exitHref?` / `onExit?` · `exitLabel?` · `surface="ground"\|"scene"` · `combo?` (flame from 2) · `right?` | practice Q…, lesson (To2-scene) |
| `FeedbackSheet` | `kind="right"\|"wrong"\|"hint"` · `title` · `detail?` · `avatar?` (wrong) · `action {label, onClick?, href?}` · `onReport?` · `reportLabel?` | QRight / QWrong / hint, LessonRight / LessonHint |
| `VoxelBlock` | `size?` · `top` · `side` · `icon?` · `iconColor?` · `grass?` · `label` · `href?` / `onClick?` · `current?` | PathNode, unit tiles |
| `PathNode` | `state="done"\|"now"\|"next"\|"locked"\|"boss"\|"chest"` · `index` · `href?` / `onClick?` · `label?` · `open?` (chest) | Path |
| `ChestNode` | `href?` / `onClick?` · `label?` · `open?` | Path |
| `TrailStone` | `x` `y` (centre px) | Path (decoration) |
| `pathNodeSize(state)` | → px | Path layout |
| `Eyebrow` | `tone="brand"\|"purple"\|"mut"\|"ink"\|"success"\|"wrong"\|"white"` · `as?` | Q, placement, Main card |
| `Avatar` | `src` · `alt?` · `size?` | bubbles |
| `SpeechBubble` | `avatar?` · `children` | onboarding, Review |
| `ListGroup` | `label?` · `children` | Settings |
| `ListRow` | `icon?` · `title` · `subtitle?` · `right?` · `href?` / `onClick?` · `chevron?` | Settings |
| `SwitchRow` (new) | `icon?` · `title` · `subtitle?` · `checked` · `onChange` · `disabled?` — the whole row is `role="switch"` | Settings |
| `OptionRow` | `selected` · `onClick` · `label` · `meta?` · `icon?` · `layout="row"\|"tile"` · `disabled?` | OnbGrade, OnbGoal, Report |
| `Stepper` | `value` · `label` · `onDecrease` `onIncrease` · `canDecrease?` `canIncrease?` | Settings (text size) |
| `StatTile` | `variant="banner"\|"card"` · `tone="xp"\|"success"\|"brand"\|"streak"` · `label` · `value` · `icon?` | Done, GameWin, Profile |
| `ProgressRing` | `value` · `total` · `size?` · `tone?` · `label?` | Main (daily goal) |
| `Medal` | `color` · `icon` · `size?` · `label?` | Profile, Achievements, GoalDone |
| `TopicGlyph` | `kind="kasr"\|"foiz"\|"tenglama"\|"geo"` · `color` · `size?` | Main, Subject, Locked |

**Screen-level shared pieces** (`src/components/screens/`, owner To2-ui-ux; other sessions may import them):

| Export | Props | Notes |
|---|---|---|
| `StepFrame` (`Frame.tsx`) | `value` · `label` · `back?` · `close? {label, onClick}` · `right?` · `footer?` · `testId?` | back/✕ + bar on top, sticky footer with the ONE button |
| `TutorSays` (`Frame.tsx`) | `face` · `name` · `size?` · `children` | tutor face + bubble |
| `StateScreen` (`Frame.tsx`) | `art` · `title` · `text?` · `primary?` · `secondary?` · `testId?` | centred system screens |
| `LessonLoading` (`System.tsx`) | `tutorId?` · `progress?` 0–100 (omit = slow fake fill) | **for To2-scene**: show while the stage loads |
| `AIErrorScreen` (`System.tsx`) | `tutorId?` · `speak {label, onClick}` · `type {label, onClick}` | **for the lesson runner** when STT hears nothing |
| `OfflineScreen` / `AllDoneScreen` / `UpdateScreen` (`System.tsx`) | actions optional (sensible defaults) | Offline + Update are shown globally by `SystemOverlay` (in TabShell) |
| `ReportSheet` (`ReportSheet.tsx`) | `open` · `onClose` · `target: ReportTarget \| null` | v4 "Nima noto‘g‘ri?" sheet; posts to `/api/report` like `ReportButton` |
| `PlacementQuiz` (`PlacementQuiz.tsx`) | `onDone(result)` · `onExit()` | /api/diagnostic; onboarding + /diagnostic |
| `tutorArt(id, pose)`, `v4Tutor(id)`, `AVATAR_BG` (`art.ts`) | | real art in public/ui; non-Tripo tutors fall back to Ziyo's pose |

**Shell:** `shellRoutes.groundFor(path)` → `"white"|"soft"|"navy"|"brand"`; TabShell applies it to `html[data-ground]`, the
`theme-color` meta and Capacitor `StatusBar` when present (`src/lib/client/ground.ts`). v4 tab routes: `/home`, `/fan/*`,
`/towns`, `/town/*`, `/map`, `/roadmap`, `/profile`, `/tower/*` (the unit path keeps the bar), `/tutors` (exact). Sidebar only:
`/settings`, `/rewards`, `/progress`, `/tutors/*`, `/review`, `/parent`. The Darslar tab opens `/fan/matematika`.
Strings for the v4 screens: `src/i18n/uz-screens.ts` (`sx`).

## 2. Tutor runtime (To2-scene-animation, Phase 1): owns `src/lib/tutor/**` and `/dev/tutor`
Tripo GLBs (`public/models/tripo/{ziyo,lola,blokbek}.glb`) are hinged rigid parts with no skinning. Node names are in
`public/models/tripo/README.md`.
```ts
// src/lib/tutor/load.ts — the ONE loader (Draco + meshopt, decoders in public/, cached per id, lazy)
export type TripoId = "ziyo" | "lola" | "blokbek";
export function loadTripoRig(id: TripoId): Promise<TripoRig>;   // clones from the cache
// src/lib/tutor/controller.ts
export function createTutorController(rig: TripoRig, opts: { calm: boolean; seed?: number }): TutorController;
export interface TutorController {
  root: THREE.Object3D;                 // feet at y = 0, faces +Z, no lights of its own
  update(dt: number): void;             // call once per frame; no per-frame allocations
  say(text: string, audio?: HTMLAudioElement | null): Promise<void>; // lip-sync from audio amplitude; resolves at the end
  lookAt(target: THREE.Vector3 | "learner" | "board" | "chalk" | "answers" | null): void;
  gesture(name: GestureName): Promise<void>;
  walkTo(spot: THREE.Vector3): Promise<void>;
  write(path: THREE.Vector3[], durationMs: number): Promise<void>; // world points of one chalk stroke, in order; IK follows
  penUp(): void;                        // pause between strokes / lines
  event(e: LessonEvent): void;          // "speakStart"|"speakEnd"|"writeStart"|"writeEnd"|"askQuestion"|"answerRight"|"answerWrong"|"idle"
  setCalm(calm: boolean): void;
  dispose(): void;
}
export type GestureName = "wave" | "point" | "thumbsUp" | "cheer" | "think" | "nod" | "shake" | "shrug" | "celebrate" | "encourage";
```
- Layers: base idle → locomotion → gesture → look-at → face. Weights are blended, crossfades are 150–250 ms, and all motion is eased.
- **Calm mode:** no jumps, no camera moves, gestures at 30 % amplitude; look-at still works.
- **Performance:** 60 fps on a mid-range Android, no per-frame allocations.
- Pause rendering when hidden. That's the host's job, but the controller must tolerate `update` not being called.
- **Ship order:** push `load.ts` + a `TutorController` stub with the final signatures EARLY (first commit), so To2-scene can build on it.
- Existing `src/components/characters/tutor3d.ts` (`createTutor`, used by Blok minorasi) stays as it is. The tower moves to the new
  runtime later.

## 3. Classroom stage (To2-scene, Phase 1): owns `src/components/stage/**`, `src/components/board/**`
A port of `prototype/index.html`. Don't copy its hacks: no base64 model text files, no CDN imports. three.js comes from the repo.
```tsx
<ClassroomStage tutorId={TripoId} calm={boolean} onReady={(h: StageHandle) => void} className? />
interface StageHandle {
  tutor: TutorController;                       // from §2
  board: BoardSurface;                          // the existing board command language + handwriting engine on a flat SVG
  camera: { pushIn(target: "board" | "tutor", ms?: number): Promise<void>; reset(ms?: number): Promise<void> };
  flatToWorld(x: number, y: number): THREE.Vector3; // flat board coords → world (for tutor.write)
  spots: { board: THREE.Vector3; front: THREE.Vector3 };
}
interface BoardSurface {
  run(cmd: BoardCommand): Promise<void>;        // CLAUDE.md §5/§5b commands, handwritten
  clear(): Promise<void>;
  strokePath(cmd: BoardCommand): { x: number; y: number }[][]; // flat-space strokes, so the tutor can follow them
}
```
- **Board:** the voxel classroom background image (`public/ui/classroom.webp` or the prototype's `classroom.webp`). The board's 4 corners
  (image px 941×1672: tl 318,466 · tr 897,409 · br 898,820 · bl 318,812) are warped with `matrix3d` from the flat SVG.
- **Tutor:** the live Tripo tutor in three.js in front of the background, lazy-loaded.
- **Camera: FIXED (user decision, 1 Dec).** One framing for the whole lesson, in normal and calm mode: no push-in, no zoom, and no
  reframing for panels. The board must be readable and the tutor fully visible at that framing. If the chalk is too small, scale up the
  board's writing, not the camera. This replaces the prototype's push-in, so the push-in is now an intended difference.
- **Dev page:** `/dev/stage`.

## 4. Lesson script (To2-learning-content, Phase 1): owns `src/lib/lesson/script.ts` + `src/data/lessons/**`
A lesson is data, not code. It's validated with zod.
```ts
LessonScript = { id: string; skillId: string; title: string; tutorId?: TripoId; steps: Step[] }
Step =
 | { kind: "say";   id: string; text: string; emotion?: Emotion; gesture?: GestureName; look?: LookTarget; chalk?: BoardCommand[] }
 | { kind: "write"; id: string; text?: string; chalk: BoardCommand[] }            // tutor walks to the board and writes
 | { kind: "ask";   id: string; text: string; expect: Expect; hints: string[]; right: string; wrong: string;
     answerMode?: "choice" | "voice" | "type" }
 | { kind: "pause"; ms: number }
```
- Spoken text is Uzbek (Latin script), at most 2 sentences.
- `BoardCommand` and `Expect` are the existing types (`src/lib/ai/schema.ts`).
- Provide a converter from the existing `LessonSegment[]`.
- Convert the 4 demo lessons (fractions, linear equation, percentages, rectangle area) to scripts, with unit tests.

**§4 as built (To2-learning-content, 1 Dec 2026).** The shape above is unchanged; these are clarifications only.
- **Code:** `src/lib/lesson/script.ts`.
  - Zod: `LessonScript`, `Step`, `Steps`, `SayStep` / `WriteStep` / `AskStep` / `PauseStep`.
  - `parseLessonScript(json, { lenientChalk? })`: takes an object or a JSON string. Errors read like `steps[3] (ask "f-ask-lcm").expect.answer: …`.
  - `parseSteps(json)`: for a bare `Step[]` or `{steps}` (the LLM output in §5). `lenientChalk: true` drops bad chalk commands instead of failing.
  - `loadLessonScript(json, name)`: throws one readable error.
  - `validateLessonScript(script)` returns `{ ok, issues[] }`. Errors: more than 2 sentences, an ask without hints, a choice answer not among the choices, duplicate choices or step ids, invalid chalk, a highlight/strike/erase/arrow target that isn't drawn yet. Warnings: digits or math symbols in spoken text, chalk off the 1000×625 board, more than 1 `strike`, no ask.
  - `segmentsToScript(segments, meta)` and `scriptToSegments(script)`. The reverse direction lets a script play on the current segment player.
- **Types from §2:** `TripoId`, `GestureName` and `LookTarget` (`"learner" | "board" | "chalk" | "answers"`) are mirrored as zod enums in `script.ts`, because `src/lib/tutor/**` isn't on the integration branch yet. Keep them equal to the runtime's types, or re-export them from there.
- **Semantics for the runner (§5):**
  - `write.text` is an optional line spoken while writing. A `write` without text changes the board silently, e.g. writing the answer in right after an `ask`.
  - `pause` has no id.
  - `answerMode` defaults to `"choice"` when `expect.choices` exists, else `"type"` (`answerModeOf(step)`).
  - `hints` are ordered. `hints[0]` targets the most common misconception, the next one is more concrete. Say `hints[n]` after the (n+1)-th miss and repeat the last one. Say `wrong` on every miss and `right` on success.
  - `ask` has no emotion field; the converter uses `encouraging`.
- **Converter mapping:**
  - Segments to script: `ask` + following `hint`s + following `praise` become a text-less `write` (the ask's board), then the `ask` (hints, `right` = the praise), then a text-less `write` (the praise's board). Other segments become `say`. `layer:"note"` segments are dropped.
  - Script to segments: the first text-less write after an ask becomes that ask's praise board. Other text-less writes and pauses carry into the next segment.
- **Data:** `src/data/lessons/{frac-add-unlike,eq-two-step,pct-of-number,geo-area-rect}.json`, parsed at import by `src/data/lessons/index.ts` (`DEMO_SCRIPTS`, `demoScriptFor(skillId)`).
- **Board layout convention used by the demo scripts** (the tests enforce it with real handwriting strokes):
  - Main work runs top-left → down in x 40–600.
  - A `divider` at x = 640. Side calculations go in the right column (x ≥ 660, y < 391), in yellow, size `s`.
  - The default interruption slate (`SIDE_BOARD`, 560,391 432×227 since W6's bigger chalk, 4 Dec) stays empty.
  - The answer is yellow, ringed with a yellow `ellipse`, with a green `tick`.
- **Found for To2-scene:** the handwriting engine has no `<` / `>` glyphs, although CLAUDE.md §5b lists them. Chalk containing them draws a gap. The demo scripts avoid them, and a test checks that every chalk character has a glyph.

## 5. Lesson runner (To2-ai-tutor, Phase 2): owns `src/lib/lesson/runner.ts` + the `/api/tutor` script output
`runLesson(script, stage, io)` drives the stage:
- events → `tutor.event`;
- `say` → TTS + `tutor.say` + chalk spread over the audio (§3 sync rules);
- `write` → `walkTo(board)` + `write`;
- `ask` → the answer UI (via `io`) + hints + right/wrong reactions;
- barge-in (pause → listen → answer on the note layer → resume).

The LLM returns `Step[]` JSON (zod-validated, retried once, canned fallback), with 0 credits in tests (mock mode).

## 6. Ownership (Phase 1)
| Agent | Owns |
|---|---|
| To2-ui-ux/tokens | `globals.css` (tokens, primitive CSS, tab bar), `src/config/tokens.ts`, `src/components/ui/**`, `/dev/ui` |
| To2-scene | `src/components/stage/**`, `src/components/board/**`, `/dev/stage`, `public/draco` (+ meshopt decoder if needed) |
| To2-scene-animation | `src/lib/tutor/**`, `/dev/tutor` (replaces the old dev page), recordings in `docs/recordings/tutor-anim/` |
| To2-learning-content | `src/lib/lesson/script.ts`, `src/data/lessons/**` |

No Phase 1 agent edits screens or routes outside its own. Ports: tokens 5201 · scene 5202 · animation 5203 · content 5204 ·
qa 5206. Never use 5173. 0 VoiceLab credits; use the mock or `speechSynthesis` for audio in dev pages.

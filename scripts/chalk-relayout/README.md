# Chalk re-layout (bundled lessons)

The 19 bundled lesson scripts (`src/data/lessons/*.json`) place every board line by hand for one chalk size
(`FONT_PX` in `src/lib/board/model.ts`). On 4 Dec 2026 the chalk grew from `{ s: 36, m: 57, l: 78 }` to
`{ s: 44, m: 70, l: 96 }` (≥ 15 px `m` digits on a 390 px phone). This script re-laid out every lesson for it.
Report and screenshots: `docs/plan/wave1/w6-chalk.md`.

## What it does

`relayout.ts` (pure): per lesson, it replays the chalk, finds boards (`erase all`) and columns (`divider`), and moves
coordinates only — rows keep their order and their original gaps (min 12 px, max 32 px), a line that shares its row
with earlier chalk stays on that row, the answer ring is recomputed around the answer's real strokes, ticks / arrows /
diagram lines follow what they belong to, and the divider + side column move as one block. `check()` reports what
`lessons.test.ts`, `tutorChalk.test.ts` and the script validator would fail on.

`plan.ts`: the hand decisions — where a lesson needs a second board (`SPLITS`: a wipe at the start of a step, plus
what the new board must show again), the few commands to leave out (`DROPS`), and layout hints (`HINTS`).

Spoken text, step ids/order and voices never change: `src/data/lessons/voiced.test.ts` compares every lesson with
`src/data/lessons/__fixtures__/voiced.snapshot.json` (everything except `chalk`), because the TTS audio cache is keyed
by the spoken text.

## Run

```sh
./node_modules/.bin/vitest run --config scripts/chalk-relayout/vitest.config.ts            # check only → report.txt
WRITE=1 ./node_modules/.bin/vitest run --config scripts/chalk-relayout/vitest.config.ts    # rewrite src/data/lessons
```

Input is the old layout, read from git (`BASE`, default `68e79ba`, the last commit laid out for the old chalk) or from
`IN_DIR`; `FROM=36,57,78` is the old chalk size. The output is deterministic: running it reproduces the committed
JSON byte for byte. After a later hand edit of a lesson, edit the JSON directly (it is the source of truth) and run
`./node_modules/.bin/vitest run src/data/lessons src/components/stage`.

## Screenshots

`shots.mjs` captures the final board of every lesson (it resumes at the last step, plays it at `?speed=4`, and captures
the stage once the lesson is done). It needs a running `MOCK_AI=1` dev server. TTS and STT are stubbed to 204, so it
uses no voice credits.

```sh
node scripts/chalk-relayout/shots.mjs http://localhost:5173 docs/plan/wave1/w6-chalk after 390x844 820x1180 [skill ...]
```

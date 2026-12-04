# Lesson script generator (Fizika + Ingliz tili)

`gen_subjects.py` wrote the first 5 Fizika and the first 5 Ingliz tili path lessons in `src/data/lessons/`:
`fiz-masofa-vaqt`, `fiz-tezlik`, `fiz-ortacha-tezlik`, `fiz-massa`, `fiz-kuch`, `en-alphabet`, `en-pronouns`, `en-to-be`,
`en-articles` and `en-plurals` (`.json`). It is kept as a record of how they were made, and to help with large
re-layouts.

## The JSON files are the source of truth

- **Edit lessons in the JSON**, like the 9 maths lessons, which have no generator.
- **Running the generator overwrites all 10 files.** Any hand edit made in the JSON since then is lost unless it was copied into
  `gen_subjects.py` too. Before you run it, check `git diff` on `src/data/lessons/` afterwards and throw away what you did
  not mean to change.
- The generator no longer reproduces the committed JSON: on 4 Dec 2026 the chalk grew (`FONT_PX` m 57 → 70) and all
  lessons were re-laid out by `scripts/chalk-relayout/` (some got a second board). Its `FS` and coordinates are the old
  ones; do not run it to regenerate the lessons.

## Run

From the repo root (Python 3.8+, no packages):

```sh
python -I scripts/lessons/gen_subjects.py src/data/lessons
```

Then check with unit tests only (no build needed):

```sh
./node_modules/.bin/vitest run src/data/lessons src/lib/lesson/script.test.ts
```

## How the chalk is placed

The answer rings and ticks come from the **real handwriting boxes**, not from a font-size guess. `measure.json` holds
the box of every `size|text` the lessons write, measured over seeds 1, 7 and 42 at the current `FONT_PX`. A text that
is not in `measure.json` falls back to an estimate, so after you change chalk text or `FONT_PX`, measure again:

1. Copy `measure.test.ts.txt` to `src/__tmp_measure.test.ts`.
2. Run `OUTF=scripts/lessons/measure.json ./node_modules/.bin/vitest run src/__tmp_measure.test.ts`.
3. Delete `src/__tmp_measure.test.ts`.
4. Run the generator again.

The layout tests in `src/data/lessons/lessons.test.ts` are the final check: every stroke inside 1000×620, no overlaps,
and the interruption slate kept free.

## Helpers in the script

| helper | what it does |
|---|---|
| `say` / `write` / `ask` / `hello` / `bye` | build the steps |
| `w(id, x, y, text, size, color)` | builds a chalk `write` |
| `side(id, y, text)` | yellow side calculation at x 660 |
| `answer(x, y, text)` | the answer in yellow, ringed, with a tick |
| `E(("teacher", "ticher"), …)` | the `english` marks: the real spelling plus the Uzbek reading that the spoken text contains |

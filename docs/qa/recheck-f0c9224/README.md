# Re-check: tutor name (cloud) — integration/v4 @ f0c9224

To2-qa, independent reviewer, in a cloud container. Mock mode (no `.dev.vars`), dev server `pnpm dev --port 5218`, **0 VoiceLab credits**. No product code was changed.

Verdict: **RELEASE: YES**. The full report is the comment "Re-check: tutor name (cloud)" on PR #9.

## Files
- `data/tsc.log` (empty, exit 0), `data/vitest-summary.log`, `data/build-summary.log`
- `data/e2e-full.log`: the full e2e run (87 passed, 1 failed, 2 skipped), plus `e2e-rerun-blok3d.log` and `e2e-repeat3-blok3d.log` for the flaky test
- **B1**:
  - `data/b1.json`: every `/api/tts` request and caption for 3 tutors × 3 lessons, up to the first question
  - `data/b1-analysis.txt`: the per-combination verdict
  - `data/warm-list-3-lessons.txt` (`warm-lessons.mjs --list`) and `data/warm-urls.json` (the exact warm URLs, built with the app's `lessonWarmLines` + `ttsUrl`)
  - `data/warm-url-match.txt`: 66 of 66 app TTS requests have the same decoded parameters as a warm URL
  - `shots/<tutor>-<lesson>.png`: the first question for each combination
- **Voice sync**: `data/sync/*.json` (per-frame logs), `analysis.txt`, `karaoke.txt`, and `shots/sync-*.png`
- **M1**: `data/m1-360-text150.json`, `shots/lesson-360-text150.png`, `shots/report-open-360-text150.png`
- `scripts/`: the probes, so anyone can rerun them. `voicesync.mjs`, `analyze.py` and `karaoke.py` are unchanged from `docs/qa/release-check-05f66af` on `qa/sync`.

## Rerun
Start the dev server in mock mode on :5218, then run each command from the repo root:

```bash
node docs/qa/recheck-f0c9224/scripts/b1probe.mjs out/b1 150
```

```bash
python3 docs/qa/recheck-f0c9224/scripts/b1analyze.py out/b1/b1.json docs/qa/recheck-f0c9224/data/warm-list-3-lessons.txt
```

```bash
TUTOR=ziyo node docs/qa/recheck-f0c9224/scripts/voicesync.mjs nat-place-value out/sync 1 120
```

```bash
node docs/qa/recheck-f0c9224/scripts/m1probe.mjs out/m1 360 740
```

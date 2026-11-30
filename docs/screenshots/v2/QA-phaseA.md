# To2-qa — Phase A gate (integration `claude/start-3e8a21` @ b2b909c, 30 Nov)

**Verdict: OK to build Phase B on. No blockers.**
- tsc: 0 errors. vitest: 424/424. Build: green.
- e2e: full suite 53 passed + 1 skipped (fps, needs FPS=1), including a11y, tabbar, report and blok3d.
- Tab walk: 0 document requests, 0 white frames (263 frames sampled). Back button: 0 reloads.
- Calm mode and reduced motion stop all float/pulse/press animations.
- `/dev/ui`: 67 controls, 0 under 44 px, 0 unlabelled, ink focus ring on all.

| # | Issue | Severity | Where | Owner | Status |
|---|---|---|---|---|---|
| 1 | `/dev/reports` shows every learner's reports to any guest session (prod too) | major | `src/app/dev/reports/route.ts` | ai-report | sent |
| 2 | BottomSheet steals focus on every parent re-render (inline onClose dep) | major | `src/components/ui/Sheet.tsx` | To2-tokens | sent |
| 3 | ChoiceTiles 1–4 keys act behind an open modal sheet | major | `src/components/ui/ChoiceTile.tsx` | To2-tokens | sent |
| 4 | Raw hex/px in ReportButton; comment input < 16 px (iOS zoom) | minor | `ReportButton.tsx` | ai-report | sent |
| 5 | Raw hex/px in TabShell | minor | `TabShell.tsx` | To2-tokens | sent |
| 6 | Raw colours/px in TowerGame + GameKit | minor | `TowerGame.tsx`, `GameKit.tsx` | blok-3d | sent |
| 7 | Wrong ChoiceTile block contrast 2.08:1 | minor | `globals.css` `.v2-block[data-state=wrong]` | To2-tokens | sent |
| 8 | `Pill` aria-label on span (ignored by AT) | minor | `Chip.tsx`, `TowerGame.tsx` | To2-tokens / blok-3d | sent |
| 9 | Reports pseudonymous via answer_log_id: document it | minor | `reports.ts`, legal.md | ai-report | sent |
| 10 | Tower question 36 px wraps to 3 lines; bubble far from the tutor | minor | `TowerGame.tsx` | blok-3d | sent |
| 11 | Calm mode: press-in still jumps 5 px instantly | nit | globals.css | To2-tokens | sent |
| 12 | Scrubber erases any 7+ digit run (big numbers in maths) | nit | `src/lib/report/schema.ts` | ai-report | sent |
| 13 | Tab highlight uses startsWith, not segments | nit | `TabShell.tsx:49` | To2-tokens | sent |
| 14 | `pnpm build` on Windows dirties draco / character JSON (CRLF only) | nit | `scripts/characters-manifest.mjs` | orchestrator | known, ignored |

Already broken before Phase A (handed to Phase B):
- `/games`: axe critical, `role="list"` with `a[tabindex]` children. Owner: To2-ui-ux/games.
- `/towns`: "0/7 bino" contrast 4.49:1 / 2.35:1. Owner: To2-ui-ux/learn.

Not checked: real devices (iOS Safari, cheap Android), the in-lesson UI after start, fps, the production URL, the tablet/desktop sidebar.

# Google Play — Buddy (`uz.to2.app`)

Start with **`checklist.md`**: rules checked, steps in order (who does what), timeline, risks.

| File | What |
|---|---|
| `checklist.md` | Launch checklist, Play rules with dates and sources, risks, notification options |
| `signing.md` | Upload key + 4 GitHub secrets (owner only), Play App Signing, versionCode/versionName |
| `listing.md` | Title / short / full description in Uzbek (default), Russian, English. `node docs/play-store/check-lengths.mjs` counts them |
| `graphics.md` + `graphics/` | 512 icon, 1024×500 feature graphic (drafts), phone screenshot plan |
| `data-safety.md` | Data safety form answers, from what the code really stores |
| `families.md` | Target audience, Families policy, content rating (IARC) and other App content answers |
| `privacy-policy.md` | What `/maxfiylik` is missing for Play |

Build: `.github/workflows/android.yml` (GitHub only, never on the laptop): `gh workflow run android.yml --ref <branch>` →
artifacts `Buddy-debug.apk`, `Buddy-release.aab` (signed once the owner's secrets exist).
Icons/splash/graphics: `node mobile/scripts/make-assets.mjs` (image resizing only).

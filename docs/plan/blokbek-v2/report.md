# Blokbek v2: new model in lessons and portraits (5 Dec 2026)

> Superseded the same day by the t4 look: see `t4-report.md`. This file documents v2 (kept for the history).

Branch `art/blokbek-v2`. Source: `tools/blender/sources/blokbek_t2_4k.glb` (Tripo T-pose, one mesh, 19,308 tris,
4096 px textures, feet at z = 0, facing −Y, 0.99 m tall, arm span 1.00 m). The 512 px twin `blokbek_t2.glb` is only
the fallback if the 4K file fails to load (it loaded fine).

All Blender work ran headless in the cloud container: Blender 5.1.2 as the `bpy` Python module (Python 3.13) with
Mesa EGL for EEVEE (`apt install libegl1 libegl-mesa0 libgl1-mesa-dri`). No GPU, nothing on the owner's laptop.

## Results

| | old Blokbek (HEAD) | v2 |
|---|---|---|
| GLB | 304,812 B | **314,040 B** (limit ~1.3 MB) |
| triangles (all parts) | ~30k (fps box: "30k tris") | **22,838** (no decimation: the source is 19.3k; the caps add ~3.5k) |
| non-manifold edges | – | **0** in every part (`stats("blokbek")`) |
| bake | – | 2048 px from the 4K source (`public/models/tripo/blokbek_tex.jpg`) |
| texture in the GLB | 1024 px JPEG | 1024 px JPEG (117 KB), same as Lola/Ziyo (`TEX_EXPORT`, M8) |
| nodes (`glbTutor.ts` REQUIRED) | all 17 | **all 17** |
| head hinge (stage px) | z 527.5 | z 505.9 |
| shoulders `shW`/`shP` | (∓167.1, 6.0, 481.2) | (∓169.4, −7.7, 496.6) |
| legs `legL`/`legR` | (∓81, −10, 223) | (−81.6 / 83.6, −4.5, 231.0) |
| writing-arm IK L1 = \|elW\|, L2 = \|chalkW\| | 80.1, 119.0 | **80.8, 123.2** |
| height (stage px) | 753 | 764 |
| e2e on `pnpm dev`, 1 worker | | lesson specs **19/19** (flow 5, stage-lesson 9 incl. `/dev/stage`, stream 5); `/dev/*` specs **5/5** (answers bug 4, report ×3, practice reports) |
| tsc / vitest | | **pass** / **1113 passed, 1 skipped** |

Part triangles: body 6514 · head 6066 · legL 2678 · legR 2796 · shW 1078 · elW 1416 · shP 984 · elP 1306.

## Measurements (`measure()` + `analysis_renders()`, metres, T-pose)

`analysis_front.png` / `analysis_side.png` (flat colour, 2000 px/m, centre z 0.75) and `analysis_full.png`
(these three are of the first 512 px bake; the mesh, so the numbers, are the same for the 4K bake).

- `measure()`: xmax 0.500, arm band [0.58, 0.71], crotch 0.30. Torso half-width 0.131–0.138 (z 0.30–0.56).
- Sleeves z 0.579–0.713, hands |x| 0.425–0.500. Hood up to |x| 0.152 at z 0.70–0.73 (so `sw` must be > 0.152).
- Face block x −0.108…0.115, chin z 0.695, hairline 0.846, top of hair 0.99. Skin neck z 0.659–0.695, |x| < 0.047,
  inside the hood (hood reaches ~0.735 at the back). The face leans back ~1 cm toward the chin (y −0.116 at the eyes,
  −0.110 at the mouth, −0.106 just above the chin).
- Mouth (painted open smile, teeth, red tongue): x −0.037…0.038, z 0.722…0.757. Eyes (black pupil + grey white):
  x −0.073…−0.033 and 0.035…0.075, z 0.778…0.818. Brows z 0.827–0.835. Skin (0.968, 0.678, 0.350), line ink
  (0.077, 0.041, 0.017), eye white grey (0.46, 0.46, 0.45).

New `P["blokbek"]` (`tools/blender/tripo_hinged.py`, old values kept in a comment below it):

```py
dict(sw=0.155, arm=(0.58, 0.71), arm_pad=0.015, crotch=0.30, neck=0.657, tip=0.495,
     hood_to_body=True, hood_band=0.08, hair_to_head=False, plug_band=0.02,
     mouth=(-0.040, 0.042, 0.720, 0.757), eyes=(-0.077, 0.079, 0.775, 0.820),
     chin=dict(z=0.695, halfw=0.106), rest_smile=True, lid_grey=True, skin_cheeks=True, follow_face=True,
     local_fill=True, back_clean=dict(z=(0.50, 0.64), halfw=0.10))
```

`JOINTS` in `tripo_pipeline.py` is only used by the old skinned `build()`/`rig()`, not by the hinged route, so it was
left as it is.

## What changed in the scripts

Every new behaviour is an **opt-in key in `P`**, so Lola and Ziyo build exactly as before (their GLBs and portraits
were not rebuilt and are unchanged in this branch).

- Paths: `TO2_ROOT` / `TO2_SRC` env overrides in `tripo_fix.py`, `tripo_pipeline.py`, `tripo_hinged.py`,
  `tripo_portraits.py` (defaults = the owner's Windows checkout, as before); all joins are `os.path.join`, so the same
  files run on Windows and Linux. `load_raw` reads `tools/blender/sources/<name>.glb` first, then `public/models/raw`.
  `RAW["blokbek"] = "blokbek_t2_4k"`, fallback `RAW_FALLBACK["blokbek"] = "blokbek_t2"`.
- New `tools/blender/headless.py`: `python tools/blender/headless.py rebuild|portraits|stats blokbek`.
- New `tools/blender/fit_portraits.py`: fits the renders into the old files' boxes (below).
- `blokbek_clean_face.apply(smile=False)`: keeps the GLB's own closed smile; still adds the warm saturation and drops
  the default lights (the 4 Dec look).
- `tripo_hinged.py` options:
  - `neck` at the collar line + `plug_band 0.02`: the neck plug extrudes only the neck cap. With the old 0.07 band it
    also pulled the **chin underside** down and stretched its edge colour into a wall: that was the old "shadowy chin".
  - `chin`: `fix_chin()` repaints, **in the baked texture**, the head block's underside (98 faces, ~9.4k texels) in skin
    and turns dark texels on the face's bottom edge to skin. Tripo had baked the underside hair-brown: from below it
    read as a beard (`chin_before_after.jpg`). Below the chin only the skin neck stays in the head; the dark collar edges go
    to the body.
  - `rest_smile`: `mouth_rest` = calm closed smile (flat dark U with raised corners, like `blokbek_clean_face.py`) in the
    new face's ink colour on its cheek skin. `skin_cheeks`: the frame background is sampled from the cheeks beside the
    mouth (the chin is darker, so the old sampling left a visible box).
  - `follow_face`: the mouth and lid quads are tilted to the face's lean (ray casts on a 9×9 grid, a line fit, pushed in
    front of every hit), so nothing of the painted open mouth peeks out and the lids stay on the eyes at 45°.
  - `lid_grey`: the lids also cover the grey eye whites.
  - `local_fill`: holes closed during the clean-up take the colour of the faces around them, not the part's darkest
    colour. This removed a dark blob on the jaw side.
  - `back_clean`: a white drawstring tip that Tripo painted on the hoodie's back (z 0.54–0.58) is repainted dark (it
    showed every time he turned to write).

## Face

- `mouth_rest` closed smile; `mouth_0` closed line; `mouth_1` small (dark rim + red); `mouth_2` medium and `mouth_3`
  wide (dark rim, white teeth row, red) in the new face's own ink, teeth and tongue colours (`face_frames.jpg`).
- `lid_L` / `lid_R`: skin with a dark line, sized to each eye incl. the grey whites (`face_frames.jpg`,
  `face_angles.jpg`, blink at 45°).

## Portraits

Rendered with `tripo_portraits` (AgX MHC, key/fill/rim) + `blokbek_clean_face.apply(smile=False)`, EEVEE, then
`fit_portraits.py`: each new figure scaled to the old figure's height (scales 0.94–1.00), same top edge and centre, on
the old canvas; UI files trimmed and fitted the same way into the old `public/ui` boxes; WebP quality 82 / alpha 90.

- `public/characters/blokbek_{idle,wave,thumbs,cheer,point}_{full,half,face}.png` + `blokbek_board_full.png`,
  `blokbek_think1_half.png`, `blokbek_think2_half.png` (18 PNG) and their 18 `.webp` twins
  (`node scripts/characters-manifest.mjs`).
- `public/ui/blokbek_{cheer_half,idle_face,idle_half,point_full,think1,think2,thumbs_half,wave_half}.webp` (8).
- Not touched: `blokbek_sig_*` (old voxel art) and `public/ui/blokbek_board.webp` (unused), as on 4 Dec.
- Used by: `TutorPortrait.tsx` (`characters/<id>_<pose>_<frame>.png`), `Frame.tsx` (`wave_full.webp`),
  `art.ts` (`/ui/<id>_<pose>.webp`), `StageLesson.tsx` (`/ui/<id>_idle_face.webp`), onboarding picker (`wave_half`).
- `portraits_before_after.jpg`.

## In the app (mock mode, `pnpm dev`, before = branch HEAD in a worktree, after = this change)

- `bench_m.jpg` / `bench_d.jpg`: `/dev/tutor` at 390×844 and 1280×800: talking (mouth frame 2), writing "2 + 3 = 5"
  (IK error 0.0), wave, blink.
- `lesson_m.jpg` / `lesson_d.jpg`: `/lesson/frac-add-unlike` with a Blokbek guest: writing at the board (back view),
  talking, waiting for the answer.
- `tutors_picker_m.jpg` / `tutors_picker_d.jpg`: `/tutors` (live 3D hero + cards) and `/onboarding?s=tutor`.
- The bench reads 23k tris (old 30k) at the same 19 draw calls.

## Anything off / for the owner

- **Texture size in the GLB:** the bake is 2048 px (from the 4K source), but the exporter still downsizes the body
  texture to 1024 px for the web, as for every tutor (`TEX_EXPORT = 1024` in `tripo_hinged.py`, the M8 performance
  decision). With 2048 in the GLB it would be ~0.7 MB, still under 1.3 MB, at 4× the GPU texture memory. Say if you
  want that for Blokbek; it's a one-line, per-character switch.
- The cut along the jaw side where the hood touches the head is closed with a few small skin-coloured fill triangles
  (`face_angles.jpg`, bottom middle). They are not dark, and at rest the hood hides them.
- Three small dark hood slivers stay with the head at the back of the neck (inside the hood at rest; head islands = 4).
- The source has no ikat hem or headphones (the model is as supplied).
- The back drawstring tip is now dark, but its 3D tab is still in the mesh (`back_after.png`).
- The portraits were rendered before `back_clean` was added. It changes back texels only, which no portrait shows. The
  geometry is identical (same part triangle counts).
- `public/models/tripo/README.md` still lists Lola/Ziyo as 1.3/1.2 MB; their files are 355/310 KB. Not changed here.
- `tsc` needs the Cloudflare binding types in a fresh checkout (`pnpm cf-typegen`, git-ignored output).
- Playwright 1.56.1 here runs with the container's Chromium (`launchOptions.executablePath`), via a local config
  that is not committed.

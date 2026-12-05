# Blokbek t4: the new look (5 Dec 2026)

Branch `art/blokbek-v2`. Source: `tools/blender/sources/blokbek_t4.glb` (commit f296265): one mesh, no skin, T-pose
facing −Y, feet at z = 0, 1.0 m tall, arm span 0.93 m, 13,825 tris, 4096 px texture. Red curly hair, black over-ear
headphones, light grey hoodie (hood down around the neck), dark cargo pants, light sneakers.
`blokbek_t3_segmented.glb` is **not** used (its rig is broken). The id `blokbek`, name, voice, catchphrases, lessons
and all voiced audio are unchanged: only the look changed. This supersedes the v2 model in `report.md`.

Everything ran headless in the cloud container (Blender 5.1.2 `bpy`, Mesa EGL), as for v2.

## Results

| | v2 (branch HEAD) | t4 |
|---|---|---|
| GLB | 314,040 B | **725,076 B** (limit 1.3 MB; JPEG q85 was enough, q80 not needed) |
| texture in the GLB | 1024 px | **2048 px**, Lanczos from the source's own 4096 px (Pillow, not `image.scale`) |
| triangles | 22,838 | **17,680** (the source's 13.8k, no decimation; caps and fills add the rest) |
| nodes (`glbTutor.ts` REQUIRED) | all 17 | **all 17** |
| head hinge (stage px) | z 505.9 | z 485.1 |
| shoulders `shW`/`shP` | (∓169.4, −7.7, 496.6) | (∓167.9, −14.5, 462.0) |
| legs `legL`/`legR` | (−81.6 / 83.6, −4.5, 231.0) | (−89.3 / 90.6, −24.8, 238.7) |
| writing-arm IK L1 / L2 | 80.8 / 123.2 | **70.1 / 109.9** (IK error 0.0 on `/dev/tutor`) |
| height (stage px) | 764 | 770 |
| tsc / vitest | pass / 1113 + 1 skipped | **pass / 1113 passed, 1 skipped** |

Part triangles: body 4017 · head 6522 · legL 2425 · legR 2609 · shW 274 · elW 787 · shP 274 · elP 772.
Every part is closed (0 open edges) in the build's own check before export. The exported GLB, welded again at 0.05 px
by `stats()`, shows 16 open edges (Draco quantising tiny bevel triangles; none is visible). It also shows edges with
more than 2 faces, where two hair or cargo blocks touch: those blocks are now kept as separate closed solids on purpose
(see `drop_walls` below).

## Route C: own UVs, own texture (`tripo_fix.rebuild_own_uv`, `ROUTE["blokbek"] = "own_uv"`)

No decimate, no fresh UVs, no re-bake (that was Route A, which made the blurry first t4 build: flat orange hair,
smeared edges). Instead:

- The source is `low` as it is, with its own UVs and its own 4096 px texture. Every cut part keeps those UVs.
- Gaps around the thousands of tiny UV islands are filled **in the texture**: `uv_mask` + nearest-island colour
  (`fill_gaps`, scipy distance transform; 9.4 M texels filled). So the 2048 px mip and JPEG never bleed a
  neighbour's colour into an island (`t4_texture_crops.jpg`: the islands match the source 1:1; only the gaps differ).
- Caps and fills take the UV of the face on their rim (`local_fill` + `local_caps`), so a cap is a nearby patch of the
  same colour.
- Export: `tex_export=2048`, `jpeg_q=(85, 80)`, `max_bytes=1.3 MB` (`_export_sized`). Only Blokbek. Lola/Ziyo still
  ship 1024 px.

## Measurements and new `P["blokbek"]` (v2 and v1 values kept in comments)

`t4_analysis_front.png` / `t4_analysis_side.png` / `t4_analysis_full.png` (flat colour, 2000 px/m).
`measure()`: xmax 0.467 (hands), arm band 0.55–0.65, crotch 0.31; torso half-width 0.13–0.15 at z 0.32–0.47; hood
collar up to |x| 0.153 at z 0.62–0.71; the head and headphones |x| ≤ 0.187 at z 0.70–1.0 (cups at |x| 0.15–0.19).
Face: chin z 0.669, mouth (painted closed smile) x ±0.034, z 0.703–0.723; eyes x ±0.080, z 0.746–0.794.

```py
dict(sw=0.158, arm=(0.54, 0.66), arm_pad=0.01, crotch=0.31, neck=0.63, tip=0.46,
     hood_to_body=False, hair_to_head=False, hood_grey_top=0.71, below_chin=0.669, plug_band=0.015,
     mouth=(-0.034, 0.034, 0.703, 0.723), eyes=(-0.080, 0.080, 0.746, 0.794),
     mouth_dark=(0.25, 0.11, 0.085), mouth_red=(0.78, 0.32, 0.26),
     skin_cheeks=True, follow_face=True, local_fill=True, local_caps=True,
     tex_export=2048, jpeg_q=(85, 80), max_bytes=1_300_000,
     island_min=0.004, drop_walls=True, keep_orient=True, src_normals=True,
     collar_sink=(0.62, 0.10))
```

None of v2's `hood_to_body` / `hood_band` / `back_clean` / `chin` / wide plug bands (the white shoulder flap came from
those). Hood: grey faces below z 0.71 and everything non-skin below the chin go to the **body** (`hood_grey_top`,
`below_chin`). Headphones and hair stay with the **head** (they turn with it).

New opt-in keys (Lola/Ziyo don't set them, so they build as before):

- `island_min 0.004`: t4's curls, pockets and laces are small separate blocks; the default 3 cm dropped 210 head faces.
- `drop_walls`: closed blocks that touch along an edge share it after the weld (4 faces on one edge). The fin cut used
  to delete their big outer faces and fill the hole with stray colours: a grey patch on the back of the hair.
  `_split_fins` now gives every solid its own copy of the shared edge.
- `keep_orient`: `recalc_face_normals` guessed wrong on 1–5 % of the faces (head 74, body 205) of the self-intersecting hair and pocket
  blocks. Faces still on the source surface take the source's side.
- `src_normals`: the source ships its own split normals. Our weld + 30° Auto Smooth smeared them into diagonal
  light/dark triangles on every hair block. Now each part takes the source's corner normals (nearest source face,
  nearest corner). Caps/fills stay flat, and the mouth/lid quads take the head's normals under them (else a lighter
  box shows around the mouth).
- `collar_sink`: the body's wide open loop around the neck is closed by a fan to a point 10 cm down inside the torso
  (behind the neck), in the body's dark lid colour. `holes_fill` used to stretch a flat grey sheet across the collar
  opening, in front of the neck (a pale strip under the chin).

## Face

Like v2: `mouth_rest` = the painted closed smile (crop of the flat face render), `mouth_0..3` closed → wide in the
face's own ink/red/teeth colours, `lid_L`/`lid_R` with cheek skin and a dark line, all tilted to the face
(`follow_face`). No dark chin: the chin underside is skin, and the hood below it belongs to the body.

## Colour check (AgX)

`tools/blender/compare.html` (new): source GLB ×770 vs the shipped GLB in three.js with the lesson's lights,
NeutralToneMapping 1.18, roughness 0.85 (`tutor3d.ts` / `load.ts` settings), orthographic, 1:1 stage px.
`t4_threejs_source_vs_glb.jpg`: front, side, back, headphones, hood, hand. Hair, headphones and hood match the source.
The hand row differs only by pose: the source is in T-pose, the GLB arm hangs.

Hair, median of the rendered pixels: texture (182, 58, 22), hue 13.5°; in the app (three.js) (215, 63, 11), 15.3°;
portraits (AgX MHC + the 4 Dec `blokbek_clean_face` saturation 1.35) (203, 71, 22), 16.2°; AgX without that node
(203, 76, 40), 13.3° but greyer (saturation 0.80 vs 0.89). Our GLB and the source give identical AgX renders. The
portraits keep the saturation node, because it matches what the learner sees in the lesson and keeps the skin warm.
They show red hair with shaded blocks, not flat orange.

## Portraits

`headless.py portraits blokbek` (AgX MHC, key/fill/rim, `clean_face.apply(smile=False)`), then `fit_portraits.py`
into the v2 files' boxes (scales 0.94–1.00, same top edge and centre), then `node scripts/characters-manifest.mjs`.
18 PNG + 18 WebP in `public/characters/`, 8 WebP in `public/ui/`, same names and sizes
(`t4_portraits_before_after.jpg`). `blokbek_sig_*` and `ui/blokbek_board.webp` were not touched, as before.

## `src/config/characters.ts`

Only the blokbek `voxel` (fallback / silhouette) changed, with colours sampled from the t4 texture: hair `#b63a16`,
style `volume` (big curls), light grey hoodie `#c4b6ba` / `#a8999e` with dark cuffs, no To2 print and no ikat hem,
dark pants, light sneakers, `headphones` (over-ear) instead of `neckphones`. Skin and every other field are unchanged.

## In the app (mock mode, `pnpm dev`, before = branch HEAD in a worktree, after = this change)

- `t4_bench_m.jpg` / `t4_bench_d.jpg`: `/dev/tutor` at 390×844 and 1280×800: talking (mouth frame), wave, turn to the
  board, walking, writing (IK error 0.0). 18k tris, 19 draw calls (v2: 23k).
- `t4_lesson_m.jpg` / `t4_lesson_d.jpg`: `/lesson/frac-add-unlike` with a Blokbek guest (writing at the board,
  walking, talking).
- `t4_tutors_picker_m.jpg` / `t4_tutors_picker_d.jpg`: `/tutors` (live 3D hero + cards) and `/onboarding?s=tutor`.
- The fps in the bench screenshots is software rendering in the container (SwiftShader), not a device number.

## Anything off / for the owner

- The 2048 px texture is 4× the GPU memory of the old 1024 px one (~22 MB RGBA with mips vs ~5.6 MB). It's per character
  (`tex_export`), so it's a one-line change if a cheap Android struggles.
- At very close range, thin light slivers of the hood lining remain at the sides of the neck (the source's own hood
  geometry around the cut). They're invisible at lesson size.
- The rest-mouth frame is flat colour on a slightly graded painted face, so a faint edge can show in a 5× close-up.
- The lesson e2e specs were not re-run for t4 (v2 passed 19/19 + 5/5; this change touches only assets, the voxel
  fallback colours and the Blender scripts). tsc and vitest pass.

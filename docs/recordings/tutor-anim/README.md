# Tutor animation: before / after

"Before" is the v4 classroom prototype's motion (`docs/design/buddy-design-v4/prototype/index.html`, Ziyo).
"After" is the tutor runtime `src/lib/tutor` on `/dev/tutor?bare=1` (Ziyo, Lola, Blokbek). Recorded with Playwright
(headless Chromium, ANGLE D3D11 GPU GL). 0 VoiceLab credits: the talk clip uses a generated test tone.

| Clip | Before (prototype) | After (`src/lib/tutor`) |
|---|---|---|
| Idle | `before-idle.webm` (first ~1.5 s is the page loading) | `after-idle.webm`: breathing, weight shift, head drift, blinks, eye darts |
| Talk | `before-talk.webm`: sine-driven mouth, fixed nod | `after-talk.webm`: analyser lip-sync (mouth_0..3, attack/release, rest at the end), beat nods, then `askQuestion` → looks at the answers |
| Walk | in `before-walk-write.webm` (the body slides to the board, legs on a fixed timer) | `after-walk.webm`: turn with anticipation, strides tied to distance (no foot sliding), arm counter-swing, eased start/stop |
| Write | `before-walk-write.webm` (planar IK, back view) | `after-write.webm`: sidestep before the pen goes down, in-air approach, the chalk exactly on the stroke (ink is drawn from the real chalk tip), pen up between strokes, hip bend for the low row, glance back at the learner |
| Gestures | `before-gestures.webm`: wave / point / jump | `after-gestures.webm`: wave, cheer (squash and stretch jump), think (slow blink), then calm mode (cheer at 30 %, no jump) |

Re-record (needs a mock dev server, e.g. `pnpm exec vite dev --port 5213 --strictPort`, no `.dev.vars`):

```
node docs/recordings/tutor-anim/record.mjs before
node docs/recordings/tutor-anim/record.mjs after http://localhost:5213
node docs/recordings/tutor-anim/record.mjs fps   http://localhost:5213   # GL=swiftshader for software GL
```

## Performance (1 Dec 2026, this laptop: AMD Radeon integrated GPU)

Chrome 4× CPU throttle, 390×844 at DPR 2, scripted walk + write + talk + cheer, 12 s per tutor:

| GL | Ziyo | Lola | Blokbek | Frame p95 | `controller.update` p50 / p95 (throttled) |
|---|---|---|---|---|---|
| GPU (ANGLE D3D11) | 58.8 fps | 59.8 fps | 59.5 fps | 16.8 ms | 0.6 / 1.4–1.5 ms |
| SwiftShader (software GL) | 23.4 fps | 22.7 fps | 24.1 fps | 66–83 ms | 0.9–1.0 / 2.3–3.0 ms |

18–19 draw calls, ≈ 30k triangles per tutor. With software GL the rasteriser is the bottleneck; the controller stays
under 1 ms per frame even at 4× throttle. Not measured on a real Android phone yet.

**Allocations:** `update()` creates no objects, arrays or closures (fixed `Float32Array` pose buffers, scratch vectors,
module-level IK temporaries). The CDP sampling heap profiler still shows ≈ 0.3–0.6 KB per frame of V8 *number boxing*:
doubles returned from calls that are not inlined (`noise1`, `lookAngles`, `Math.hypot`). That is ≈ 36 KB/s at 60 fps,
which means a sub-millisecond young-generation scavenge every few tens of seconds.

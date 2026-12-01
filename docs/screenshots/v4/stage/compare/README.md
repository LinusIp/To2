# Prototype vs ClassroomStage (390×844)

`side-*.png`: the prototype (`docs/design/buddy-design-v4/prototype/index.html`) next to the stage, playing the same 3 × 5 lesson
(`/dev/stage?proto=1`). Made by `node scripts/proto-compare.mjs` (the prototype from a local harness: three.js from node_modules,
a DRACOLoader, the repo GLBs as `tutor-<id>.glb.txt`). Recordings: `docs/recordings/stage/compare-prototype.webm`, `compare-stage.webm`.

**These shots were taken BEFORE the user's fixed-camera decision (1 Dec):** the stage side still pushes in while writing.

## Intended differences (now)
- **Camera: fixed.** The user decided "the camera stays the same all the time, without zooming in". The prototype pushes in on the
  board while writing (`setZoom('write')`); the lesson now keeps ONE framing for rest / writing / question / answer, in normal and
  calm mode — see `docs/screenshots/v4/stage/fixed/` (four states, identical transform, checked by `scripts/fixed-camera-shots.mjs`
  and `e2e/stage-lesson.spec.ts`). The framing shows the board ~6 % larger than the prototype's rest view, with the tutor fully in view
  left of the board's writing.
- **Chalk:** single strokes written by hand (CLAUDE.md §5b); the prototype reveals a font.
- **Right answer:** the mockup's green "To‘g‘ri!" sheet covers the green tile; the answer is chalked after "Davom etish".
- **Karaoke colours:** unspoken words are `mut` (WCAG AA 5.0:1), not the prototype's `#c3c8d1` (1.7:1).

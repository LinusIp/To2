// The tutors' reach at the lesson's front spot (QA B4: the tutor must never cover chalk). Measured with
// scripts/tutor-envelope.mjs (Ziyo, Lola, Blokbek; feet at image y 1150, height 648 px, every look, talking, the
// question/wrong events and the calm gestures: think, nod, shake, shrug, thumbsUp, encourage), as the furthest reach
// right / left of the front spot (image px) in 40 px bands of image y. The big arm swings (wave, point, cheer,
// celebrate, the answerRight cheer) reach ~330 px and are swapped for calm ones at the front spot (stage tutor wrapper).
// Re-measure after changing the tutor models or the gestures.
export const ENVELOPE_FEET_Y = 1150;
export const ENVELOPE_HEIGHT = 648;
/** the TUTOR_HEIGHT the envelope was measured at (the models' real height comes out ~1 % taller) */
export const ENVELOPE_AT_TUTOR_HEIGHT = 640;
/** [y0, y1, reach right, reach left] at ENVELOPE_HEIGHT */
export const FRONT_ENVELOPE: readonly (readonly [number, number, number, number])[] = [
  [460, 500, 82, 71],
  [500, 540, 140, 139],
  [540, 580, 160, 149],
  [580, 620, 164, 153],
  [620, 660, 163, 154],
  [660, 700, 219, 182],
  [700, 740, 236, 193],
  [740, 780, 239, 213],
  [780, 820, 240, 215],
  [820, 860, 238, 215],
  [860, 900, 230, 201],
  [900, 940, 215, 197],
  [940, 980, 148, 121],
  [980, 1020, 141, 109],
  [1020, 1060, 127, 119],
  [1060, 1100, 146, 133],
  [1100, 1140, 164, 133],
  [1140, 1180, 165, 129],
];

/** The envelope for a tutor `height` px tall (real model height) standing at image x `fx`, feet at image y `feetY`. */
export function frontEnvelope(fx: number, height: number, margin = 6, feetY = ENVELOPE_FEET_Y): { x0: number; x1: number; y0: number; y1: number }[] {
  const s = height / ENVELOPE_HEIGHT;
  return FRONT_ENVELOPE.map(([y0, y1, r, l]) => ({
    x0: fx - l * s - margin,
    x1: fx + r * s + margin,
    // a point d px above the feet sits d·s above them on a scaled tutor
    y0: feetY - (ENVELOPE_FEET_Y - y0) * s,
    y1: feetY - (ENVELOPE_FEET_Y - y1) * s,
  }));
}

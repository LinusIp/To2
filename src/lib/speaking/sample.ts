// Keyframe sampling for the speaking clips (no allocation per call).
import { ease } from "@/lib/tutor/math";
import type { Clip, Key } from "@/lib/tutor/gestures";

/** Value of a key track at time t (ms): eased between keys, held before the first / after the last. */
export function sampleKeys(keys: readonly Key[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  let i = 1;
  while (i < keys.length && keys[i][0] < t) i++;
  const a = keys[i - 1];
  const b = keys[i];
  const span = b[0] - a[0];
  const u = span > 0 ? (t - a[0]) / span : 1;
  return a[1] + (b[1] - a[1]) * ease(b[2] ?? "inOut", u);
}

/** Write every track of `clip` at time t into `out` (channels the clip doesn't use are left alone). */
export function sampleClipInto(clip: Clip, t: number, out: Float32Array) {
  for (let k = 0; k < clip.tracks.length; k++) out[clip.tracks[k][0]] = sampleKeys(clip.tracks[k][1], t);
}

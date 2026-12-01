// Two-bone IK for the writing arm (shoulder shW → elbow elW → chalk tip chalkW), generalising the
// prototype's planar `writeIK` to 3D: the elbow bends forward around its local X axis (law of
// cosines), then the shoulder aims the whole chain at the target and twists it so the elbow hangs
// towards a pole (down and back), like a real arm writing on a wall. Module-level temporaries:
// no allocation per call.
import * as THREE from "three";

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _e = new THREE.Vector3();
const _p = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qt = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);

export interface IKResult {
  /** shoulder rotation (relative to the shoulder's parent) */
  sh: THREE.Quaternion;
  /** elbow rotation (relative to the shoulder) */
  el: THREE.Quaternion;
  /** distance to the target was beyond reach (the arm is fully stretched) */
  stretched: boolean;
}

/**
 * Solve. All vectors are in the shoulder's PARENT frame except `upper` and `fore`, which are the
 * rest-pose offsets (elW.position in shoulder space, chalkW.position in elbow space).
 * @param shoulder shoulder pivot
 * @param target   where the chalk tip must go
 * @param pole     direction the elbow should point to (unit not required)
 */
export function solveTwoBone(
  out: IKResult,
  shoulder: THREE.Vector3,
  target: THREE.Vector3,
  upper: THREE.Vector3,
  fore: THREE.Vector3,
  pole: THREE.Vector3,
): IKResult {
  const L1 = upper.length();
  const L2 = fore.length();
  _d.subVectors(target, shoulder);
  const raw = _d.length();
  const D = Math.min(Math.max(raw, Math.abs(L1 - L2) + 1e-3, 1e-3), (L1 + L2) * 0.999);
  out.stretched = raw > (L1 + L2) * 0.999;
  // interior elbow angle C; bend = π − C (0 = straight arm)
  const cosC = (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2);
  const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, cosC)));
  // forearm swings forward (+Z) = negative rotation around X
  out.el.setFromAxisAngle(X, -bend);
  // chain vector in shoulder space with that bend
  _v.copy(fore).applyQuaternion(out.el).add(upper);
  // aim: rotate the chain vector onto the target direction
  if (raw < 1e-6) _d.set(0, -1, 0);
  _d.normalize();
  _a.copy(_v).normalize();
  _q.setFromUnitVectors(_a, _d);
  // twist around the aim axis so the elbow points to the pole
  _e.copy(upper).applyQuaternion(_q); // elbow offset after aiming
  _a.copy(_e).addScaledVector(_d, -_e.dot(_d)); // elbow ⟂ aim
  _b.copy(pole).addScaledVector(_d, -_p.copy(pole).dot(_d)); // pole ⟂ aim
  if (_a.lengthSq() > 1e-8 && _b.lengthSq() > 1e-8) {
    _a.normalize();
    _b.normalize();
    let ang = Math.acos(Math.min(1, Math.max(-1, _a.dot(_b))));
    if (_p.crossVectors(_a, _b).dot(_d) < 0) ang = -ang;
    _qt.setFromAxisAngle(_d, ang);
    _q.premultiply(_qt);
  }
  out.sh.copy(_q);
  return out;
}

export const newIKResult = (): IKResult => ({ sh: new THREE.Quaternion(), el: new THREE.Quaternion(), stretched: false });

/** Joints for a boss that really moves. The points of the model follow them on the graphics chip. */
import { Matrix4, Quaternion, Vector3 } from 'three';

export type Triple = readonly [x: number, y: number, z: number];

export interface Joint {
  parent?: number;
  /** Where it turns, and where the limb ends, in the model as it was made. */
  from: Triple;
  to: Triple;
  /** Thickness of the limb at both ends: points inside it follow this joint. */
  thick: readonly [number, number];
}

/** Every joint has at most this many others sharing a point with it. */
const SHARED = 4;

export interface Skin { joints: Uint8Array; weights: Uint8Array }

/** Divides points over the joints: each point follows what is nearest, and between two limbs a bit of both. */
export function skinOf(joints: readonly Joint[], positions: ArrayLike<number>): Skin {
  const count = positions.length / 3;
  const skin: Skin = { joints: new Uint8Array(count * SHARED), weights: new Uint8Array(count * SHARED) };
  const point = new Vector3(), from = new Vector3(), way = new Vector3();
  for (let i = 0; i < count; i++) {
    const near = joints.map((joint, index) => {
      point.fromArray(positions as number[], i * 3);
      from.set(...joint.from);
      way.set(...joint.to).sub(from);
      point.sub(from);
      const along = Math.min(1, Math.max(0, point.dot(way) / way.lengthSq()));
      const thick = joint.thick[0] + (joint.thick[1] - joint.thick[0]) * along;
      const away = Math.max(0, point.addScaledVector(way, -along).length() - thick);
      return { index, pull: 1 / (away + 0.16) ** 4 };
    }).sort((a, b) => b.pull - a.pull).slice(0, SHARED);
    const sum = near.reduce((total, { pull }) => total + pull, 0);
    // Whole numbers that add up to exactly 255, or a point would drift away from its limb.
    let left = 255;
    near.forEach(({ index, pull }, n) => {
      const share = Math.min(left, Math.round((255 * pull) / sum));
      skin.joints[i * SHARED + n] = index;
      skin.weights[i * SHARED + n] = share;
      left -= share;
    });
    skin.weights[i * SHARED]! += left;
  }
  return skin;
}

/** Turns joint `index` to `turn` and moves its beginning to `at`, both in the space of the whole figure. */
export function placeJoint(out: Matrix4, joint: Joint, at: Vector3, turn: Quaternion): Matrix4 {
  const home = new Vector3(...joint.from).applyQuaternion(turn);
  return out.makeRotationFromQuaternion(turn).setPosition(at.x - home.x, at.y - home.y, at.z - home.z);
}

export interface ArmPlace { elbow: Vector3; hand: Vector3; upper: Quaternion; fore: Quaternion }

/** Bends an arm of two limbs so that the hand gets to `goal`, or as near as it can, with the elbow towards `hint`. */
export function bendArm(upper: Joint, fore: Joint, goal: Vector3, hint: Vector3): ArmPlace {
  const shoulder = new Vector3(...upper.from);
  const restUpper = new Vector3(...upper.to).sub(shoulder);
  const restFore = new Vector3(...fore.to).sub(new Vector3(...fore.from));
  const a = restUpper.length(), b = restFore.length();
  const way = goal.clone().sub(shoulder);
  const length = Math.min((a + b) * 0.995, Math.max(Math.abs(a - b) * 1.03, way.length()));
  way.normalize();
  const along = (a * a - b * b + length * length) / (2 * length);
  const out = hint.clone().addScaledVector(way, -hint.dot(way));
  if (out.lengthSq() < 1e-6) out.set(0, -1, 0).addScaledVector(way, way.y);
  out.normalize();
  const elbow = shoulder.clone().addScaledVector(way, along).addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along)));
  const hand = shoulder.clone().addScaledVector(way, length);
  const turnUpper = new Quaternion().setFromUnitVectors(restUpper.clone().normalize(), elbow.clone().sub(shoulder).normalize());
  // The lower arm takes over the turn of the upper arm first, so the elbow does not wring.
  const carried = restFore.clone().normalize().applyQuaternion(turnUpper);
  const turnFore = new Quaternion().setFromUnitVectors(carried, hand.clone().sub(elbow).normalize()).multiply(turnUpper);
  return { elbow, hand, upper: turnUpper, fore: turnFore };
}

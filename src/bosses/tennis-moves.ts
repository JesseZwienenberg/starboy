/** How the Tennisser moves. His racket is in the hand on the left of the picture; the player stands towards +z. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { AttackMotion } from '../contracts/fight/index.ts';
import { between, flightOf, type Acting, type Doing, type Key, type Rig, type Stance } from './moves.ts';
import { bendArm, placeJoint, type Joint, type Triple } from './rig.ts';

const HIPS = 0, CHEST = 1, HEAD = 2, UPPER = 3, FORE = 4, RACKET = 5, FREE_UPPER = 6, FREE_FORE = 7;

const joints: readonly Joint[] = [
  { from: [0, -2.6, 0], to: [0, 0.2, 0], thick: [2.2, 1.7] },
  { parent: HIPS, from: [0, 1.2, 0], to: [0, 4.2, 0], thick: [1.6, 2] },
  { parent: CHEST, from: [0, 5.5, -0.1], to: [0, 7.8, 0], thick: [0.75, 1.1] },
  { parent: CHEST, from: [-2.25, 4.35, -0.1], to: [-3.95, 4.95, 0], thick: [0.8, 0.65] },
  { parent: UPPER, from: [-3.95, 4.95, 0], to: [-3.3, 7.9, 1.1], thick: [0.65, 0.45] },
  { parent: FORE, from: [-3.3, 7.95, 1.1], to: [-2.05, 12, 1.4], thick: [0.25, 1.3] },
  { parent: CHEST, from: [2.25, 4.2, 0], to: [3.6, 3.35, 1], thick: [0.8, 0.7] },
  { parent: FREE_UPPER, from: [3.6, 3.35, 1], to: [3.3, 4.6, 4.2], thick: [0.65, 0.4] },
];

/** The racket as it was made: along the handle, and straight out of the strings. */
const ALONG = new Vector3(1.25, 4.05, 0.3).normalize();
const STRINGS = new Vector3(0.34, 0, 0.94);

/** Everything measured from the chest as it stood when the model was made, so the arms come along when he turns. */
interface Pose {
  /** Step aside, up, and towards you. */
  step: Triple;
  /** Turns of the chest and the head: bow, twist, tilt. */
  chest: Triple;
  head: Triple;
  hand: Triple;
  elbow: Triple;
  /** Where the racket points, and where its strings look. */
  racket: Triple;
  strings: Triple;
  free: Triple;
  freeElbow: Triple;
}

const REST: Pose = {
  step: [0, 0, 0], chest: [0.04, -0.12, 0], head: [0.04, 0.1, 0],
  hand: [-3.5, 6.9, 1.7], elbow: [-1, -0.5, -0.2], racket: [0.3, 0.93, 0.12], strings: [0.2, 0, 1],
  free: [2.7, 4.1, 3.7], freeElbow: [1, -0.6, 0],
};
const numbers = (pose: Pose): readonly number[] => Object.keys(REST).flatMap((key) => pose[key as keyof Pose]);
const pose = (change: Partial<Pose>): readonly number[] => numbers({ ...REST, ...change });

const idle = pose({});
const forehandBack = pose({ step: [-0.3, -0.1, -0.3], chest: [0.05, -0.65, 0.06], head: [0, 0.5, 0], hand: [-4.5, 5.6, -0.6], racket: [-0.2, 0.95, -0.2], free: [1.4, 4.8, 4.2] });
const forehand = pose({ step: [0, 0, 0.6], chest: [0.12, 0.2, 0], head: [0.05, -0.1, 0], hand: [-2.7, 3.9, 3.4], racket: [-0.45, 0.75, 0.45], free: [3.4, 4, 2.4] });
const forehandDone = pose({ step: [0.35, 0, 0.3], chest: [0.05, 0.6, -0.06], head: [0, -0.4, 0], hand: [0.5, 6, 3], elbow: [-0.5, 0.2, 0.8], racket: [0.55, 0.8, -0.25], strings: [0.3, 0, 1], free: [3.6, 3.2, 1.6] });
const backhandBack = pose({ step: [0.35, -0.1, -0.2], chest: [0.05, 0.6, -0.06], head: [0, -0.45, 0], hand: [0.8, 5, 2.9], elbow: [-0.4, -0.2, 0.8], racket: [0.55, 0.8, -0.1], free: [2.2, 5, 3.4] });
const backhand = pose({ step: [0, 0, 0.6], chest: [0.12, 0, 0], hand: [-1.6, 4, 3.9], elbow: [-0.8, -0.3, 0.5], racket: [0.72, 0.5, 0.4], free: [3.5, 3.6, 1.8] });
const backhandDone = pose({ step: [-0.3, 0, 0.3], chest: [0.05, -0.45, 0.05], head: [0, 0.35, 0], hand: [-4.2, 6, 1.6], racket: [-0.25, 0.95, 0.1], free: [3.8, 3.2, 0.8] });

const lowBack = pose({ step: [0.5, 0.3, -0.4], chest: [0.12, -0.7, 0.16], head: [-0.1, 0.6, -0.1], hand: [-5.2, 6.9, 0], elbow: [-1, 0.2, -0.6], racket: [-0.88, 0.46, 0.1], free: [1.2, 4.6, 4.3] });
const brush = pose({ step: [-0.1, -0.3, 0.8], chest: [0.1, 0.1, 0.05], hand: [-2.8, 4, 3.4], racket: [-0.5, 0.65, 0.5], free: [3.6, 4, 1.8] });
const brushDone = pose({ step: [0.4, 0.5, 0.5], chest: [-0.12, 0.65, -0.12], head: [0.1, -0.5, 0], hand: [0.2, 8.6, 2.2], elbow: [-0.6, 0.6, 0.8], racket: [0.75, 0.35, -0.6], free: [3.9, 2.8, 0.4] });

const toss = pose({ step: [0.2, 0.2, -0.2], chest: [-0.05, -0.45, 0.05], head: [-0.4, 0.3, 0], hand: [-4.2, 3.2, 0.6], racket: [-0.6, 0.3, 0.7], free: [2.4, 8.4, 2.2], freeElbow: [1, 0, 0.6] });
const trophy = pose({ step: [0.2, 0.5, -0.6], chest: [-0.24, -0.75, 0.2], head: [-0.45, 0.5, 0], hand: [-5.3, 7, -0.2], elbow: [-1, -0.4, -0.4], racket: [-0.05, 0.97, -0.2], free: [2.6, 8.6, 1.6], freeElbow: [1, 0, 0.6] });
const drop = pose({ step: [0.1, 0, -0.3], chest: [-0.2, -0.45, 0.2], head: [-0.4, 0.3, 0], hand: [-3.9, 7.8, -0.6], elbow: [-1, 0.6, -0.2], racket: [-0.5, -0.8, -0.4], free: [3, 6, 2.6] });
const smash = pose({ step: [0, 1.1, 1], chest: [0.12, 0.1, 0.12], head: [0.05, 0, 0], hand: [-2.7, 9.1, 1.6], elbow: [-1, 0.4, 0.2], racket: [0.1, 0.92, 0.38], free: [3.2, 2.8, 2.2] });
const smashDone = pose({ step: [0.1, -0.6, 1.4], chest: [0.55, 0.45, -0.1], head: [-0.25, -0.3, 0], hand: [-0.2, 2.3, 3.8], elbow: [-1, 0.3, 0.3], racket: [0.55, -0.6, 0.55], free: [3.4, 2.4, 0.4] });

const wide = pose({ step: [-0.6, -0.3, -0.2], chest: [0.08, -1, 0.05], head: [0, 0.8, 0], hand: [-5.2, 4.6, -1.2], racket: [-0.9, 0.3, -0.3], free: [1, 4.8, 4.3] });
const aim = pose({ step: [0, 0, 0.6], chest: [0.05, -0.35, 0], head: [0, 0.3, 0], hand: [-2.7, 5.4, 4], racket: [0.15, -0.1, 1], strings: [1, 0.2, 0], free: [2.8, 4.6, 3.6] });
const gather = pose({ step: [0, -0.7, -0.4], chest: [0.35, 0, 0], head: [0.25, 0, 0], hand: [-1.6, 3.6, 3], racket: [0.45, 0.85, 0.25], free: [1.4, 3.8, 3.2] });
const raise = pose({ step: [0, 0.4, 0], chest: [-0.22, 0, 0], head: [-0.3, 0, 0], hand: [-4, 8.4, 1], racket: [-0.2, 0.97, 0.1], free: [4.2, 7.6, 1.4], freeElbow: [1, -0.4, 0] });
const reachBack = pose({ step: [0, -0.2, -0.6], chest: [-0.1, 0.6, 0], head: [0, -0.5, 0], free: [4.8, 5.2, -0.6], freeElbow: [1, 0, -0.5] });
const reach = pose({ step: [0, -0.3, 1.4], chest: [0.35, -0.5, 0], head: [-0.2, 0.4, 0], free: [1.4, 3.9, 5], freeElbow: [1, -0.2, 0] });

/** Racket across the chest, strings towards you, the free hand on its tip: hitting this is a bad idea. */
const ready = pose({ step: [0, 0.4, 0.5], chest: [0.16, 0, 0], head: [0.12, 0, 0], hand: [-3, 5.1, 3.3], elbow: [-1, -0.6, 0], racket: [0.94, 0.34, 0.06], strings: [0, 0.1, 1], free: [2.7, 6.4, 3.2], freeElbow: [1, -0.8, 0] });
/** Out of breath, his weapon hanging, his face still up. */
const open = pose({ step: [0, 0.3, 0.2], chest: [0.4, 0.12, 0.12], head: [-0.2, 0.05, 0.22], hand: [-3.5, 1.3, 1.6], elbow: [-1, 0.2, 0.2], racket: [-0.35, -0.9, 0.25], free: [3, 1.2, 1.9], freeElbow: [1, 0.2, 0.2] });
const broken = pose({ step: [0.5, -0.6, -1.2], chest: [-0.35, 0.3, -0.28], head: [-0.35, 0.2, -0.3], hand: [-5.1, 4.2, 1], elbow: [-0.6, -0.6, 0], racket: [-0.85, 0.2, 0.45], free: [4.9, 5.9, 1.2], freeElbow: [0.6, -0.8, 0] });
const cheer = pose({ step: [0, 0.3, 0], chest: [-0.15, 0.1, 0], head: [-0.25, 0, 0], hand: [-3.4, 8.8, 0.8], racket: [-0.15, 0.98, 0], free: [3.3, 7, 2], freeElbow: [1, -0.8, 0] });

/** He points his racket at you: now it is serious. */
const turned = pose({ step: [0, 0.4, 0.8], chest: [0.1, -0.3, 0], head: [0.12, 0.25, 0], hand: [-3.2, 6.6, 3.6], racket: [-0.1, 0.55, 0.8], strings: [0.3, 0.8, -0.5], free: [3.8, 3.4, 1.4] });

const STANCES: Readonly<Record<Stance, readonly number[]>> = { idle, ready, open, broken, won: cheer, beaten: broken, turned };

/** From the start of the windup to after the blow. The big ones hold still just before it: that is when you act. */
const HEAVY: Readonly<Record<AttackMotion, readonly Key[]>> = {
  swing: [{ at: -1, pose: idle }, { at: -0.55, pose: lowBack }, { at: -0.18, pose: lowBack }, { at: 0, pose: brush, ease: 2 }, { at: 0.22, pose: brushDone }, { at: 0.6, pose: brushDone }],
  smash: [{ at: -1, pose: idle }, { at: -0.72, pose: toss }, { at: -0.38, pose: trophy }, { at: -0.16, pose: trophy }, { at: -0.07, pose: drop }, { at: 0, pose: smash, ease: 1.6 }, { at: 0.2, pose: smashDone }, { at: 0.8, pose: smashDone }],
  throw: [{ at: -1, pose: idle }, { at: -0.5, pose: trophy }, { at: -0.15, pose: trophy }, { at: 0, pose: aim, ease: 2 }, { at: 0.6, pose: aim }],
  sweep: [{ at: -1, pose: idle }, { at: -0.5, pose: wide }, { at: -0.15, pose: wide }, { at: 0, pose: forehand, ease: 2 }, { at: 0.25, pose: forehandDone }, { at: 0.6, pose: forehandDone }],
  beam: [{ at: -1, pose: idle }, { at: -0.6, pose: gather }, { at: -0.2, pose: aim }, { at: 0.8, pose: aim }],
  breath: [{ at: -1, pose: idle }, { at: -0.3, pose: raise }, { at: 0, pose: reach, ease: 2 }, { at: 0.7, pose: reach }],
  summon: [{ at: -1, pose: idle }, { at: -0.6, pose: gather }, { at: 0, pose: raise }, { at: 0.7, pose: raise }],
  gather: [{ at: -1, pose: idle }, { at: -0.5, pose: gather }, { at: 0, pose: gather }, { at: 0.3, pose: raise }],
  grab: [{ at: -1, pose: idle }, { at: -0.5, pose: reachBack }, { at: -0.12, pose: reachBack }, { at: 0, pose: reach, ease: 2 }, { at: 0.5, pose: reach }],
  still: [{ at: -1, pose: idle }, { at: -0.5, pose: ready }, { at: 0, pose: ready }],
};

const SIDES = [[forehandBack, forehand, forehandDone], [backhandBack, backhand, backhandDone]] as const;

/** A rally: forehand, backhand, forehand. Where one blow ends is where the next begins. A quick one stays on one side. */
function rally({ since, until, hits }: Acting, flight: number): readonly number[] {
  const keys: Key[] = [];
  const quick = hits.length > 1 && hits[1]! - hits[0]! < 0.35;
  const sideOf = (i: number): (typeof SIDES)[number] => SIDES[quick ? 0 : i % 2]!;
  hits.forEach((hit, i) => {
    const [back, blow, done] = sideOf(i);
    const room = Math.min(0.5, hits[i + 1] === undefined ? 0.5 : hits[i + 1]! - hit);
    if (i === 0) keys.push({ at: -1, pose: idle }, { at: -0.35, pose: back });
    keys.push({ at: hit, pose: blow, ease: 1.8 });
    if (!quick || hits[i + 1] === undefined) keys.push({ at: hit + room * 0.35, pose: done });
    if (hits[i + 1] !== undefined) keys.push({ at: hit + room * 0.62, pose: sideOf(i + 1)[0] });
  });
  return between(keys, -until + flight, Math.max(0.05, since + until - flight));
}

/** After the last blow he goes back to waiting. */
const FOLLOW = 0.55;

function goal({ stance, acting }: Doing): readonly number[] {
  if (stance === 'broken' || stance === 'beaten' || stance === 'won' || stance === 'turned' || !acting) return STANCES[stance];
  const flight = flightOf(acting);
  const late = -acting.until - (acting.hits.at(-1) ?? 0) + flight;
  // Taking his stance is no blow: he keeps it.
  if (late > (acting.motion === 'still' ? 2 * FOLLOW : FOLLOW)) return STANCES[stance];
  if (acting.light) return rally(acting, flight);
  const windup = Math.max(0.05, acting.since + acting.until - flight);
  return between(HEAVY[acting.motion], -acting.until + flight, windup);
}

export const tennisRig: Rig = {
  joints,
  spots: { strike: { joint: RACKET, at: [-2.1, 11.3, 1.4] }, free: { joint: FREE_FORE, at: [3.3, 4.9, 4.5] } },
  pose(doing, time) {
    const out = [...goal(doing)];
    // He never stands quite still: light on his feet, and panting when he is open.
    const tired = doing.stance === 'open' || doing.stance === 'broken';
    const busy = doing.acting && doing.acting.until > -0.3 ? 0.35 : 1;
    out[0]! += tired ? 0 : Math.sin(time * 1.7) * 0.3 * busy;
    out[1]! += tired ? 0 : Math.abs(Math.sin(time * 3.4)) * 0.16 * busy;
    out[3]! += tired ? Math.sin(time * 5.5) * 0.05 : Math.sin(time * 1.3) * 0.015;
    return out;
  },
  place(values, out) {
    const at = (index: number): Vector3 => new Vector3(values[index * 3], values[index * 3 + 1], values[index * 3 + 2]);
    const turn = (index: number): Quaternion => new Quaternion().setFromEuler(new Euler(values[index * 3], values[index * 3 + 1], values[index * 3 + 2], 'YXZ'));
    const none = new Quaternion();
    const step = at(0), chestTurn = turn(1);

    // The hips take part of every turn, or he would wring in the middle.
    const hipTurn = none.clone().slerp(chestTurn, 0.35);
    placeJoint(out[HIPS]!, joints[HIPS]!, new Vector3(...joints[HIPS]!.from).add(step), new Quaternion().setFromEuler(new Euler(0, new Euler().setFromQuaternion(hipTurn, 'YXZ').y, 0)));
    const chest = placeJoint(out[CHEST]!, joints[CHEST]!, new Vector3(...joints[CHEST]!.from).add(step), chestTurn);
    placeJoint(out[HEAD]!, joints[HEAD]!, new Vector3(...joints[HEAD]!.from), turn(2)).premultiply(chest);

    const arm = bendArm(joints[UPPER]!, joints[FORE]!, at(3), at(4));
    placeJoint(out[UPPER]!, joints[UPPER]!, new Vector3(...joints[UPPER]!.from), arm.upper).premultiply(chest);
    placeJoint(out[FORE]!, joints[FORE]!, arm.elbow, arm.fore).premultiply(chest);
    placeJoint(out[RACKET]!, joints[RACKET]!, arm.hand, racketTurn(at(5), at(6))).premultiply(chest);

    const free = bendArm(joints[FREE_UPPER]!, joints[FREE_FORE]!, at(7), at(8));
    placeJoint(out[FREE_UPPER]!, joints[FREE_UPPER]!, new Vector3(...joints[FREE_UPPER]!.from), free.upper).premultiply(chest);
    placeJoint(out[FREE_FORE]!, joints[FREE_FORE]!, free.elbow, free.fore).premultiply(chest);
  },
};

/** The turn that takes the racket from how it was made to pointing along `along` with its strings towards `strings`. */
function racketTurn(along: Vector3, strings: Vector3): Quaternion {
  return basis(along, strings).multiply(HOME.clone().invert());
}
function basis(along: Vector3, strings: Vector3): Quaternion {
  const y = along.clone().normalize();
  const z = strings.clone().addScaledVector(y, -strings.dot(y));
  if (z.lengthSq() < 1e-4) z.set(0, 0, 1).addScaledVector(y, -y.z);
  z.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z));
}
const HOME = basis(ALONG, STRINGS);

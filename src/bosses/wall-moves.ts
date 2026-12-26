/** How De Muur moves: slowly, with his whole weight behind it. The player stands towards +z. */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { AttackMotion } from '../contracts/fight/index.ts';
import { between, flightOf, type Doing, type Key, type Rig, type Stance } from './moves.ts';
import { bendArm, placeJoint, type Joint, type Triple } from './rig.ts';

const HIPS = 0, CHEST = 1, HEAD = 2, UPPER_L = 3, FORE_L = 4, UPPER_R = 5, FORE_R = 6, RIDGE_L = 7, RIDGE_R = 8, STONES = 9;

const mirrored = ({ from, to, ...joint }: Joint, parent: number): Joint => ({ ...joint, parent, from: [-from[0], from[1], from[2]], to: [-to[0], to[1], to[2]] });
const upper: Joint = { parent: CHEST, from: [-3.9, 7.1, 0.1], to: [-6.5, 5.9, 0.4], thick: [1.3, 1.1] };
const fore: Joint = { parent: UPPER_L, from: [-6.5, 5.9, 0.4], to: [-9.9, 4.5, 1], thick: [1.1, 1.35] };
/** The mountain on his back is part of his chest, but too wide to find that out by itself. */
const ridge: Joint = { parent: CHEST, from: [-5.2, 9, -0.3], to: [-1.4, 11.6, -1.5], thick: [0.7, 0.9] };
/** The four spare stones, as they stand beside him in `tools/models/the-wall.ts`. */
const spare: readonly Triple[] = [[-17, 8, 0], [17, 8, 0], [-17, 3, 0], [17, 3, 0]];

const joints: readonly Joint[] = [
  { from: [0, -2.6, 0], to: [0, 3, -0.3], thick: [3.6, 3.1] },
  { parent: HIPS, from: [0, 3, -0.4], to: [0, 8, -0.8], thick: [3, 2.9] },
  { parent: CHEST, from: [0, 7.6, 0.9], to: [0, 9.5, 1.1], thick: [1.1, 1.1] },
  upper, fore, mirrored(upper, CHEST), mirrored(fore, UPPER_R),
  ridge, mirrored(ridge, CHEST),
  ...spare.map(([x, y, z]): Joint => ({ parent: CHEST, from: [x - 0.5, y, z], to: [x + 0.5, y, z], thick: [1.5, 1.5] })),
];

/** Where a stone ends up when he stacks it on himself: place and turn, in the space of his chest. */
const STACKED: readonly { at: Triple; turn: Triple }[] = [
  { at: [-4.8, 7.7, 0.9], turn: [-0.45, -0.6, 0.35] },
  { at: [4.8, 7.7, 0.9], turn: [-0.45, 0.6, -0.35] },
  { at: [0, 6, 1.75], turn: [-0.12, 0, 0.04] },
  { at: [0, 3.4, 1.65], turn: [0.1, 0, -0.05] },
];

/** Everything measured from the chest as it stood when the model was made. */
interface Pose {
  /** Step aside, up, and towards you. */
  step: Triple;
  /** Turns of the chest and the head: bow, twist, tilt. */
  chest: Triple;
  head: Triple;
  /** The arm on the left of the picture strikes, the other one helps. */
  left: Triple;
  leftElbow: Triple;
  right: Triple;
  rightElbow: Triple;
}

const REST: Pose = {
  step: [0, 0, 0], chest: [0.04, 0, 0], head: [0.02, 0, 0],
  left: [-5.2, 2.5, 3], leftElbow: [-1, 0.1, -0.5], right: [5.2, 2.5, 3], rightElbow: [1, 0.1, -0.5],
};
const pose = (change: Partial<Pose>): readonly number[] => Object.keys(REST).flatMap((key) => [...({ ...REST, ...change })[key as keyof Pose]]);
const LENGTH = 21;

const idle = pose({});
/** The fist above his head. */
const lifted = pose({ step: [0.4, 0.2, -0.6], chest: [-0.16, -0.42, 0.1], head: [0.14, 0.36, 0], left: [-5.3, 11, -0.4], leftElbow: [-1, -0.3, -0.4], right: [4.4, 3.4, 3.6] });
const highest = pose({ step: [0.5, 0.5, -0.9], chest: [-0.24, -0.5, 0.14], head: [0.2, 0.42, 0], left: [-4.8, 12, -0.9], leftElbow: [-1, -0.3, -0.4], right: [4.2, 3.2, 3.8] });
const pounded = pose({ step: [0.2, -0.3, 1.8], chest: [0.42, 0.34, -0.06], head: [-0.32, -0.22, 0], left: [-1.6, 2.6, 5.6], leftElbow: [-1, 0.5, 0], right: [5.4, 3.4, 0.6] });
/** The whole arm, further back every turn. */
const drawn = pose({ step: [0.3, 0, -0.3], chest: [0.02, -0.4, 0.04], head: [0, 0.35, 0], left: [-7.8, 6.4, -0.4], leftElbow: [-0.6, 0.3, -1], right: [3.6, 4.2, 4] });
const drawnFar = pose({ step: [0.9, 0.3, -1.1], chest: [-0.1, -0.6, 0.16], head: [0.02, 0.55, -0.04], left: [-8.2, 10.6, -1.2], leftElbow: [-0.6, -0.4, -1], right: [5, 3.4, 3.8] });
const sweeping = pose({ step: [0, -0.2, 1.8], chest: [0.24, 0.1, 0], head: [-0.16, -0.05, 0], left: [-3.4, 3.6, 5.6], leftElbow: [-1, 0.3, 0.2], right: [5.4, 3.6, 0] });
const swept = pose({ step: [-0.5, -0.4, 1.5], chest: [0.26, 0.5, -0.1], head: [-0.16, -0.36, 0], left: [0.2, 3, 5.9], leftElbow: [-1, 0.4, 0.4], right: [5.6, 3.6, 0] });

const inhaled = pose({ step: [0, 0.3, -0.9], chest: [-0.24, 0, 0], head: [-0.12, 0, 0], left: [-6.6, 4.4, -0.4], right: [6.6, 4.4, -0.4] });
const blown = pose({ step: [0, 0, 1.4], chest: [0.3, 0, 0], head: [-0.24, 0, 0], left: [-6, 3.2, 0.4], right: [6, 3.2, 0.4] });
/** Both fists in the ground, for what lies there. */
const digging = pose({ step: [0, -0.5, 0.4], chest: [0.28, 0, 0], head: [-0.22, 0, 0], left: [-4.6, 0.9, 3], right: [4.6, 0.9, 3] });
const heaved = pose({ step: [0, 0.3, 0], chest: [-0.1, 0, 0], head: [0.06, 0, 0], left: [-3.4, 7, 4.4], leftElbow: [-1, -0.5, 0], right: [3.4, 7, 4.4], rightElbow: [1, -0.5, 0] });
/** Nothing gets past this. */
const closed = pose({ step: [0, 0, 0.3], chest: [0.1, 0, 0], head: [0.06, 0, 0], left: [-0.9, 4.2, 4], leftElbow: [-1, -0.2, 0.1], right: [0.9, 5.4, 4.2], rightElbow: [1, -0.2, 0.1] });

/** Leaning on the fist that is still stuck in the ground. */
const open = pose({ step: [-0.3, -0.2, 1], chest: [0.36, 0.3, -0.16], head: [-0.26, -0.2, 0.14], left: [-2.2, 1.5, 4.8], leftElbow: [-1, 0.4, 0], right: [5.6, 1.6, 1] });
const broken = pose({ step: [0.7, -0.6, -1.6], chest: [-0.32, 0.22, -0.24], head: [-0.3, 0.16, -0.24], left: [-8, 8.8, 1.2], leftElbow: [-0.4, -1, 0], right: [7.6, 4.6, 2.4], rightElbow: [0.5, -1, 0] });
/** Something in him gives way, and what was inside comes out. */
const turned = pose({ step: [0, 0.5, 0.6], chest: [-0.28, 0, 0], head: [-0.2, 0, 0], left: [-8, 9.4, 1], leftElbow: [-0.3, -1, -0.3], right: [8, 9.4, 1], rightElbow: [0.3, -1, -0.3] });

const STANCES: Readonly<Record<Stance, readonly number[]>> = { idle, ready: closed, open, broken, won: closed, beaten: broken, turned };

const MOVES: Readonly<Record<AttackMotion, readonly Key[]>> = {
  smash: [{ at: -1, pose: idle }, { at: -0.55, pose: lifted }, { at: -0.3, pose: lifted }, { at: -0.1, pose: highest }, { at: 0, pose: pounded, ease: 2.4 }, { at: 0.8, pose: pounded }],
  sweep: [{ at: -1, pose: idle }, { at: -0.55, pose: drawnFar }, { at: -0.1, pose: drawnFar }, { at: 0, pose: sweeping, ease: 2.4 }, { at: 0.16, pose: swept }, { at: 0.8, pose: swept }],
  swing: [{ at: -1, pose: idle }, { at: -0.55, pose: drawn }, { at: -0.12, pose: drawn }, { at: 0, pose: sweeping, ease: 2 }, { at: 0.2, pose: swept }, { at: 0.6, pose: swept }],
  throw: [{ at: -1, pose: idle }, { at: -0.55, pose: digging }, { at: -0.15, pose: lifted }, { at: 0, pose: pounded, ease: 2 }, { at: 0.6, pose: pounded }],
  grab: [{ at: -1, pose: idle }, { at: -0.5, pose: inhaled }, { at: -0.12, pose: inhaled }, { at: 0, pose: closed, ease: 2 }, { at: 0.6, pose: closed }],
  breath: [{ at: -1, pose: idle }, { at: -0.5, pose: inhaled }, { at: -0.12, pose: inhaled }, { at: 0, pose: blown, ease: 1.6 }, { at: 0.9, pose: blown }],
  beam: [{ at: -1, pose: idle }, { at: -0.5, pose: inhaled }, { at: 0, pose: blown }, { at: 0.8, pose: blown }],
  summon: [{ at: -1, pose: idle }, { at: -0.5, pose: digging }, { at: 0, pose: turned }, { at: 0.7, pose: turned }],
  gather: [{ at: -1, pose: idle }, { at: -0.5, pose: digging }, { at: -0.1, pose: digging }, { at: 0.25, pose: heaved }, { at: 1.1, pose: heaved }],
  still: [{ at: -1, pose: idle }, { at: -0.5, pose: closed }, { at: 0, pose: closed }],
};
const FOLLOW = 0.8;

const mix = (a: readonly number[], b: readonly number[], share: number): readonly number[] => a.map((value, i) => value + (b[i]! - value) * share);

function goal({ stance, acting, gathering }: Doing): readonly number[] {
  if (stance === 'broken' || stance === 'beaten' || stance === 'won' || stance === 'turned') return STANCES[stance];
  if (gathering !== undefined) return mix(drawn, drawnFar, gathering);
  if (!acting) return STANCES[stance];
  const flight = wallRig.flight!(acting);
  if (-acting.until - (acting.hits.at(-1) ?? 0) + flight > FOLLOW) return STANCES[stance];
  const time = -acting.until + flight;
  const windup = Math.max(0.05, acting.since + acting.until - flight);
  // More than one hit: he pounds again.
  const again = acting.hits.findLast((hit, i) => i > 0 && time > hit - 0.22);
  return again === undefined ? between(MOVES[acting.motion], time, windup) : between(MOVES[acting.motion], time - again, 1.2);
}

export const wallRig: Rig = {
  joints,
  spots: { strike: { joint: FORE_L, at: [-10.4, 4.3, 1.4] }, free: { joint: HEAD, at: [0, 7.9, 2.4] } },
  blows: 'fists',
  // His fist is there at once. Only what he breathes has to travel.
  flight: (acting) => (acting.motion === 'breath' || acting.motion === 'beam' ? flightOf(acting) : 0.12),
  pose(doing, time) {
    const out = [...goal(doing)];
    // Stone does not dance: he only breathes, and trembles while he holds up something heavy.
    const slow = Math.sin(time * 0.9);
    out[1]! += slow * 0.08;
    out[3]! += slow * 0.012;
    if (doing.gathering !== undefined) out[9]! += Math.sin(time * 23) * 0.05 * doing.gathering;
    for (let i = 0; i < spare.length; i++) out.push((doing.stones ?? 0) > i ? 1 : 0);
    return out;
  },
  place(values, out) {
    const at = (index: number): Vector3 => new Vector3(values[index * 3], values[index * 3 + 1], values[index * 3 + 2]);
    const turn = (index: number): Quaternion => new Quaternion().setFromEuler(new Euler(values[index * 3], values[index * 3 + 1], values[index * 3 + 2], 'YXZ'));
    const step = at(0), chestTurn = turn(1);
    const hipTurn = new Quaternion().setFromEuler(new Euler(0, values[4]! * 0.3, 0));
    placeJoint(out[HIPS]!, joints[HIPS]!, new Vector3(...joints[HIPS]!.from).add(step), hipTurn);
    const chest = placeJoint(out[CHEST]!, joints[CHEST]!, new Vector3(...joints[CHEST]!.from).add(step), chestTurn);
    placeJoint(out[HEAD]!, joints[HEAD]!, new Vector3(...joints[HEAD]!.from), turn(2)).premultiply(chest);
    for (const side of [RIDGE_L, RIDGE_R]) out[side]!.copy(chest);
    for (const [high, low, hand] of [[UPPER_L, FORE_L, 3], [UPPER_R, FORE_R, 5]] as const) {
      const arm = bendArm(joints[high]!, joints[low]!, at(hand), at(hand + 1));
      placeJoint(out[high]!, joints[high]!, new Vector3(...joints[high]!.from), arm.upper).premultiply(chest);
      placeJoint(out[low]!, joints[low]!, arm.elbow, arm.fore).premultiply(chest);
    }
    STACKED.forEach((place, i) => {
      const there = values[LENGTH + i]!;
      // They come up from the ground beside him. What he does not use is nowhere to be seen: small, inside him.
      const size = Math.min(1, Math.max(0.0001, there * 1.6));
      const goal = new Vector3(...place.at);
      const from = new Vector3(Math.sign(place.at[0] || spare[i]![0]) * 7, -2, 2);
      const spot = there < 0.004 ? new Vector3(0, 5, -0.5) : from.lerp(goal, there);
      const home = new Vector3(...spare[i]!);
      const matrix = out[STONES + i]!.compose(spot, new Quaternion().setFromEuler(new Euler(...place.turn)), new Vector3(size, size, size));
      matrix.multiply(new Matrix4().makeTranslation(-home.x, -home.y, -home.z)).premultiply(chest);
    });
  },
};

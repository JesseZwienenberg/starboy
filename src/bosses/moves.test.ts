import { readFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ATTACK_MOTIONS } from '../contracts/fight/index.ts';
import { decodeModel } from './model-format.ts';
import { flightOf, type Acting, type Doing } from './moves.ts';
import { bendArm, skinOf } from './rig.ts';
import { tennisRig } from './tennis-moves.ts';

const file = readFileSync(new URL('../../public/models/tennis-player.bin', import.meta.url));
const model = await decodeModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const FRAME = 1 / 60;

/** Everything he does in one attack, frame by frame. */
function* attack(motion: Acting['motion'], light: boolean, windup: number, hits: readonly number[]): Generator<Doing> {
  for (let since = 0; since < windup + hits.at(-1)! + 1.5; since += FRAME) yield { stance: 'idle', acting: { motion, light, since, until: windup - since, hits } };
}

describe('a boss with joints', () => {
  it('shares every point of the model out completely', () => {
    const { joints, weights } = skinOf(tennisRig.joints, model.positions);
    for (let i = 0; i < weights.length; i += 4) {
      expect(weights[i]! + weights[i + 1]! + weights[i + 2]! + weights[i + 3]!).toBe(255);
      expect(joints[i]).toBeLessThan(tennisRig.joints.length);
    }
  });

  it('puts a hand where it is asked, without stretching the arm', () => {
    const upper = tennisRig.joints[3]!, fore = tennisRig.joints[4]!;
    const length = (joint: typeof upper): number => new Vector3(...joint.to).distanceTo(new Vector3(...joint.from));
    for (const goal of [new Vector3(-3, 7, 2), new Vector3(0, 5, 4), new Vector3(-4, 2, -1)]) {
      const { elbow, hand } = bendArm(upper, fore, goal, new Vector3(-1, 0, 0));
      expect(hand.distanceTo(goal)).toBeLessThan(1e-6);
      expect(elbow.distanceTo(new Vector3(...upper.from))).toBeCloseTo(length(upper), 5);
      expect(elbow.distanceTo(hand)).toBeCloseTo(length(fore), 5);
    }
    expect(bendArm(upper, fore, new Vector3(-40, 5, 0), new Vector3(0, 1, 0)).hand.x).toBeGreaterThan(-8);
  });

  it('makes every movement without an impossible pose', () => {
    const matrices = tennisRig.joints.map(() => new Matrix4());
    for (const motion of ATTACK_MOTIONS) for (const doing of attack(motion, false, 2.4, [0])) {
      tennisRig.place(tennisRig.pose(doing, 1), matrices);
      for (const matrix of matrices) {
        expect(matrix.elements.every(Number.isFinite)).toBe(true);
        expect(matrix.determinant()).toBeCloseTo(1, 4);
      }
    }
  });

  it('never jumps from one pose to another', () => {
    const hand = 9;
    for (const doings of [attack('swing', true, 0.8, [0, 0.6, 1.2, 1.8]), attack('smash', false, 2.6, [0]), attack('swing', false, 2.2, [0])]) {
      let last: readonly number[] | undefined;
      for (const doing of doings) {
        // Going back to waiting is smoothed by the figure itself.
        const { acting } = doing;
        if (-acting!.until - acting!.hits.at(-1)! + flightOf(acting!) > 0.5) break;
        const now = tennisRig.pose(doing, 1);
        if (last) expect(Math.hypot(...[0, 1, 2].map((i) => now[hand + i]! - last![hand + i]!))).toBeLessThan(1.9);
        last = now;
      }
    }
  });
});

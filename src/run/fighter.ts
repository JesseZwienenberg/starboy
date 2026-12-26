/** You in a fight, seen from behind: a figure of light that keeps its eyes on the boss. */
import type { Figure, Point } from './walker.ts';

/** Joints in units of his height, feet at 0: hip, neck, head, then knee, foot, elbow and hand, left before right. */
type Joints = readonly [
  hip: Point, neck: Point, head: Point, kneeL: Point, footL: Point, kneeR: Point, footR: Point,
  elbowL: Point, handL: Point, elbowR: Point, handR: Point,
];

export type Act = 'stand' | 'dodge' | 'guard' | 'swing' | 'strike' | 'cast' | 'hurt' | 'kneel' | 'cheer';

const POSES: Readonly<Record<Act, Joints>> = {
  stand: [[0, 0.44], [0.01, 0.76], [0.01, 0.88], [-0.15, 0.24], [-0.19, 0.01], [0.15, 0.25], [0.2, 0.02], [-0.2, 0.62], [-0.15, 0.8], [0.2, 0.62], [0.17, 0.82]],
  dodge: [[0.06, 0.33], [-0.16, 0.6], [-0.24, 0.7], [-0.14, 0.24], [-0.3, 0.04], [0.26, 0.2], [0.42, 0.01], [-0.36, 0.52], [-0.46, 0.68], [0.02, 0.5], [0.16, 0.4]],
  guard: [[0, 0.38], [0, 0.69], [0, 0.8], [-0.2, 0.22], [-0.24, 0.01], [0.2, 0.22], [0.25, 0.01], [-0.23, 0.66], [-0.08, 0.86], [0.23, 0.66], [0.08, 0.86]],
  strike: [[0.02, 0.45], [0.1, 0.77], [0.14, 0.88], [-0.12, 0.24], [-0.26, 0.01], [0.2, 0.28], [0.2, 0.03], [-0.12, 0.62], [-0.2, 0.48], [0.24, 0.9], [0.27, 1.12]],
  swing: [[0.03, 0.42], [0.12, 0.73], [0.17, 0.84], [-0.16, 0.24], [-0.3, 0.01], [0.21, 0.26], [0.25, 0.02], [-0.08, 0.6], [-0.22, 0.52], [0.31, 0.8], [0.45, 1.0]],
  cast: [[0, 0.46], [0, 0.78], [0, 0.9], [-0.13, 0.24], [-0.17, 0.01], [0.13, 0.24], [0.17, 0.01], [-0.24, 0.84], [-0.2, 1.06], [0.24, 0.84], [0.2, 1.06]],
  hurt: [[0.05, 0.38], [0.17, 0.66], [0.25, 0.75], [-0.08, 0.24], [-0.22, 0.01], [0.2, 0.2], [0.18, 0.01], [-0.06, 0.62], [-0.24, 0.66], [0.32, 0.55], [0.44, 0.64]],
  kneel: [[0, 0.27], [0.02, 0.53], [0.05, 0.62], [-0.16, 0.24], [-0.15, 0.01], [0.1, 0.05], [0.24, 0.01], [-0.15, 0.38], [-0.13, 0.22], [0.17, 0.36], [0.2, 0.14]],
  cheer: [[0, 0.47], [0, 0.79], [0, 0.91], [-0.1, 0.24], [-0.15, 0.01], [0.1, 0.24], [0.15, 0.01], [-0.18, 0.93], [-0.24, 1.14], [0.18, 0.93], [0.24, 1.14]],
};

export class Fighter {
  private now: number[] = POSES.stand.flat();

  /** `side` 1 or -1: which way he leans. Everything is mirrored. */
  figure(act: Act, side: 1 | -1, time: number, delta: number): Figure {
    const goal = POSES[act];
    const speed = act === 'strike' || act === 'swing' || act === 'hurt' || act === 'dodge' ? 26 : 13;
    const share = 1 - Math.exp(-speed * delta);
    const breath = act === 'stand' ? Math.sin(time * 3.1) * 0.012 : 0;
    // Mirrored, left becomes right, so nothing crosses over on the way.
    const order = side === 1 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8];
    order.forEach((from, i) => {
      const [x, y] = goal[from]!;
      const lift = i === 4 || i === 6 ? 0 : breath;
      this.now[i * 2]! += (x * side - this.now[i * 2]!) * share;
      this.now[i * 2 + 1]! += (y + lift - this.now[i * 2 + 1]!) * share;
    });
    const at = (i: number): Point => [this.now[i * 2]!, this.now[i * 2 + 1]!];
    const [hip, neck, head, ...limb] = Array.from({ length: 11 }, (_, i) => at(i)) as [Point, Point, Point, ...Point[]];
    const shoulder = (way: number): Point => [neck[0] + way * 0.075, neck[1] - 0.03];
    const hipOf = (way: number): Point => [hip[0] + way * 0.045, hip[1]];
    return {
      head,
      bones: [
        [hip, neck],
        [hipOf(-1), limb[0]!], [limb[0]!, limb[1]!], [hipOf(1), limb[2]!], [limb[2]!, limb[3]!],
        [shoulder(-1), limb[4]!], [limb[4]!, limb[5]!], [shoulder(1), limb[6]!], [limb[6]!, limb[7]!],
      ],
    };
  }
}

import { dropCrumbs, simplify, type Mesh, type Vec3 } from './mesh.ts';
import {
  blend, block, carve, clamp, ellipsoid, hash, lerp, limb, noise, smoothstep, stoneAt, surface, within, type Shape,
} from './shapes.ts';

/**
 * De Muur: a giant of stacked stone with a mountain ridge for shoulders, who
 * stands on the road with his arms folded. He does not attack. He just stays.
 */
const mirror = ([x, y, z]: Vec3): Vec3 => [-x, y, z];

const torso: Shape[] = [
  ellipsoid([0, 5.9, -0.5], [3.3, 2.9, 1.9]),
  ellipsoid([0, 2, -0.4], [3.2, 3.8, 1.8]),
  ellipsoid([0, 7.7, -1.1], [3, 1.5, 1.5]),
  ellipsoid([-3.45, 7.35, -0.1], [1.6, 1.55, 1.55]),
  ellipsoid([3.45, 7.35, -0.1], [1.6, 1.55, 1.55]),
];
const legs: Shape[] = [
  limb([-1.9, 2, -0.2], [-2.7, -2.6, 0], 1.6, 2),
  limb([1.9, 2, -0.2], [2.7, -2.6, 0], 1.6, 2),
];

/** The ridge: peaks that lean outwards, the highest behind the head. */
const peaks: Shape[] = ([
  [[-3.7, 8.2, -0.4], [-4.75, 10.5, -0.7], 1.15],
  [[-2.6, 8.6, -0.8], [-3, 11.4, -1.2], 1.15],
  [[-1.4, 8.8, -1], [-1.45, 12.2, -1.6], 1.15],
  [[1.2, 8.8, -1], [1.0, 11.6, -1.5], 1.1],
  [[2.4, 8.6, -0.8], [2.7, 12.4, -1.3], 1.2],
  [[3.7, 8.2, -0.4], [4.6, 10.1, -0.6], 1.15],
  [[4.6, 7.6, 0], [5.6, 8.7, -0.1], 0.6],
  [[-4.6, 7.6, 0], [-5.5, 9.1, -0.1], 0.6],
] as [Vec3, Vec3, number][]).map(([from, to, radius]) => limb(from, to, radius, 0.04));

const upperArms: Shape[] = [
  limb([-3.75, 7.1, 0.1], [-4.2, 4.6, 1.2], 1.25, 1.05),
  limb([3.75, 7.1, 0.1], [4.2, 4.1, 1.2], 1.25, 1.05),
];
/** Folded: his left arm below, his right arm on top with the hand around the other arm. */
const lowerForearm = limb([4.2, 3.7, 1.5], [-2.3, 3.75, 2.7], 1.0, 0.72);
const upperForearm = limb([-4.2, 4.7, 1.6], [2.3, 5.6, 3.1], 1.05, 0.74);
const fingers: Shape[] = [0, 1, 2, 3].map((i) =>
  limb([2.3 + 0.08 * i, 6.2 - i * 0.55, 3.15], [4.25 - 0.12 * i, 6.12 - i * 0.55, 2.35], 0.3, 0.23));
const thumb = limb([1.5, 6.1, 3.2], [2.7, 6.72, 2.6], 0.26, 0.2);
const fist: Shape[] = [0, 1, 2, 3].map((i) =>
  limb([-2.3 - 0.05 * i, 4.4 - i * 0.48, 2.85], [-3.6, 4.3 - i * 0.48, 2.5], 0.28, 0.23));

const skull: Shape[] = [
  block([0, 8.85, 0.85], [1.05, 1.25, 1], 0.6),
  block([0, 7.9, 1.3], [1.12, 0.62, 1.1], 0.3, [0.12, 0, 0]),
];
const brow: Shape[] = [
  block([-0.6, 9.24, 1.85], [0.76, 0.27, 0.46], 0.1, [0.25, 0, -0.32]),
  block([0.6, 9.24, 1.85], [0.76, 0.27, 0.46], 0.1, [0.25, 0, 0.32]),
];
const nose = block([0, 8.55, 1.95], [0.24, 0.55, 0.36], 0.08, [-0.28, 0, 0]);
const cheeks: Shape[] = [
  block([-0.78, 8.3, 1.6], [0.3, 0.32, 0.34], 0.12, [0, 0.35, 0.3]),
  block([0.78, 8.3, 1.6], [0.3, 0.32, 0.34], 0.12, [0, -0.35, -0.3]),
];
const EYE: Vec3 = [0.5, 8.77, 1.72];
const sockets: Shape[] = [EYE, mirror(EYE)].map((at) => ellipsoid(at, [0.36, 0.24, 0.42]));
/** A closed mouth, corners down. */
const mouthLeft = block([-0.33, 7.9, 2.2], [0.4, 0.045, 0.32], 0.03, [0, 0, 0.24]);
const mouthRight = block([0.33, 7.9, 2.2], [0.4, 0.045, 0.32], 0.03, [0, 0, -0.24]);
const mouth: Shape = (x, y, z) => Math.min(mouthLeft(x, y, z), mouthRight(x, y, z));

const melt = (shapes: readonly Shape[], k: number, x: number, y: number, z: number): number => {
  let d = 9;
  for (const shape of shapes) d = blend(d, shape(x, y, z), k);
  return d;
};

const allHands = within([0.2, 4.9, 2.4], 4.6, (x, y, z) =>
  Math.min(melt(fingers, 0.02, x, y, z), melt(fist, 0.02, x, y, z), thumb(x, y, z)));
const wholeHead = within([0, 8.5, 1], 2.2, (x, y, z) => {
  let head = melt(skull, 0.35, x, y, z);
  head = blend(head, melt(cheeks, 0.1, x, y, z), 0.22);
  head = blend(head, Math.min(nose(x, y, z), melt(brow, 0.12, x, y, z)), 0.14);
  head = carve(head, Math.min(sockets[0]!(x, y, z), sockets[1]!(x, y, z)), 0.1);
  return carve(head, mouth(x, y, z), 0.12);
});
const wholeRidge: Shape = (x, y, z) =>
  y < 6.5 ? 7.5 - y : melt(peaks, 0.25, x, y, z) + 0.22 * (noise(x * 2.2, y * 1.3, z * 2.2, 7) - 0.5);

function parts(x: number, y: number, z: number) {
  const body = blend(melt(torso, 0.7, x, y, z), melt(legs, 0.7, x, y, z), 0.8);
  const arms = Math.min(melt(upperArms, 0.4, x, y, z), lowerForearm(x, y, z), upperForearm(x, y, z));
  const ridge = wholeRidge(x, y, z), hands = allHands(x, y, z), head = wholeHead(x, y, z);
  return { body, ridge, arms, hands, head };
}

/** One stone of the body: groove, its own thickness and flat faces struck off it. */
function masonry(x: number, y: number, z: number, scale: number, calm: number): { depth: number; seam: number } {
  const wobble = 0.35 * (noise(x * 0.8, y * 0.8, z * 0.8, 5) - 0.5);
  const s = stoneAt((x + wobble) / scale, ((y + wobble) * 1.25) / scale, z / scale);
  const seam = s.seam * scale;
  const thickness = (hash(...s.id, 4) - 0.5) * 0.34;
  let struck = 0;
  for (let n = 0; n < 3; n++) {
    const a = 6.283 * hash(...s.id, 10 + n), up = hash(...s.id, 20 + n) * 1.4 - 0.5;
    const side = s.x * Math.cos(a) + s.y * up + s.z * (0.5 + 0.5 * Math.abs(Math.sin(a)));
    struck = Math.max(struck, side / Math.hypot(1, up) - 0.24);
  }
  const groove = 0.24 * (1 - smoothstep(0, 0.17, seam));
  return { depth: calm * (groove - thickness + 0.5 * scale * clamp(struck, 0, 0.45)), seam };
}

const shape: Shape = (x, y, z) => {
  const { body, ridge, arms, hands, head } = parts(x, y, z);
  const trunk = body, mass = blend(trunk, ridge, 0.5);
  const fine = blend(hands, head, 0.05);
  // The stones change the surface by less than this, so further away nothing needs carving.
  const near = (d: number): boolean => d < 0.35 && d > -1;
  if (Math.min(trunk, arms, ridge, fine) < -1) return Math.min(trunk, arms, ridge, fine);
  const chipped = 0.05 * (noise(x * 3.1, y * 3.1, z * 3.1, 9) - 0.5);
  return chipped + Math.min(
    near(mass) ? mass + masonry(x, y, z, TRUNK_STONE, lerp(1, 0.05, smoothstep(8.3, 9.6, y))).depth : mass,
    near(arms) ? arms + masonry(x, y, z, ARM_STONE, 0.5).depth : arms,
    near(fine) ? fine + masonry(x, y, z, 0.8, 0.2).depth : fine,
  );
};

const TRUNK_STONE = 1.5;
const ARM_STONE = 1.15;

export async function theWall(): Promise<Mesh> {
  const mesh = surface(shape, {
    low: [-6.6, -2.6, -3.6], high: [6.6, 13, 4.4], cell: 0.082, slack: 0.75,
    describe: (x, y, z) => {
      const { body, ridge, arms, hands, head } = parts(x, y, z);
      const front = Math.min(hands, head), trunk = Math.min(body, ridge);
      const [size, glow] = front < Math.min(trunk, arms) ? [0.8, 0.18] : arms < trunk ? [ARM_STONE, 0.22] : [TRUNK_STONE, 1];
      const { seam } = masonry(x, y, z, size, 1);
      return {
        part: head < Math.min(trunk, arms) ? 1 : 0,
        sway: smoothstep(2, 8, y),
        // The fire burns in his chest; arms, hands and face are cold stone in front of it.
        mark: glow * (1 - smoothstep(8.4, 10, y)) * (1 - smoothstep(0.02, 0.15, seam)),
      };
    },
  });
  mesh.eyes.push([-EYE[0], EYE[1], lerp(EYE[2], 2.2, 0.3), 1, 1], [EYE[0], EYE[1], lerp(EYE[2], 2.2, 0.3), 1, 1]);
  return simplify(dropCrumbs(mesh, 400), 84000);
}

import { append, dropCrumbs, emptyMesh, randomFrom, simplify, type Mesh, type Vec3 } from './mesh.ts';
import { blend, clamp, lerp, limb, noise, smoothstep, surface, within, zigzagWave, type Shape } from './shapes.ts';

/**
 * De Lege Pagina: a tall figure of folded paper, bent over you like a shepherd's
 * crook. Where the face should be hangs an empty sheet with a dog-ear.
 */
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

// The face looks down at you, a little askew.
const FACE: Vec3 = [-1, 9.35, 2.3];
const faceOut = unit([-0.1, -0.3, 1]);
const faceRight = unit(cross([0.13, 1, 0], faceOut));
const faceUp = cross(faceOut, faceRight);
const FACE_HALF: readonly [number, number] = [1.32, 1.78];

/** The middle of the coat at height y: it leans away and comes back over your head. */
const spineX = (y: number): number => -0.2 + 1.55 * Math.sin(clamp((y + 2) / 12.5) * Math.PI) - 0.5 * smoothstep(8, 11, y);
const spineZ = (y: number): number => -0.9 + 0.9 * smoothstep(6.5, 11, y);

/** Four capes over each other, each with a zigzag hem. */
const HEMS = [9.1, 6.9, 4.1, 0.6, -4];
function coat(x: number, y: number, z: number): { d: number; crease: number } {
  const dx = x - spineX(y), dz = (z - spineZ(y)) * 1.15;
  const r = Math.hypot(dx, dz), angle = Math.atan2(dx, dz) / (2 * Math.PI);
  let d = 9, crease = 0;
  for (let i = 0; i < HEMS.length - 1; i++) {
    const folds = 9 + 2 * i;
    const wave = zigzagWave(angle * folds + 0.31 * i + 0.05 * Math.sin(y));
    const top = HEMS[i]! + 1.5, hem = HEMS[i + 1]! + 0.5 * wave;
    const down = clamp((top - y) / (top - HEMS[i + 1]!));
    const radius = lerp(0.45 + 0.25 * i, 1.35 + 0.55 * i, Math.pow(down, 0.8)) + wave * (0.05 + 0.24 * down);
    const here = Math.max((r - radius) * 0.72, (hem - y) * 0.8, y - top);
    if (here < d) {
      d = here;
      const fold = smoothstep(0.78, 0.96, Math.abs(wave)) * smoothstep(0.1, 0.4, down);
      crease = Math.max(fold * (wave > 0 ? 1 : 0.35), 1 - smoothstep(0.02, 0.14, y - hem));
    }
  }
  return { d, crease };
}

/** `abs` without the sharp point, so a fold stays a clean line on the grid. */
const rounded = (value: number): number => Math.sqrt(value * value + 0.002);

/** Limbs with a square cross-section: folded strips instead of flesh. */
const strip = (a: Vec3, b: Vec3, ra: number, rb: number): Shape => {
  const along = unit(add(b, a, -1));
  const side = unit(cross(along, [0.3, 0.2, 1])), up = cross(along, side);
  const length = Math.hypot(...add(b, a, -1));
  return (x, y, z) => {
    const p: Vec3 = [x - a[0], y - a[1], z - a[2]];
    const dot = (v: Vec3): number => p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
    const t = dot(along), radius = lerp(ra, rb, clamp(t / length));
    return Math.max((rounded(dot(side)) + rounded(dot(up)) - radius) * 0.7, t - length, -t);
  };
};

interface Arm { shoulder: Vec3; elbow: Vec3; wrist: Vec3; fingers: [knuckle: Vec3, tip: Vec3][] }
/** One hand reaches down for you, the other hangs in the air as if it holds a pen. */
const ARMS: Arm[] = [
  {
    shoulder: [0.1, 8.3, -0.2], elbow: [-3.3, 6.5, 0.6], wrist: [-3.75, 4.3, 2.7],
    fingers: [
      [[-4.5, 3.5, 3.2], [-4.9, 2.1, 3.4]], [[-4.05, 3.2, 3.5], [-4.25, 1.5, 3.8]],
      [[-3.6, 3.15, 3.6], [-3.6, 1.35, 3.9]], [[-3.15, 3.3, 3.5], [-2.95, 1.7, 3.8]], [[-2.9, 3.9, 3.1], [-2.3, 3, 3.5]],
    ],
  },
  {
    shoulder: [1.7, 8.4, -0.3], elbow: [4.1, 6.4, 0.3], wrist: [4, 8.8, 1.8],
    fingers: [
      [[4.6, 9.7, 2], [4.95, 11.2, 1.9]], [[4.2, 9.9, 2.1], [4.25, 11.7, 2]],
      [[3.75, 9.8, 2.2], [3.5, 11.4, 2.3]], [[3.4, 9.5, 2.3], [2.8, 10.6, 2.7]], [[3.4, 9, 2.3], [2.6, 9.4, 2.9]],
    ],
  },
];
const arms: Shape[] = ARMS.map(({ shoulder, elbow, wrist, fingers }) => {
  const bones = [
    strip(shoulder, elbow, 0.62, 0.42), strip(elbow, wrist, 0.44, 0.24),
    ...fingers.flatMap(([knuckle, tip]) => [strip(wrist, knuckle, 0.24, 0.17), strip(knuckle, tip, 0.18, 0.03)]),
  ];
  return within([(elbow[0] + wrist[0]) / 2, (shoulder[1] + wrist[1]) / 2, 1.4], 5.2, (x, y, z) => {
    let d = 9;
    for (const bone of bones) d = blend(d, bone(x, y, z), 0.06);
    return d;
  });
});

/** The neck bends forward out of the collar to the back of the sheet. */
const neck: Shape[] = [
  limb([spineX(9), 8.8, spineZ(9)], [1.15, 10.5, -0.3], 0.75, 0.68),
  limb([1.15, 10.5, -0.3], [0.1, 10.7, 0.7], 0.68, 0.6),
  limb([0.1, 10.7, 0.7], add(FACE, faceOut, -0.5), 0.6, 0.45),
];

const shape: Shape = (x, y, z) => {
  let throat = 9;
  for (const piece of neck) throat = blend(throat, piece(x, y, z), 0.35);
  throat += 0.05 * zigzagWave((x + y * 0.8 + z) * 1.1);
  return Math.min(blend(coat(x, y, z).d, throat, 0.25), arms[0]!(x, y, z), arms[1]!(x, y, z));
};

/** A sheet of paper: `at` places the point (u, v), both from -1 to 1. The edge and the folds glow. */
function sheet(
  at: (u: number, v: number) => Vec3 | undefined, columns: number, rows: number,
  channels: { part: number; sway: number }, fold: (u: number, v: number) => number = () => 0,
): Mesh {
  const mesh = emptyMesh();
  // Extra lines right next to the edge, so the glow there stays narrow.
  const lines = (n: number): number[] => [-1, -0.955, ...Array.from({ length: n - 1 }, (_, i) => -1 + (2 * (i + 1)) / n), 0.955, 1];
  const us = lines(columns), vs = lines(rows), index = new Map<number, number>();
  vs.forEach((v, j) => us.forEach((u, i) => {
    const point = at(u, v);
    if (!point) return;
    index.set(j * us.length + i, mesh.part.length);
    mesh.positions.push(...point);
    mesh.part.push(channels.part);
    mesh.sway.push(channels.sway);
    mesh.mark.push(Math.round(255 * Math.max(Math.abs(u) === 1 || Math.abs(v) === 1 ? 1 : 0, fold(u, v))));
  }));
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
    const k = j * us.length + i;
    const [a, b, c, d] = [k, k + 1, k + us.length + 1, k + us.length].map((n) => index.get(n));
    if (a !== undefined && b !== undefined && c !== undefined) mesh.indices.push(a, b, c);
    if (a !== undefined && c !== undefined && d !== undefined) mesh.indices.push(a, c, d);
  }
  return mesh;
}

const onFace = (u: number, v: number, lift = 0): Vec3 => {
  // Slightly hollow, as a sheet hangs that is held at the back.
  const bulge = 0.5 - 0.42 * u * u - 0.22 * v * v * v * (v < 0 ? -2.4 : 1) + lift;
  return add(add(add(FACE, faceRight, u * FACE_HALF[0]), faceUp, v * FACE_HALF[1]), faceOut, bulge);
};
/** The folded corner is a triangle with sides of this length. */
const EAR = 0.95;

/** The sheet in two pieces, cut exactly along the fold: the page, and the corner lying on top of it. */
function face(): Mesh {
  const [a, b] = FACE_HALF, along = a + b - EAR;
  const mesh = emptyMesh();
  const known = new Map<string, number>();
  const put = (x: number, y: number, ear: boolean): number => {
    const key = `${ear} ${x.toFixed(5)} ${y.toFixed(5)}`;
    const old = known.get(key);
    if (old !== undefined) return old;
    const over = x + y - along, edge = Math.min(a - Math.abs(x), b - Math.abs(y), Math.abs(over));
    mesh.positions.push(...(ear
      ? onFace((along - y) / a, (along - x) / b, 0.04 + 0.16 * Math.min(1, over / EAR))
      : onFace(x / a, y / b)));
    mesh.part.push(ear ? 2 : 1);
    mesh.sway.push(255);
    mesh.mark.push(edge < 1e-6 ? 255 : 0);
    known.set(key, mesh.part.length - 1);
    return mesh.part.length - 1;
  };
  type Point = readonly [number, number];
  const cut = (corners: readonly Point[], ear: boolean): void => {
    const side = ([x, y]: Point): number => (ear ? 1 : -1) * (x + y - along);
    const kept: Point[] = [];
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % corners.length]!, dp = side(p), dq = side(q);
      if (dp >= 0) kept.push(p);
      if (dp * dq < 0) kept.push([lerp(p[0], q[0], dp / (dp - dq)), lerp(p[1], q[1], dp / (dp - dq))]);
    });
    const points = kept.map(([x, y]) => put(x, y, ear));
    for (let i = 1; i + 1 < points.length; i++) {
      const [p, q, r] = [points[0]!, points[i]!, points[i + 1]!];
      if (p !== q && q !== r && p !== r) mesh.indices.push(p, q, r);
    }
  };
  const lines = (n: number): number[] => [-1, -0.97, ...Array.from({ length: n - 1 }, (_, i) => -1 + (2 * (i + 1)) / n), 0.97, 1];
  const xs = lines(26).map((u) => u * a), ys = lines(34).map((v) => v * b);
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    const square: Point[] = [[xs[i]!, ys[j]!], [xs[i + 1]!, ys[j]!], [xs[i + 1]!, ys[j + 1]!], [xs[i]!, ys[j + 1]!]];
    cut(square, false);
    cut(square, true);
  }
  // A cut that only touches a square leaves points without a triangle.
  return dropCrumbs(mesh, 1);
}

/** Big folded points around the head, like a collar that was once a paper boat. */
function collar(): Mesh {
  const mesh = emptyMesh();
  const base: Vec3 = add(FACE, faceOut, -0.35);
  const around = (a: number): Vec3 => {
    const side: Vec3 = [faceRight[0] * Math.sin(a), faceRight[1] * Math.sin(a), faceRight[2] * Math.sin(a)];
    return add(side, faceUp, Math.cos(a));
  };
  const points: [angle: number, length: number, width: number, back: number][] = [
    [-1.75, 2.3, 1.3, 0.6], [1.7, 2.5, 1.3, 0.6], [-0.95, 2.6, 1.35, 0.9], [1.05, 3, 1.35, 0.9], [0.18, 3.7, 1.55, 1.5],
  ];
  for (const [angle, length, width, back] of points) {
    const out = around(angle), side = cross(faceOut, out);
    append(mesh, sheet((u, v) => {
      const t = (v + 1) / 2;
      // A kite with straight sides and a fold down the middle, leaning back towards its point.
      const half = width * Math.min(0.6 + 1.1 * t, (1 - t) / 0.64);
      const point = add(add(base, out, 0.5 + t * (length - 0.5)), side, u * half);
      return add(point, faceOut, 0.42 * (1 - Math.abs(u)) * (1 - t) - back * t - 0.35 * back);
    }, 10, 16, { part: 2, sway: 255 }, (u) => 0.8 * (1 - smoothstep(0, 0.1, Math.abs(u)))));
  }
  return mesh;
}

/** Sleeves: a folded cloth of paper hanging from each forearm to a point. */
function sleeves(): Mesh {
  const mesh = emptyMesh();
  for (const [i, { shoulder, elbow, wrist }] of ARMS.entries()) {
    const low: Vec3 = i === 0 ? [-2.3, 2.6, 0.2] : [4.3, 2.9, 0.1];
    append(mesh, sheet((u, v) => {
      const t = (u + 1) / 2, down = (1 - v) / 2;
      const start: Vec3 = i === 0
        ? [lerp(shoulder[0] - 1, wrist[0], t), lerp(shoulder[1] - 0.6, wrist[1], t) + 0.9 * t * (1 - t), lerp(shoulder[2], wrist[2], t)]
        : [lerp(shoulder[0] + 0.7, wrist[0], t) + 1.5 * t * (1 - t), lerp(shoulder[1] - 0.6, wrist[1], t) - 6.2 * t * (1 - t), lerp(shoulder[2], wrist[2], t)];
      const pleat = 0.22 * down * zigzagWave(t * 4);
      const reach = down * (0.62 + 0.38 * Math.sin(t * Math.PI));
      return [lerp(start[0], low[0], reach), lerp(start[1], low[1], reach), lerp(start[2], low[2], reach) + pleat];
    }, 24, 14, { part: 0, sway: 190 }, (u) => 0.6 * smoothstep(0.86, 1, Math.abs(zigzagWave((u + 1) * 2)))));
  }
  return mesh;
}

/** Sheets that came loose and circle around. */
function looseSheets(): Mesh {
  const mesh = emptyMesh();
  const random = randomFrom(77);
  const places: Vec3[] = [
    [-4.6, 9.4, -0.6], [-3.1, 12, -1.6], [2.6, 12.3, -1.4], [5, 5, 0.4], [-5, 6.9, -1.2],
    [4.4, 3, 1.8], [-2.6, 5.4, -2.4], [3.4, 1.7, 2.6], [-5, 1.1, 0.6],
  ];
  places.forEach((place, i) => {
    const out = unit([random(-0.9, 0.9), random(-0.7, 0.7), 1]);
    const right = unit(cross([random(-0.7, 0.7), 1, 0], out)), up = cross(out, right);
    const size = random(0.42, 0.72), curl = random(0.2, 0.5) * (i % 2 ? 1 : -1), twist = random(-0.3, 0.3);
    append(mesh, sheet((u, v) => add(add(add(place, right, u * size * 0.72), up, v * size),
      out, size * (curl * Math.sin(u * 1.4 + v * 1.1) + twist * u * v)), 7, 10, { part: 3 + i, sway: 255 }));
  });
  return mesh;
}

export async function emptyPage(): Promise<Mesh> {
  const figure = surface(shape, {
    low: [-5.6, -2.6, -4.2], high: [5.6, 13, 4.6], cell: 0.075, slack: 0.7,
    describe: (x, y, z) => {
      const { d, crease } = coat(x, y, z);
      const onCoat = d < 0.12;
      const wrinkle = 0.25 * smoothstep(0.62, 0.8, noise(x * 1.5, y * 1.5, z * 1.5, 3));
      return { part: 0, sway: smoothstep(0, 11, y), mark: onCoat ? crease : wrinkle };
    },
  });
  const mesh = await simplify(dropCrumbs(figure, 300), 66000);
  for (const extra of [face(), collar(), sleeves(), looseSheets()]) append(mesh, extra);
  mesh.face = {
    center: onFace(0, 0),
    right: [faceRight[0] * FACE_HALF[0], faceRight[1] * FACE_HALF[0], faceRight[2] * FACE_HALF[0]],
    up: [faceUp[0] * FACE_HALF[1], faceUp[1] * FACE_HALF[1], faceUp[2] * FACE_HALF[1]],
  };
  mesh.eyes.push([...onFace(-0.42, 0.22, 0.08), 1, 1], [...onFace(0.42, 0.22, 0.08), 1, 1]);
  return mesh;
}

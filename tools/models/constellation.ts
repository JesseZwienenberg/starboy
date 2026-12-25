import { randomFrom, type Mesh } from './mesh.ts';

export interface Constellation {
  /** Points of the mesh that carry a star. */
  stars: number[];
  /** Pairs of positions in `stars`. */
  links: (readonly [number, number])[];
}

export interface ConstellationOptions {
  seed: number;
  count: number;
  /** No two stars closer than this. */
  apart: number;
  /** Points that may not carry a star, such as a face that stays empty. */
  skip?: (part: number) => boolean;
}

/** The constellation on the body, picked the way the style study does it. */
export function drawConstellation(mesh: Mesh, { seed, count, apart, skip }: ConstellationOptions): Constellation {
  const random = randomFrom(seed);
  const at = (i: number): [number, number, number] =>
    [mesh.positions[i * 3]!, mesh.positions[i * 3 + 1]!, mesh.positions[i * 3 + 2]!];
  const distance = (a: number, b: number): number => {
    const [ax, ay, az] = at(a), [bx, by, bz] = at(b);
    return Math.hypot(ax - bx, ay - by, az - bz);
  };
  const stars: number[] = [];
  const vertices = mesh.positions.length / 3;
  for (let tries = 0; stars.length < count && tries < 9000; tries++) {
    const i = Math.floor(random(0, vertices));
    if (at(i)[1] < 0.4 || skip?.(mesh.part[i]!) || stars.some((other) => distance(i, other) < apart)) continue;
    stars.push(i);
  }
  const links: [number, number][] = [];
  stars.forEach((a, i) => {
    const nearest = stars.map((b, k) => ({ k, d: distance(a, b) })).sort((x, y) => x.d - y.d).slice(1, 3);
    for (const { k, d } of nearest) if ((k > i || d > 0.9) && d < 1.5) links.push([i, k]);
  });
  return { stars, links };
}

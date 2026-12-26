import { describe, expect, it } from 'vitest';
import type { FightStarDef } from '../../contracts/fight/index.ts';
import { REGION_IDS } from '../../contracts/index.ts';
import { deepCatalog } from '../../fight/index.ts';
import { createGraph, HEART, trialSky } from './index.ts';
import { sampleTrialStars } from './sample-fight.ts';

const sky = trialSky(sampleTrialStars);
const graph = createGraph(sky);
const none = new Set<string>();
const at = new Map([[HEART, { x: 0, y: 0 }], ...sky.stars.map(({ id, x, y }) => [id, { x, y }] as const)]);

describe('the sky of the second proof', () => {
  it('has 48 stars, all tied to the Heart', () => {
    expect(new Set(sky.stars.map(({ id }) => id)).size).toBe(48);
    expect(new Set(sky.paths.map((path) => [...path].sort().join())).size).toBe(sky.paths.length);
    for (const { id } of sky.stars) expect(graph.depth(id), id).toBeLessThan(Infinity);
  });

  it('asks the same price in every region', () => {
    for (const region of REGION_IDS) {
      expect(graph.route(none, `trial.${region}.near`), region).toHaveLength(3);
      expect(graph.route(none, `trial.${region}.far`), region).toHaveLength(5);
    }
  });

  it('never makes you take a big star to get further', () => {
    const big = new Set(sky.stars.filter(({ id }) => /near|far/.test(id)).map(({ id }) => id));
    const without = createGraph({
      stars: sky.stars.filter(({ id }) => !big.has(id)), paths: sky.paths.filter((path) => !path.some((id) => big.has(id))),
    });
    for (const { id } of sky.stars) if (!big.has(id)) expect(without.depth(id), id).toBe(graph.depth(id));
  });

  it('leaves room to tap and crosses no paths', () => {
    const all = [...at.entries()];
    for (const [i, [a, p]] of all.entries()) for (const [b, q] of all.slice(i + 1)) {
      expect(Math.hypot(p.x - q.x, p.y - q.y), `${a} ${b}`).toBeGreaterThan(0.6);
    }
    type Point = { x: number; y: number };
    const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    sky.paths.forEach(([a, b], i) => sky.paths.slice(i + 1).forEach(([c, d]) => {
      if (new Set([a, b, c, d]).size < 4) return;
      const [p, q, r, s] = [at.get(a)!, at.get(b)!, at.get(c)!, at.get(d)!];
      expect(side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0, `${a}-${b} x ${c}-${d}`).toBe(false);
    }));
  });

  it('gives every star of the proof exactly one place', () => {
    const real = trialSky(deepCatalog.stars);
    expect(real.stars.map(({ star }) => star).sort()).toEqual(deepCatalog.stars.map(({ id }) => id).sort());
    expect(real.paths).toEqual(sky.paths);
  });

  it('refuses a list that does not fit', () => {
    const extra: FightStarDef = { id: 'third', kind: 'big', regions: ['padel'], effects: [] };
    expect(() => trialSky([...sampleTrialStars, extra])).toThrow('padel');
  });
});

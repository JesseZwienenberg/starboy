import { describe, expect, it } from 'vitest';
import { REGION_IDS, type SkyMap, type SkyStar } from '../../contracts/index.ts';
import { createGraph, generateSky, HEART, visibleSky } from './index.ts';
import { sampleInput } from './sample.ts';

const sky = generateSky(sampleInput);
const large = generateSky({ ...sampleInput, rings: 13 });
const none = new Set<string>();

const sound = (map: SkyMap) => {
  const ids = map.stars.map((star) => star.id);
  expect(new Set(ids).size).toBe(ids.length);
  const lines = map.paths.map(([a, b]) => [a, b].sort().join('|'));
  expect(new Set(lines).size).toBe(lines.length);
  for (const [a, b] of map.paths) expect(a !== b && ids.includes(a) && ids.includes(b), `${a} ${b}`).toBe(true);
  const graph = createGraph(map);
  for (const id of ids) expect(graph.depth(id), id).toBeLessThan(Infinity);
};

const spacing = (map: SkyMap) => {
  let least = Infinity;
  map.stars.forEach((a, i) => map.stars.slice(i + 1).forEach((b) => {
    least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y));
  }));
  return least;
};

const ofKind = (map: SkyMap, kind: SkyStar['kind']) => map.stars.filter((star) => star.kind === kind);

describe('the sky', () => {
  it('has about 400 stars, all with a way to the Heart', () => {
    expect(sky.stars.length).toBeGreaterThan(385);
    expect(sky.stars.length).toBeLessThan(420);
    expect(ofKind(sky, 'big')).toHaveLength(36);
    expect(ofKind(sky, 'duo')).toHaveLength(6);
    sound(sky);
  });

  it('stays sound without what the bosses still hold', () => {
    const before = visibleSky(sky, []);
    expect(before.stars.some((star) => star.kind !== 'heart' && star.fromBoss)).toBe(false);
    sound(before);
    sound(visibleSky(sky, ['the-wall']));
  });

  it('is the same every time', () => {
    expect(generateSky(sampleInput)).toEqual(sky);
  });

  it('grows to 3,000 stars without changing what was there', () => {
    expect(large.stars.length).toBeGreaterThan(2900);
    sound(large);
    const after = new Map(large.stars.map((star) => [star.id, star]));
    for (const star of sky.stars) expect(after.get(star.id), star.id).toEqual(star);
    const lines = new Set(large.paths.map(([a, b]) => `${a}|${b}`));
    for (const [a, b] of sky.paths) expect(lines.has(`${a}|${b}`), `${a} ${b}`).toBe(true);
  });

  it('gives most stars their old kind when a kind is added', () => {
    const more = generateSky({ ...sampleInput, smallKinds: [...sampleInput.smallKinds, { id: 'new', effects: [] }] });
    const kinds = (map: SkyMap) => map.stars.flatMap((star) => (star.kind === 'small' ? [star.smallKind] : []));
    const old = kinds(sky);
    const kept = kinds(more).filter((kind, i) => kind === old[i]).length;
    expect(kept / old.length).toBeGreaterThan(0.75);
  });

  it('leaves room to tap', () => {
    expect(spacing(sky)).toBeGreaterThan(0.4);
    expect(spacing(large)).toBeGreaterThan(0.36);
  });

  it('puts big stars within reach and not on top of each other', () => {
    const graph = createGraph(visibleSky(sky, []));
    const big = ofKind(sky, 'big');
    for (const region of REGION_IDS) {
      const own = big.filter((star) => star.kind === 'big' && star.region === region);
      const first = Math.min(...own.map((star) => graph.route(none, star.id).length - 1));
      expect(first, region).toBeGreaterThanOrEqual(3);
      expect(first, region).toBeLessThanOrEqual(7);
    }
    for (const star of big) {
      const steps = new Map([[star.id, 0]]);
      for (const [id, count] of steps) for (const next of graph.neighbours(id)) {
        if (!steps.has(next)) steps.set(next, count + 1);
      }
      const next = Math.min(...big.filter((other) => other !== star).map((other) => steps.get(other.id)!));
      expect(next, star.id).toBeGreaterThanOrEqual(3);
      expect(next, star.id).toBeLessThanOrEqual(7);
    }
  });

  it('refuses a duo star between regions that do not touch', () => {
    const regions = [REGION_IDS[0], REGION_IDS[2]] as const;
    expect(() => generateSky({ ...sampleInput, duoStars: [{ id: 'far', regions, effects: [] }] })).toThrow();
  });

  it('finds a place for a boss it does not know', () => {
    const more = generateSky({ ...sampleInput, bosses: ['open-sea', ...sampleInput.bosses, 'kitchen', 'one-more', 'another'] });
    sound(more);
    expect(spacing(more)).toBeGreaterThan(0.4);
  });
});

describe('paths', () => {
  const graph = createGraph(sky);
  const target = `${REGION_IDS[0]}-big-0`;

  it('offers only stars that are tied to what is lit', () => {
    expect(graph.choosable(none).size).toBe(REGION_IDS.length);
    const [first] = graph.route(none, target);
    const next = graph.choosable(new Set([first!]));
    expect(next.has(first!)).toBe(false);
    expect(next.size).toBe(REGION_IDS.length + 1);
  });

  it('finds a route that can be lit step by step', () => {
    const lit = new Set<string>();
    for (const id of graph.route(none, target)) {
      expect(graph.choosable(lit).has(id)).toBe(true);
      lit.add(id);
    }
    expect(lit.has(target)).toBe(true);
    expect(graph.route(lit, target)).toEqual([]);
    expect(graph.litPath(lit, target)).toEqual([HEART, ...graph.route(none, target)]);
    expect(graph.litPath(none, target)).toEqual([]);
    expect(graph.connected(lit)).toEqual(lit);
  });

  it('knows which stars come loose', () => {
    const route = graph.route(none, target);
    const lit = new Set(route);
    expect(graph.stranded(lit, target)).toEqual([]);
    expect(new Set(graph.stranded(lit, route[0]!))).toEqual(new Set(route.slice(1)));
    expect(graph.route(none, HEART)).toEqual([]);
  });
});

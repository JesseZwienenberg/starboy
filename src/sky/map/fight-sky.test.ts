import { describe, expect, it } from 'vitest';
import type { FightSkyMap, FightStarDef } from '../../contracts/fight/index.ts';
import { REGION_IDS } from '../../contracts/index.ts';
import { chartOf } from '../view/chart-star.ts';
import { createGraph, generateFightSky, HEART, visibleSky } from './index.ts';
import { sampleFightInput } from './sample-fight.ts';

const sky = generateFightSky(sampleFightInput);
const defs = new Map(sampleFightInput.stars.map((star) => [star.id, star]));
const none = new Set<string>();
type Kind = FightStarDef['kind'];
const places = (kind: Kind, map: FightSkyMap = sky) => map.stars.filter(({ star }) => defs.get(star)?.kind === kind);

/** Every star once, every path between two that exist, and everything tied to the Heart. */
const sound = (map: FightSkyMap) => {
  const ids = [HEART, ...map.stars.map((star) => star.id)];
  const known = new Set(ids);
  expect(known.size).toBe(ids.length);
  expect(new Set(map.paths.map((path) => [...path].sort().join('|'))).size).toBe(map.paths.length);
  expect(map.paths.filter(([a, b]) => a === b || !known.has(a) || !known.has(b))).toEqual([]);
  const graph = createGraph(map);
  expect(ids.filter((id) => graph.depth(id) === Infinity)).toEqual([]);
};

const spacing = (map: FightSkyMap) => {
  let least = Infinity;
  const all: { x: number; y: number }[] = [{ x: 0, y: 0 }, ...map.stars];
  all.forEach((a, i) => {
    for (let k = i + 1; k < all.length; k++) least = Math.min(least, Math.hypot(a.x - all[k]!.x, a.y - all[k]!.y));
  });
  return least;
};

type Point = { x: number; y: number };

const crossings = (map: FightSkyMap) => {
  const at = new Map<string, Point>([[HEART, { x: 0, y: 0 }], ...map.stars.map((star) => [star.id, star] as const)]);
  const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const lines = map.paths.map(([a, b]) => [a, b, at.get(a)!, at.get(b)!] as const);
  return lines.flatMap(([a, b, p, q], i) => lines.slice(i + 1).flatMap(([c, d, r, s]) =>
    a !== c && a !== d && b !== c && b !== d && side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0
      ? [`${a}-${b} x ${c}-${d}`] : []));
};

describe('the large sky', () => {
  it('has about 1,000 stars in the amounts of the design', () => {
    expect(sky.stars.length).toBeGreaterThan(970);
    expect(sky.stars.length).toBeLessThan(1030);
    expect(places('big')).toHaveLength(72);
    expect(places('duo')).toHaveLength(12);
    expect(places('ability')).toHaveLength(24);
    expect(places('twist')).toHaveLength(108);
    sound(sky);
    sound(visibleSky(sky, []));
    sound(visibleSky(sky, ['eight-headed']));
  });

  it('is the same every time and leaves room to tap', () => {
    expect(generateFightSky(sampleFightInput)).toEqual(sky);
    expect(spacing(sky)).toBeGreaterThan(0.35);
    expect(crossings(sky)).toEqual([]);
  });

  it('keeps what bosses leave behind apart', () => {
    const before = visibleSky(sky, []);
    expect(sky.stars.length - before.stars.length).toBe(28);
    expect(before.stars.some((star) => star.fromBoss)).toBe(false);
  });

  it('puts the twists of a new ability behind that ability', () => {
    const graph = createGraph(sky);
    for (const twist of places('twist')) {
      const teacher = places('ability').find(({ star }) => defs.get(star)!.ability === defs.get(twist.star)!.ability);
      if (teacher) expect(graph.neighbours(twist.id)).toEqual([teacher.id]);
    }
  });

  it('offers every region something special within the first 30 points', () => {
    const graph = createGraph(visibleSky(sky, []));
    const cost = (kind: Kind, region: string) =>
      Math.min(...places(kind).filter((star) => star.region === region).map(({ id }) => graph.route(none, id).length));
    for (const region of REGION_IDS) {
      expect(cost('big', region), region).toBeLessThanOrEqual(9);
      expect(cost('twist', region), region).toBeLessThanOrEqual(7);
      expect(cost('ability', region), region).toBeLessThanOrEqual(10);
    }
    for (const { id } of [...places('big'), ...places('ability')]) expect(graph.route(none, id).length, id).toBeLessThanOrEqual(24);
  });

  it('uses every kind of small star in the regions it belongs to', () => {
    for (const { id, kind, regions } of sampleFightInput.stars) {
      if (kind !== 'small') continue;
      const own = sky.stars.filter(({ star }) => star === id);
      expect(own.length, id).toBeGreaterThanOrEqual(4);
      expect(own.every(({ region }) => (regions as readonly string[]).includes(region)), id).toBe(true);
    }
  });

  it('grows without changing the inner rings', () => {
    const large = generateFightSky({ ...sampleFightInput, rings: 9 });
    sound(large);
    expect(spacing(large)).toBeGreaterThan(0.32);
    const after = new Map(large.stars.map((star) => [star.id, star]));
    for (const star of visibleSky(sky, []).stars) expect(after.get(star.id), star.id).toEqual(star);
  });

  it('copes with less and with more than the plan holds', () => {
    const small = sampleFightInput.stars.filter(({ kind }) => kind === 'small');
    sound(generateFightSky({ stars: small, bosses: [] }));
    const extra = Array.from({ length: 5 }, (_, i): FightStarDef[] => [
      { id: `extra-big-${i}`, kind: 'big', regions: ['padel'], effects: [] },
      { id: `extra-learn-${i}`, kind: 'ability', regions: ['padel'], ability: `extra-${i}`, effects: [] },
      { id: `extra-twist-${i}`, kind: 'twist', regions: ['padel'], ability: `known-${i}`, effects: [] },
    ]).flat();
    const more = generateFightSky({ stars: [...sampleFightInput.stars, ...extra], bosses: sampleFightInput.bosses });
    sound(more);
    for (const { id } of extra) expect(more.stars.some(({ star }) => star === id), id).toBe(true);
  });

  it('refuses a duo star between regions that do not touch', () => {
    const far: FightStarDef = { id: 'far', kind: 'duo', regions: [REGION_IDS[0], REGION_IDS[2]], effects: [] };
    expect(() => generateFightSky({ ...sampleFightInput, stars: [...sampleFightInput.stars, far] })).toThrow();
  });
});

describe('the chart of the large sky', () => {
  it('knows what every place is', () => {
    const chart = chartOf(sky, sampleFightInput.stars);
    expect(chart.stars).toHaveLength(sky.stars.length + 1);
    expect(chart.stars[0]!.kind).toBe('heart');
    for (const star of chart.stars) if (star.kind === 'duo') expect(star.otherRegion).not.toBe(star.region);
  });
});

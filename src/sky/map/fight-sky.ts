import type { FightSkyMap, FightStarDef } from '../../contracts/fight/index.ts';
import { REGION_IDS, type ChallengeId, type RegionId, type StarId } from '../../contracts/index.ts';
import { bossPlaces, closest, HEART, ids, letter, regionAngle, round, type Spot } from './common.ts';
import { hash } from './hash.ts';
import { MOTIFS } from './shapes.ts';

export interface FightSkyInput {
  /**
   * All kinds of stars. Small ones are used many times, in every region they name;
   * the others have one place each, nearest to the Heart first in the order given.
   */
  stars: readonly FightStarDef[];
  /** Bosses that leave a constellation behind. */
  bosses: readonly ChallengeId[];
  /** How many rings of constellations each region has at least. Growing never changes the inner ones. */
  rings?: number;
}

export const FIGHT_RINGS = 6;

/**
 * What stands where in a region, per ring. Every other region is mirrored.
 * B: a figure around a big star. K: the twists of an ability you already know.
 * A: an ability to learn, with its twists behind it. X: a crossroads without anything special.
 */
const PLAN = [
  ['B', 'K'],
  ['A', 'X', 'B'],
  ['B', 'B', 'B', 'K'],
  ['B', 'A', 'B', 'X', 'B'],
  ['A', 'B', 'B', 'B', 'A', 'B'],
] as const;
/** Further out, for when there is more than the plan holds. No two wheels touch. */
const beyond = (ring: number, index: number) => (index % 3 === ring % 3 ? 'A' : 'B');

const REGION_WIDTH = (Math.PI / 3) * 0.88;
const RING_STEP = 2.4;
const FIGURE_SIZE = 0.68;
const WHEEL_SIZE = 1.06;
const TWIST_AWAY = 0.64;
const BOSS_SIZE = 1.3;
const BOSS_STEP = 2;
/** The rings on which a border has its duo stars, in the order they are filled. */
const DUO_RINGS = [3, 5, 4, 6, 2];
/** The points of a wheel that its middle is tied to; the twists lie between them. */
const SPOKES = [1, 4];
/** Spread around the middle without lying on a spoke, with 0 as the direction of the first spoke. */
const twistTurn = (index: number, count: number) =>
  (count % 2 ? Math.PI / 2 : Math.PI / count) + (index * Math.PI * 2) / count;

interface Place extends Spot { ring: number; index: number; stars: Spot[] }
/** The twists of one ability, with the star that teaches it unless you know it already. */
interface Wheel { ability?: FightStarDef; twists: FightStarDef[] }

/** Makes the large sky of the fight. The same input always gives the same map. */
export function generateFightSky(input: FightSkyInput): FightSkyMap {
  const stars: FightSkyMap['stars'][number][] = [];
  const paths: [StarId, StarId][] = [];
  const connect = (a: StarId, b: StarId) => paths.push([a, b]);
  const small = input.stars.filter((star) => star.kind === 'small');
  const regions = new Map<RegionId, Place[]>();
  const own = (region: RegionId, kind: FightStarDef['kind']) =>
    input.stars.filter((star) => star.kind === kind && star.regions[0] === region);

  const plan = (atLeast: number) => new Map(REGION_IDS.map((region) => {
    const wheels = wheelsOf(own(region, 'ability'), own(region, 'twist'));
    return [region, planRegion(region, wheels, own(region, 'big'), atLeast)];
  }));
  // One region that needs more room gives all of them more rings; bosses stay outside those.
  const rings = Math.max(...[...plan(input.rings ?? FIGHT_RINGS).values()].map((rows) => rows.length)) + 1;
  const plans = plan(rings);

  const spot = (region: RegionId, ring: number, index: number) => {
    const angle = regionAngle(region) + ((index - (ring - 1) / 2) * REGION_WIDTH) / ring;
    return { x: Math.cos(angle) * ring * RING_STEP, y: Math.sin(angle) * ring * RING_STEP };
  };

  for (const region of REGION_IDS) {
    const places: Place[] = [];
    regions.set(region, places);
    const put = (id: StarId, star: string, x: number, y: number): Spot => {
      const at = { id, x: round(x), y: round(y) };
      stars.push({ ...at, star, region });
      return at;
    };
    const pick = themePicker(small, region);

    // The way in: one star that splits in two.
    {
      const out = regionAngle(region);
      const theme = pick(`${region}.1.0`);
      const at = (i: number, radius: number, turn: number) =>
        put(`${region}.1.0.${letter(i)}`, theme(i), Math.cos(out + turn) * radius, Math.sin(out + turn) * radius);
      const [a, b, c] = [at(0, 1.15, (hash(`${region}.in`) - 0.5) * 0.2), at(1, 2.3, -0.27), at(2, 2.3, 0.27)];
      connect(HEART, a.id);
      connect(a.id, b.id);
      connect(a.id, c.id);
      places.push({ id: `${region}.1.0`, ring: 1, index: 0, ...spot(region, 1, 0), stars: [a, b, c] });
    }

    const motif = MOTIFS[region];
    plans.get(region)!.forEach((row, before) => row.forEach((what, index) => {
      const ring = before + 2;
      const id = `${region}.${ring}.${index}`;
      const middle = spot(region, ring, index);
      middle.x += (hash(`${id}/x`) - 0.5) * 0.2;
      middle.y += (hash(`${id}/y`) - 0.5) * 0.2;
      const theme = pick(id);
      const around: Spot[] = [];
      if (what.kind === 'wheel') {
        // One of the spokes points at the Heart.
        const inward = Math.atan2(-middle.y, -middle.x) + (hash(`${id}/turn`) - 0.5) * 0.4;
        const at = (turn: number, away: number) => [
          middle.x + Math.cos(inward + turn) * away, middle.y + Math.sin(inward + turn) * away,
        ] as const;
        for (let i = 0; i < 6; i++) {
          around.push(put(`${id}.${letter(i)}`, theme(i), ...at(((i - SPOKES[0]!) * Math.PI) / 3, WHEEL_SIZE)));
        }
        around.forEach((star, i) => connect(star.id, around[(i + 1) % 6]!.id));
        const { ability, twists } = what.wheel;
        const hub = put(ability?.id ?? `${id}.hub`, ability?.id ?? theme(6), middle.x, middle.y);
        for (const i of SPOKES) connect(around[i]!.id, hub.id);
        twists.forEach((twist, i) => {
          const star = put(twist.id, twist.id, ...at(twistTurn(i, twists.length), TWIST_AWAY));
          connect(hub.id, star.id);
        });
      } else {
        const turn = (hash(`${id}/turn`) - 0.5) * 0.6;
        const size = FIGURE_SIZE * (0.95 + 0.1 * hash(`${id}/size`));
        const mirror = hash(`${id}/mirror`) < 0.5 ? -1 : 1;
        const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
        const at = (x: number, y: number) =>
          [middle.x + mirror * x * cos - y * sin, middle.y + mirror * x * sin + y * cos] as const;
        motif.points.forEach(([x, y], i) => around.push(put(`${id}.${letter(i)}`, theme(i), ...at(x, y))));
        for (const [a, b] of motif.lines) connect(around[a]!.id, around[b]!.id);
        if (what.big) {
          put(what.big.id, what.big.id, ...at(...motif.hub));
          for (const i of motif.hubLines) connect(around[i]!.id, what.big.id);
        }
      }

      const place: Place = { id, ring, index, ...middle, stars: around };
      const parents = places.filter((other) => other.ring === ring - 1 && (other.index === index || other.index === index - 1));
      parents.sort((a, b) => hash(`${id}>${a.id}`) - hash(`${id}>${b.id}`));
      const sibling = places.find((other) => other.ring === ring && other.index === index - 1);
      const [first, second] = parents;
      connect(...ids(closest(first!.stars, around)));
      const open = hash(`${id}/open`);
      if (second && open < 0.6) connect(...ids(closest(second.stars, around)));
      else if (sibling && open < 0.85) connect(...ids(closest(sibling.stars, around)));
      places.push(place);
    }));
  }

  const used = new Map<number, number>();
  for (const duo of input.stars) {
    if (duo.kind !== 'duo') continue;
    const [a, b] = duo.regions.map((region) => REGION_IDS.indexOf(region)) as [number, number];
    const count = REGION_IDS.length;
    const [low, high] = (a + 1) % count === b ? [a, b] : [b, a];
    if ((low + 1) % count !== high) throw new Error(`${duo.id} connects regions that do not touch`);
    const before = used.get(low) ?? 0;
    used.set(low, before + 1);
    const ring = DUO_RINGS[before];
    if (!ring) throw new Error(`No room for ${duo.id}`);
    const edge = (region: number, index: number) =>
      regions.get(REGION_IDS[region]!)!.find((one) => one.ring === ring && one.index === index)!.stars;
    const [from, to] = closest(edge(low, ring - 1), edge(high, 0));
    stars.push({
      id: duo.id, star: duo.id, region: duo.regions[0], x: round((from.x + to.x) / 2), y: round((from.y + to.y) / 2),
    });
    connect(from.id, duo.id);
    connect(duo.id, to.id);
  }

  for (const { boss, figure, ring } of bossPlaces(input.bosses, rings + 1, BOSS_STEP)) {
    const { region } = figure;
    const out = regionAngle(region);
    const away = ring * RING_STEP + 0.1;
    // The root points at the Heart; the figure turns along, but never upside down.
    const turn = out - Math.PI / 2;
    const upsideDown = Math.sin(out) < -0.2;
    const [cos, sin] = [Math.cos(upsideDown ? turn + Math.PI : turn) * BOSS_SIZE, Math.sin(upsideDown ? turn + Math.PI : turn) * BOSS_SIZE];
    const theme = themePicker(small, region)(boss);
    const left = figure.points.map(([x, y], i) => {
      const star = {
        id: `${boss}.${letter(i)}`, x: round(Math.cos(out) * away + x * cos - y * sin), y: round(Math.sin(out) * away + x * sin + y * cos),
      };
      stars.push({ ...star, star: theme(i), region, fromBoss: boss });
      return star;
    });
    for (const [a, b] of figure.lines) connect(left[a]!.id, left[b]!.id);
    const near = regions.get(region)!.filter((one) => one.ring >= rings).flatMap((one) => one.stars);
    connect(...ids(closest(near, upsideDown ? left : [left[figure.root]!])));
  }

  return { stars, paths };
}

type Filled = { kind: 'figure'; big?: FightStarDef } | { kind: 'wheel'; wheel: Wheel };

/** Twists by ability, in the order in which the abilities or their first twist are given. */
function wheelsOf(abilities: readonly FightStarDef[], twists: readonly FightStarDef[]) {
  const wheels = new Map<string, Wheel>(abilities.map((star) => [star.ability ?? star.id, { ability: star, twists: [] }]));
  for (const twist of twists) {
    const key = twist.ability ?? twist.id;
    if (!wheels.has(key)) wheels.set(key, { twists: [] });
    wheels.get(key)!.twists.push(twist);
  }
  const all = [...wheels.values()];
  return { learn: all.filter((wheel) => wheel.ability), known: all.filter((wheel) => !wheel.ability) };
}

/** Fills the plan, and adds rings until everything has a place. Starts at the second ring. */
function planRegion(
  region: RegionId, { learn, known }: ReturnType<typeof wheelsOf>, big: readonly FightStarDef[], rings: number,
): Filled[][] {
  const wait = { learn: [...learn], known: [...known], big: [...big] };
  const mirrored = REGION_IDS.indexOf(region) % 2 === 1;
  const rows: Filled[][] = [];
  for (let ring = 2; ring <= rings || wait.learn.length || wait.known.length || wait.big.length; ring++) {
    const plan = PLAN[ring - 2];
    const row = Array.from({ length: ring }, (_, index): Filled => {
      const what = plan?.[index] ?? beyond(ring, index);
      if (what === 'A' || what === 'K') {
        const wheel = what === 'K' ? wait.known.shift() : wait.learn.shift() ?? (plan ? undefined : wait.known.shift());
        if (wheel) return { kind: 'wheel', wheel };
      }
      const star = what === 'B' ? wait.big.shift() : undefined;
      return star ? { kind: 'figure', big: star } : { kind: 'figure' };
    });
    rows.push(mirrored ? row.reverse() : row);
  }
  return rows;
}

/** How many kinds of small stars one constellation has. */
const THEME = 3;

/**
 * Every constellation is about a few things, so where you walk is a choice. The
 * kinds depend on its own name only: a new kind takes over some places and the
 * rest stay as they were.
 */
function themePicker(small: readonly FightStarDef[], region: RegionId) {
  const here = small.filter((star) => (star.regions as readonly RegionId[]).includes(region));
  if (!here.length) throw new Error(`No kind of small star for ${region}`);
  return (place: string) => {
    const theme = here.map((star) => ({ id: star.id, rank: hash(`${place}:${star.id}`) }))
      .sort((a, b) => b.rank - a.rank).slice(0, THEME);
    return (index: number) => theme[index % theme.length]!.id;
  };
}

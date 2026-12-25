import {
  REGION_IDS, type BigStarDef, type ChallengeId, type DuoStarDef, type RegionId, type SkyMap,
  type SkyStar, type SmallStarKindDef, type SmallStarKindId, type StarId,
} from '../../contracts/index.ts';
import { hash } from './hash.ts';
import { ANY_BOSS, BOSS_FIGURES, MOTIFS, type BossFigure } from './shapes.ts';

export interface SkyInput {
  smallKinds: readonly SmallStarKindDef[];
  /** Take their places per region in this order, nearest to the Heart first. */
  bigStars: readonly BigStarDef[];
  duoStars: readonly DuoStarDef[];
  /** Bosses that leave a constellation behind. */
  bosses: readonly ChallengeId[];
  /** How many rings of constellations each region has. Growing never changes the inner ones. */
  rings?: number;
}

export const HEART: StarId = 'heart';
export const DEFAULT_RINGS = 4;

/** Part of its sixth of the circle that a region fills; the rest is the border. */
const REGION_WIDTH = (Math.PI / 3) * 0.88;
const MOTIF_SIZE = 0.66;
const BOSS_SIZE = 0.95;
/** The first ring where the middle place is kept free for bosses, and how often after that. */
const BOSS_RING = 5;
const BOSS_RING_STEP = 2;
const DUO_RING = 3;
/** Places of big stars as [ring, index]. More big stars than places move on to the outer rings. */
const BIG_PLACES: readonly (readonly [number, number])[] = [[2, 0], [2, 1], [3, 0], [3, 2], [4, 1], [4, 2]];

const ringRadius = (ring: number) => (ring === 1 ? 1.55 : 3.8 + (ring - 2) * 2.2);
const isBossPlace = (ring: number, index: number) =>
  ring >= BOSS_RING && (ring - BOSS_RING) % BOSS_RING_STEP === 0 && index === (ring - 1) / 2;

export const regionAngle = (region: RegionId) =>
  Math.PI / 2 + (REGION_IDS.indexOf(region) * Math.PI * 2) / REGION_IDS.length;

interface Spot { id: StarId; x: number; y: number }
interface Cluster extends Spot { ring: number; index: number; stars: Spot[] }

const distance = (a: Spot, b: Spot) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
/** Sine and cosine may differ in the last digit between devices. */
const round = (value: number) => Math.round(value * 1000) / 1000 || 0;

/** The closest pair. Of pairs that are as good as equal the first wins, on every device. */
function closest(from: readonly Spot[], to: readonly Spot[]): [Spot, Spot] {
  let best: [Spot, Spot] | undefined;
  let shortest = Infinity;
  for (const a of from) for (const b of to) {
    const d = distance(a, b);
    if (d < shortest - 0.002) {
      shortest = d;
      best = [a, b];
    }
  }
  if (!best) throw new Error('No stars to connect');
  return best;
}

/** Makes the map of the sky. The same input always gives the same map. */
export function generateSky(input: SkyInput): SkyMap {
  const rings = input.rings ?? DEFAULT_RINGS;
  const stars: SkyStar[] = [{ kind: 'heart', id: HEART, x: 0, y: 0 }];
  const paths: [StarId, StarId][] = [];
  const connect = (a: StarId, b: StarId) => paths.push([a, b]);
  const clusters = new Map<RegionId, Cluster[]>();
  const kindOf = kindPicker(input.smallKinds);

  const place = (region: RegionId, ring: number, index: number) => {
    const angle = regionAngle(region) + ((index - (ring - 1) / 2) * REGION_WIDTH) / ring;
    const radius = ringRadius(ring);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  };

  for (const region of REGION_IDS) {
    const own: Cluster[] = [];
    clusters.set(region, own);
    const big = input.bigStars.filter((star) => star.region === region);
    const addSmall = (id: StarId, x: number, y: number, used: Set<SmallStarKindId>, from?: ChallengeId): Spot => {
      const star = { id, x: round(x), y: round(y) };
      stars.push({
        kind: 'small', ...star, region, smallKind: kindOf(id, region, used), ...(from ? { fromBoss: from } : {}),
      });
      return star;
    };

    // The way in: one star that splits in two.
    {
      const out = regionAngle(region);
      const used = new Set<SmallStarKindId>();
      const at = (id: string, radius: number, turn: number) =>
        addSmall(`${region}-1-0-${id}`, Math.cos(out + turn) * radius, Math.sin(out + turn) * radius, used);
      const [a, b, c] = [at('a', 1.12, (hash(`${region}-in`) - 0.5) * 0.2), at('b', 1.98, -0.24), at('c', 1.98, 0.24)];
      connect(HEART, a.id);
      connect(a.id, b.id);
      connect(a.id, c.id);
      own.push({ id: `${region}-1-0`, ring: 1, index: 0, ...place(region, 1, 0), stars: [a, b, c] });
    }

    const motif = MOTIFS[region];
    const bigPlaces = [...BIG_PLACES];
    for (let ring = BOSS_RING; ring <= rings && bigPlaces.length < big.length; ring++) {
      for (let index = 0; index < ring; index += 2) if (!isBossPlace(ring, index)) bigPlaces.push([ring, index]);
    }
    if (big.length > bigPlaces.length) throw new Error(`No room for ${big.length} big stars in ${region}`);

    for (let ring = 2; ring <= rings; ring++) for (let index = 0; index < ring; index++) {
      if (isBossPlace(ring, index)) continue;
      const id = `${region}-${ring}-${index}`;
      const middle = place(region, ring, index);
      middle.x += (hash(`${id}/x`) - 0.5) * 0.16;
      middle.y += (hash(`${id}/y`) - 0.5) * 0.16;
      const turn = (hash(`${id}/turn10`) - 0.5) * 0.5;
      const size = MOTIF_SIZE * (0.94 + 0.12 * hash(`${id}/size10`));
      const mirror = hash(`${id}/mirror10`) < 0.5 ? -1 : 1;
      const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
      const at = (x: number, y: number) =>
        [middle.x + mirror * x * cos - y * sin, middle.y + mirror * x * sin + y * cos] as const;

      const used = new Set<SmallStarKindId>();
      const own6 = motif.points.map(([x, y], i) => addSmall(`${id}-${letter(i)}`, ...at(x, y), used));
      for (const [a, b] of motif.lines) connect(own6[a]!.id, own6[b]!.id);

      const bigStar = big[bigPlaces.findIndex(([r, i]) => r === ring && i === index)];
      const [hx, hy] = at(...motif.hub);
      if (bigStar) {
        stars.push({ kind: 'big', id: bigStar.id, region, x: round(hx), y: round(hy), bigStar: bigStar.id });
        for (const i of motif.hubLines) connect(own6[i]!.id, bigStar.id);
      }

      const cluster: Cluster = { id, ring, index, ...middle, stars: own6 };
      const parents = own.filter((other) => other.ring === ring - 1 && (other.index === index || other.index === index - 1));
      parents.sort((a, b) => hash(`${id}>${a.id}`) - hash(`${id}>${b.id}`));
      const siblings = own.filter((other) => other.ring === ring && other.index === index - 1);
      // Behind a place that is kept free there may be no parent.
      const [first = siblings[0] ?? own.findLast((other) => other.ring === ring - 1), second] = parents;
      if (first) connect(...ids(closest(first.stars, own6)));
      const open = hash(`${id}/open`);
      if (second && open < 0.6) connect(...ids(closest(second.stars, own6)));
      else if (siblings[0] && siblings[0] !== first && open < 0.85) connect(...ids(closest(siblings[0].stars, own6)));
      own.push(cluster);
    }
  }

  for (const duo of input.duoStars) {
    const [a, b] = duo.regions.map((region) => REGION_IDS.indexOf(region)) as [number, number];
    const count = REGION_IDS.length;
    const [low, high] = (a + 1) % count === b ? [a, b] : [b, a];
    if ((low + 1) % count !== high) throw new Error(`${duo.id} connects regions that do not touch`);
    const edge = (region: number, index: number) =>
      clusters.get(REGION_IDS[region]!)!.find((c) => c.ring === DUO_RING && c.index === index)!.stars;
    const [from, to] = closest(edge(low, DUO_RING - 1), edge(high, 0));
    stars.push({
      kind: 'duo', id: duo.id, duoStar: duo.id, region: duo.regions[0], otherRegion: duo.regions[1],
      x: round((from.x + to.x) / 2), y: round((from.y + to.y) / 2),
    });
    connect(from.id, duo.id);
    connect(duo.id, to.id);
  }

  for (const { boss, figure, ring } of bossPlaces(input.bosses)) {
    const { region } = figure;
    const middle = place(region, ring, (ring - 1) / 2);
    const used = new Set<SmallStarKindId>();
    // The root points at the Heart; the figure turns along, but never upside down.
    const turn = Math.atan2(middle.y, middle.x) - Math.PI / 2;
    const upright = Math.sin(regionAngle(region)) < -0.2 ? turn + Math.PI : turn;
    const [cos, sin] = [Math.cos(upright) * BOSS_SIZE, Math.sin(upright) * BOSS_SIZE];
    const own = figure.points.map(([x, y], i) => {
      const id = `${boss}-${letter(i)}`;
      const star = { id, x: round(middle.x + x * cos - y * sin), y: round(middle.y + x * sin + y * cos) };
      stars.push({ kind: 'small', ...star, region, smallKind: kindOf(id, region, used), fromBoss: boss });
      return star;
    });
    for (const [a, b] of figure.lines) connect(own[a]!.id, own[b]!.id);
    const inner = clusters.get(region)!.filter((cluster) => cluster.ring < ring && cluster.ring >= ring - 1);
    const near = (inner.length ? inner : clusters.get(region)!).flatMap((cluster) => cluster.stars);
    connect(...ids(closest(near, upright === turn ? [own[figure.root]!] : own)));
  }

  return { stars, paths };
}

const ids = ([a, b]: [Spot, Spot]): [StarId, StarId] => [a.id, b.id];
const letter = (index: number) => String.fromCharCode(97 + index);

/** Known bosses have a fixed region; others get one that is still free, in the order they are given. */
function bossPlaces(bosses: readonly ChallengeId[]) {
  const taken = new Map<RegionId, number>();
  const known = bosses.flatMap((boss) => (BOSS_FIGURES[boss] ? [BOSS_FIGURES[boss].region] : []));
  return bosses.map((boss) => {
    let figure: BossFigure | undefined = BOSS_FIGURES[boss];
    if (!figure) {
      const load = (region: RegionId) => Math.max(taken.get(region) ?? 0, known.includes(region) ? 1 : 0);
      const region = REGION_IDS.reduce((best, next) => (load(next) < load(best) ? next : best));
      figure = { ...ANY_BOSS, region };
    }
    const before = taken.get(figure.region) ?? 0;
    // Room next to a fixed figure that comes later in the list.
    const fixedLater = !BOSS_FIGURES[boss] && before === 0 && known.includes(figure.region) ? 1 : 0;
    taken.set(figure.region, before + 1 + fixedLater);
    return { boss, figure, ring: BOSS_RING + (before + fixedLater) * BOSS_RING_STEP };
  });
}

/**
 * Half of the stars get a kind that belongs to their region, the rest one that
 * fits everywhere. Stars of one constellation differ as long as there are enough
 * kinds. A new kind only takes over the stars it wins; the others keep theirs.
 */
function kindPicker(kinds: readonly SmallStarKindDef[]) {
  const everywhere = kinds.filter((kind) => !kind.region);
  return (star: StarId, region: RegionId, used: Set<SmallStarKindId>): SmallStarKindId => {
    const local = kinds.filter((kind) => kind.region === region);
    const preferred = local.length && (hash(`${star}/own`) < 0.5 || !everywhere.length) ? local : everywhere;
    const all = [...local, ...everywhere];
    if (!all.length) throw new Error(`No kind of small star for ${region}`);
    const fresh = (list: readonly SmallStarKindDef[]) => list.filter((kind) => !used.has(kind.id));
    const pool = [fresh(preferred), fresh(all), all].find((list) => list.length)!;
    const chosen = pool.reduce((best, kind) => (hash(`${star}:${kind.id}`) > hash(`${star}:${best.id}`) ? kind : best));
    used.add(chosen.id);
    return chosen.id;
  };
}

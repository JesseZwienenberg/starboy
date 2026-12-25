/**
 * Players who build along real paths and change one thing at a time. The gate
 * measures with them, and the app checks with them whether a challenge can be won.
 */
import type {
  BigStarId, Catalog, ChallengeDef, Force, Loadout, LoadoutEffect, Means, Order, OrderAction, OrderCondition, Orders,
  PartId, SkyStar,
} from '../contracts/index.ts';
import { FORCES, PART_IDS } from '../contracts/index.ts';
import { createRng, type Rng } from './rng.ts';
import { simulate } from './simulate.ts';

export interface SearchBuild {
  parts: PartId[];
  /** Indexes of lit stars, going up. */
  stars: number[];
  orders: Order[];
}

export interface Search {
  randomBuild(rng: Rng, points: number): SearchBuild;
  /** One change, the way a player makes it without knowing what is good. */
  mutate(rng: Rng, build: SearchBuild, points: number): SearchBuild;
  toLoadout(build: SearchBuild): Loadout;
  bigStarsOf(build: SearchBuild): BigStarId[];
}

/** How often a player lights a star just because it is next to the path. */
const STROLL = 0.7;

export function createSearch(catalog: Catalog): Search {
  const stars = catalog.sky.stars;
  const indexOf = new Map(stars.map((star, index) => [star.id, index]));
  const HEART = stars.findIndex((star) => star.kind === 'heart');
  const ties: number[][] = stars.map(() => []);
  for (const [a, b] of catalog.sky.paths) {
    ties[indexOf.get(a)!]!.push(indexOf.get(b)!);
    ties[indexOf.get(b)!]!.push(indexOf.get(a)!);
  }
  const bigById = new Map(catalog.bigStars.map((star) => [star.id, star]));
  const duoById = new Map(catalog.duoStars.map((star) => [star.id, star]));
  const kindById = new Map(catalog.smallKinds.map((kind) => [kind.id, kind]));
  const partOfRegion = new Map(catalog.parts.map((part) => [part.region, part.id]));

  const effectsOf = (star: SkyStar): LoadoutEffect[] => {
    switch (star.kind) {
      case 'heart': return [];
      case 'big': return bigById.get(star.bigStar)!.effects.map((effect) => ({ source: { from: 'big', id: star.bigStar }, effect, strength: 1 }));
      case 'duo': return duoById.get(star.duoStar)!.effects.map((effect) => ({ source: { from: 'duo', id: star.duoStar }, effect, strength: 1 }));
      case 'small': return kindById.get(star.smallKind)!.effects.map((effect) => ({ source: { from: 'small', star: star.id, kind: star.smallKind }, effect, strength: 1 }));
    }
  };
  const starEffects = stars.map(effectsOf);

  /** Big and duo stars that do something for this row. */
  const goalsFor = (row: readonly PartId[]): number[] => stars.flatMap((star, index) => {
    if (star.kind === 'big') {
      const { part } = bigById.get(star.bigStar)!;
      return part === undefined || row.includes(part) ? [index] : [];
    }
    if (star.kind !== 'duo') return [];
    return duoById.get(star.duoStar)!.regions.every((region) => row.includes(partOfRegion.get(region)!)) ? [index] : [];
  });
  const goalCache = new Map<string, number[]>();
  function goals(row: readonly PartId[]): number[] {
    const key = [...row].sort().join();
    let found = goalCache.get(key);
    if (!found) goalCache.set(key, found = goalsFor(row));
    return found;
  }

  const bigStarsOf = (build: SearchBuild): BigStarId[] =>
    build.stars.flatMap((index) => { const star = stars[index]!; return star.kind === 'big' ? [star.bigStar] : []; });

  /** Shortest way from what is lit to the target. */
  function route(lit: Uint8Array, target: number): number[] {
    const from = new Int16Array(stars.length).fill(-1);
    const queue = [target];
    from[target] = target;
    // Backwards, so the walk stops at the first lit star.
    for (let head = 0; head < queue.length; head++) {
      const at = queue[head]!;
      for (const next of ties[at]!) {
        if (from[next] !== -1) continue;
        from[next] = at;
        if (lit[next]) {
          const path: number[] = [];
          for (let step = at; ; step = from[step]!) { path.push(step); if (step === target) return path; }
        }
        queue.push(next);
      }
    }
    return [];
  }

  /** Spends the points that are left: first on big stars worth walking to, then on whatever is next to the path. */
  function spend(rng: Rng, row: readonly PartId[], lit: Uint8Array, left: number): void {
    const wanted = goals(row).filter((index) => !lit[index]);
    while (left > 0 && wanted.length > 0) {
      if (rng.next() < STROLL) { lit[rng.pick(edge(lit))] = 1; left--; continue; }
      const options = [rng.pick(wanted), rng.pick(wanted)].map((goal) => ({ goal, path: route(lit, goal) }));
      const best = options[1]!.path.length < options[0]!.path.length ? options[1]! : options[0]!;
      if (best.path.length > left) { wanted.splice(wanted.indexOf(best.goal), 1); continue; }
      for (const index of best.path) { lit[index] = 1; left--; }
      for (let i = wanted.length - 1; i >= 0; i--) if (lit[wanted[i]!]) wanted.splice(i, 1);
    }
    for (; left > 0; left--) {
      const next = edge(lit);
      lit[rng.pick(next)] = 1;
    }
  }

  const edge = (lit: Uint8Array): number[] => stars.flatMap((_, index) => (!lit[index] && ties[index]!.some((tie) => lit[tie]) ? [index] : []));

  const toList = (lit: Uint8Array): number[] => stars.flatMap((_, index) => (lit[index] && index !== HEART ? [index] : []));
  function toLit(list: readonly number[]): Uint8Array {
    const lit = new Uint8Array(stars.length);
    lit[HEART] = 1;
    for (const index of list) lit[index] = 1;
    return lit;
  }
  /** Turns a star off, and everything that no longer hangs together with the Heart. Gives the points back. */
  function giveBack(lit: Uint8Array, star: number): number {
    lit[star] = 0;
    const reached = new Uint8Array(stars.length);
    const queue = [HEART];
    reached[HEART] = 1;
    for (let head = 0; head < queue.length; head++) for (const next of ties[queue[head]!]!) {
      if (lit[next] && !reached[next]) { reached[next] = 1; queue.push(next); }
    }
    let back = 1;
    for (let i = 0; i < lit.length; i++) if (lit[i] && !reached[i]) { lit[i] = 0; back++; }
    return back;
  }

  function randomOrder(rng: Rng, row: readonly PartId[]): Order {
    const force = (): Force => rng.pick(FORCES);
    const whens: (() => OrderCondition)[] = [
      () => ({ if: 'reserveBelow', share: rng.pick([0.25, 0.4, 0.6]) }),
      () => (rng.next() < 0.3 ? { if: 'partTired' } : { if: 'partTired', part: rng.pick(row) }),
      () => ({ if: 'firstPhase' }), () => ({ if: 'lastPhase' }),
      () => ({ if: 'phaseWants', force: force() }), () => ({ if: 'stockFull', force: force() }),
    ];
    const thens: (() => OrderAction)[] = [
      () => ({ do: 'deliver', force: force() }), () => ({ do: 'save' }), () => ({ do: 'rest', part: rng.pick(row) }),
      () => ({ do: 'allOut' }), () => ({ do: 'keepStock' }),
    ];
    return { when: rng.pick(whens)(), then: rng.pick(thens)() };
  }

  function randomBuild(rng: Rng, points: number): SearchBuild {
    const bench: PartId[] = [...PART_IDS];
    const row: PartId[] = [];
    while (row.length < 4) row.push(...bench.splice(rng.below(bench.length), 1));
    const lit = toLit([]);
    spend(rng, row, lit, points);
    return { parts: row, stars: toList(lit), orders: [0, 1, 2].map(() => randomOrder(rng, row)) };
  }

  function mutate(rng: Rng, build: SearchBuild, points: number): SearchBuild {
    const what = rng.next();
    if (what < 0.2) {
      const row = [...build.parts];
      const a = rng.below(4);
      const b = (a + 1 + rng.below(3)) % 4;
      [row[a], row[b]] = [row[b]!, row[a]!];
      return { ...build, parts: row };
    }
    if (what < 0.28) {
      const row = [...build.parts];
      row[rng.below(4)] = rng.pick(PART_IDS.filter((id) => !row.includes(id)));
      return { ...build, parts: row };
    }
    if (what < 0.33) return { ...randomBuild(rng, points), orders: build.orders };
    if (what < 0.8) {
      // Give one star back, now and then a big one, and spend the points again.
      const lit = toLit(build.stars);
      const big = build.stars.filter((index) => stars[index]!.kind !== 'small');
      const star = big.length > 0 && rng.next() < 0.6 ? rng.pick(big) : rng.pick(build.stars);
      const back = giveBack(lit, star);
      spend(rng, build.parts, lit, back);
      return { ...build, stars: toList(lit) };
    }
    const orders = [...build.orders];
    orders[rng.below(orders.length)] = randomOrder(rng, build.parts);
    return { ...build, orders };
  }

  const toLoadout = (build: SearchBuild): Loadout => ({
    parts: build.parts,
    effects: build.stars.flatMap((index) => starEffects[index]!),
    orders: build.orders as unknown as Orders,
  });

  return { randomBuild, mutate, toLoadout, bigStarsOf };
}

/** Whether a fixed, repeatable search finds a winning build in `candidates` tries. */
export function canBeWon(challenge: ChallengeDef, means: Means, candidates: number): boolean {
  const search = createSearch(means.catalog);
  const rng = createRng(20);
  // Starting over now and then helps more than climbing on from a dead end.
  const perStart = Math.max(40, Math.floor(candidates / 5));
  let build = search.randomBuild(rng, means.points);
  let best = -1;
  for (let tried = 0; tried < candidates; tried++) {
    const fresh = tried % perStart === 0;
    const next = fresh ? search.randomBuild(rng, means.points) : search.mutate(rng, build, means.points);
    const result = simulate({ loadout: search.toLoadout(next), challenge });
    if (result.won) return true;
    if (fresh || result.reached >= best) { build = next; best = result.reached; }
  }
  return false;
}

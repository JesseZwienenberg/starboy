import type { ChallengeId, SkyMap, SkyStar, StarId } from '../../contracts/index.ts';
import { HEART } from './generate.ts';

/** Which stars are lit: the keys of `Build.stars`, or any set of ids. The Heart may be left out. */
export type LitStars = ReadonlySet<StarId>;

/** Questions about paths. Make one per map and keep it. */
export interface SkyGraph {
  star(id: StarId): SkyStar | undefined;
  neighbours(id: StarId): readonly StarId[];
  /** Unlit stars that are tied to a lit one or to the Heart. */
  choosable(lit: LitStars): Set<StarId>;
  /** The fewest unlit stars to light, in order, to end with `target`. Empty when it is lit or out of reach. */
  route(lit: LitStars, target: StarId): StarId[];
  /** From the Heart to `target` through lit stars only, both included. Empty when they are not tied together. */
  litPath(lit: LitStars, target: StarId): StarId[];
  /** Lit stars that lose their connection when `star` is given back. */
  stranded(lit: LitStars, star: StarId): StarId[];
  /** Lit stars that hang together with the Heart. For builds from before the sky changed. */
  connected(lit: LitStars): Set<StarId>;
  /** Steps from the Heart. */
  depth(id: StarId): number;
}

export function createGraph(map: SkyMap): SkyGraph {
  const stars = new Map(map.stars.map((star) => [star.id, star]));
  const ties = new Map<StarId, StarId[]>(map.stars.map((star) => [star.id, []]));
  for (const [a, b] of map.paths) {
    ties.get(a)?.push(b);
    ties.get(b)?.push(a);
  }
  const neighbours = (id: StarId): readonly StarId[] => ties.get(id) ?? [];

  const connected = (lit: LitStars, without?: StarId) => {
    const reached = new Set<StarId>([HEART]);
    for (const id of reached) for (const next of neighbours(id)) {
      if (lit.has(next) && next !== without) reached.add(next);
    }
    reached.delete(HEART);
    return reached;
  };

  const depths = new Map<StarId, number>([[HEART, 0]]);
  for (const [id, depth] of depths) for (const next of neighbours(id)) {
    if (!depths.has(next)) depths.set(next, depth + 1);
  }

  return {
    star: (id) => stars.get(id),
    neighbours,
    connected: (lit) => connected(lit),
    depth: (id) => depths.get(id) ?? Infinity,
    choosable(lit) {
      const found = new Set<StarId>();
      for (const id of [HEART, ...connected(lit)]) for (const next of neighbours(id)) {
        if (!lit.has(next) && next !== HEART) found.add(next);
      }
      return found;
    },
    route(lit, target) {
      const own = connected(lit);
      if (target === HEART || own.has(target)) return [];
      const cameFrom = new Map<StarId, StarId | undefined>([HEART, ...own].map((id) => [id, undefined]));
      for (const id of cameFrom.keys()) {
        if (id === target) break;
        for (const next of neighbours(id)) if (!cameFrom.has(next)) cameFrom.set(next, id);
      }
      const route: StarId[] = [];
      for (let id: StarId | undefined = cameFrom.has(target) ? target : undefined; id && id !== HEART && !own.has(id); id = cameFrom.get(id)) {
        route.unshift(id);
      }
      return route;
    },
    litPath(lit, target) {
      const cameFrom = new Map<StarId, StarId | undefined>([[HEART, undefined]]);
      for (const id of cameFrom.keys()) for (const next of neighbours(id)) {
        if (!cameFrom.has(next) && (next === target || (id !== target && lit.has(next)))) cameFrom.set(next, id);
      }
      const path: StarId[] = [];
      for (let id = cameFrom.has(target) ? target : undefined; id; id = cameFrom.get(id)) path.unshift(id);
      return path;
    },
    stranded(lit, star) {
      const left = connected(lit, star);
      return [...connected(lit)].filter((id) => id !== star && !left.has(id));
    },
  };
}

/** The sky as it is now: without what unbeaten bosses still hold. */
export function visibleSky(map: SkyMap, beaten: readonly ChallengeId[]): SkyMap {
  const stars = map.stars.filter((star) => star.kind === 'heart' || !star.fromBoss || beaten.includes(star.fromBoss));
  const present = new Set(stars.map((star) => star.id));
  return { stars, paths: map.paths.filter(([a, b]) => present.has(a) && present.has(b)) };
}

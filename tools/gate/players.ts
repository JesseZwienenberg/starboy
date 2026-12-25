/** The players of the gate: they build along the real sky, and carry items and coloured points. */
import type { BigStarId, Catalog, Loadout, OwnedItem, PartId } from '../../src/contracts/index.ts';
import { items } from '../../src/content/items.ts';
import { bigStars, bosses, duoStars, parts, smallKinds } from '../../src/engine/data/index.ts';
import { carriedEffects } from '../../src/engine/resolve.ts';
import type { Rng } from '../../src/engine/rng.ts';
import { createSearch, type SearchBuild } from '../../src/engine/search.ts';
import { generateSky, visibleSky } from '../../src/sky/map/index.ts';
import { KITS, type Kit, type KitId } from './kits.ts';

export interface GateBuild extends SearchBuild {
  carried: Partial<Record<PartId, OwnedItem>>;
  self?: OwnedItem;
}

export interface Players {
  randomBuild(rng: Rng, points: number): GateBuild;
  mutate(rng: Rng, build: GateBuild, points: number): GateBuild;
  toLoadout(build: GateBuild): Loadout;
  bigStarsOf(build: GateBuild): BigStarId[];
}

export const wholeSky = generateSky({ smallKinds, bigStars, duoStars, bosses: bosses.map((boss) => boss.id) });
const itemById = new Map(items.map((item) => [item.id, item]));
/** How often a change is about an item instead of the rest of the build. */
const ITEM_CHANGE = 0.12;

function createPlayers({ items: own, level, colors, beaten }: Omit<Kit, 'points'>): Players {
  const sky = visibleSky(wholeSky, beaten);
  const catalog: Catalog = { parts, sky, smallKinds, bigStars, duoStars, items };
  const search = createSearch(catalog);
  const defs = own.map((id) => itemById.get(id)!);

  const take = (rng: Rng, item: string): OwnedItem => ({
    item, level, choices: { ...(level >= 3 ? { 3: rng.below(2) as 0 | 1 } : {}), ...(level >= 5 ? { 5: rng.below(2) as 0 | 1 } : {}) },
  });
  const pickFor = (rng: Rng, part: PartId, taken: readonly (OwnedItem | undefined)[]): OwnedItem | undefined => {
    const fits = defs.filter((def) => def.slot === 'part' && (!def.onlyFor || def.onlyFor === part) && !taken.some((one) => one?.item === def.id));
    return fits.length ? take(rng, rng.pick(fits).id) : undefined;
  };
  const pickSelf = (rng: Rng): OwnedItem | undefined => {
    const fits = defs.filter((def) => def.slot === 'self');
    return fits.length ? take(rng, rng.pick(fits).id) : undefined;
  };
  const withItems = (build: SearchBuild, carried: GateBuild['carried'], self: OwnedItem | undefined): GateBuild =>
    ({ ...build, carried, ...(self ? { self } : {}) });

  /** Every star that shines brighter: coloured points at home first, white ones anywhere. */
  function brighter(build: GateBuild): Map<string, number> {
    const strength = new Map<string, number>();
    const small = build.stars.flatMap((index) => { const star = sky.stars[index]!; return star.kind === 'small' ? [star] : []; });
    for (const color of [...colors].sort((a, b) => Number(a === 'white') - Number(b === 'white'))) {
      const star = small.find((one) => !strength.has(one.id) && (color === 'white' || one.region === color));
      if (star) strength.set(star.id, color === 'white' ? 1.25 : 1.5);
    }
    return strength;
  }

  return {
    bigStarsOf: search.bigStarsOf,
    randomBuild(rng, points) {
      const build = search.randomBuild(rng, points);
      const carried: GateBuild['carried'] = {};
      // In random order, so the first part does not always get the first choice.
      for (const part of [...build.parts].sort()) {
        const found = pickFor(rng, part, Object.values(carried));
        if (found) carried[part] = found;
      }
      return withItems(build, carried, pickSelf(rng));
    },
    mutate(rng, build, points) {
      if (defs.length > 0 && rng.next() < ITEM_CHANGE) {
        const place = rng.below(5);
        const part = build.parts[place];
        if (!part) return withItems(build, build.carried, pickSelf(rng));
        const found = pickFor(rng, part, Object.values(build.carried));
        return found ? { ...build, carried: { ...build.carried, [part]: found } } : build;
      }
      const next = search.mutate(rng, build, points);
      // A new part takes over what the old one carried.
      const carried: GateBuild['carried'] = {};
      const free = build.parts.filter((part) => !next.parts.includes(part)).map((part) => build.carried[part]);
      for (const part of next.parts) {
        const item = build.carried[part] ?? (build.parts.includes(part) ? undefined : free.shift());
        if (item) carried[part] = item;
      }
      return withItems(next, carried, build.self);
    },
    toLoadout(build) {
      const { effects, ...rest } = search.toLoadout(build);
      const strength = brighter(build);
      const owned = { items: [...Object.values(build.carried), ...(build.self ? [build.self] : [])], moments: [] };
      return {
        ...rest,
        effects: [
          ...effects.map((one) => (one.source.from === 'small' && strength.has(one.source.star) ? { ...one, strength: strength.get(one.source.star)! } : one)),
          ...parts.flatMap(({ id }) => (build.parts.includes(id) && build.carried[id] ? carriedEffects(build.carried[id].item, id, items, owned) : [])),
          ...(build.self ? carriedEffects(build.self.item, 'self', items, owned) : []),
        ],
      };
    },
  };
}

const known = new Map<KitId | undefined, Players>();
/** Without a kit: only plain points and no items. */
export function playersWith(kit?: KitId): Players {
  let players = known.get(kit);
  if (!players) known.set(kit, players = createPlayers(kit ? KITS[kit] : { items: [], level: 1, colors: [], beaten: [] }));
  return players;
}

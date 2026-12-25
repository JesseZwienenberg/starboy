import type {
  Build, Catalog, Effect, EffectSource, ItemDef, ItemId, Loadout, LoadoutEffect, OwnedThings, PartId, PointColor, RegionId, Stat,
} from '../contracts/index.ts';

const PART_STATS: ReadonlySet<Stat> = new Set(['output', 'fatigueGain', 'recovery', 'linkStrength']);

/** A point shines brighter at home, and a white one everywhere a little. */
const strengthOf = (color: PointColor, region: RegionId): number => (color === region ? 1.5 : color === 'white' ? 1.25 : 1);

/**
 * Looks everything up. The effects follow the order of the catalog, not the order
 * in which the stars were lit, so that never changes an outcome.
 */
export function resolveBuild(build: Build, catalog: Catalog, owned: OwnedThings): Loadout {
  const big = new Map(catalog.bigStars.map((star) => [star.id, star.effects]));
  const duo = new Map(catalog.duoStars.map((star) => [star.id, star.effects]));
  const small = new Map(catalog.smallKinds.map((kind) => [kind.id, kind.effects]));
  const effects: LoadoutEffect[] = [];
  const add = (source: EffectSource, found: readonly Effect[] | undefined, strength = 1): void => {
    for (const effect of found ?? []) effects.push({ source, effect, strength });
  };

  for (const star of catalog.sky.stars) {
    const color = Object.hasOwn(build.stars, star.id) ? build.stars[star.id] : undefined;
    if (color === undefined) continue;
    if (star.kind === 'big') add({ from: 'big', id: star.bigStar }, big.get(star.bigStar));
    else if (star.kind === 'duo') add({ from: 'duo', id: star.duoStar }, duo.get(star.duoStar));
    else if (star.kind === 'small') {
      add({ from: 'small', star: star.id, kind: star.smallKind }, small.get(star.smallKind), strengthOf(color, star.region));
    }
  }

  const used = new Set<ItemId>();
  const carry = (id: ItemId | undefined, carrier: PartId | 'self'): void => {
    if (id === undefined || used.has(id)) return;
    used.add(id);
    effects.push(...carriedEffects(id, carrier, catalog.items, owned));
  };
  // By part and not by place in the row, so changing places is never more than that.
  for (const { id } of catalog.parts) if (build.parts.includes(id)) carry(build.partItems[id], id);
  carry(build.selfItem, 'self');
  return { parts: build.parts, effects, orders: build.orders };
}

/** What an item does for whoever carries it. Nothing when it is not owned or does not fit. */
export function carriedEffects(id: ItemId, carrier: PartId | 'self', items: readonly ItemDef[], owned: OwnedThings): LoadoutEffect[] {
  return (itemEffects(id, carrier, items, owned) ?? []).map((effect) => ({
    source: { from: 'item', id, carrier }, effect: carrier === 'self' ? effect : onCarrier(effect, carrier), strength: 1,
  }));
}

function itemEffects(id: ItemId, carrier: PartId | 'self', items: readonly ItemDef[], owned: OwnedThings): Effect[] | undefined {
  const moment = owned.moments.find((one) => one.id === id);
  const own = owned.items.find((one) => one.item === id);
  if (!moment && !own) return undefined;
  const def = items.find((one) => one.id === (moment ? moment.effectOf : id));
  if (!def || (def.slot === 'self') !== (carrier === 'self')) return undefined;
  if (def.onlyFor && def.onlyFor !== carrier) return undefined;
  const level = own?.level ?? 1;
  const effects = [...(def.levels[level - 1] ?? [])];
  for (const at of [3, 5] as const) {
    const choice = own?.choices[at];
    if (level >= at && choice !== undefined) effects.push(...def.choices[at][choice]);
  }
  return effects;
}

const onCarrier = (effect: Effect, carrier: PartId): Effect =>
  effect.kind === 'stat' && effect.part === undefined && (PART_STATS.has(effect.stat) || effect.when !== undefined)
    ? { ...effect, part: carrier }
    : effect;

import type { ItemId, PointColor, RegionId } from '../contracts/index.ts';
import type {
  AbilityDef, AbilityId, Effect, ElementId, FightBuild, FightCatalog, FightLoadout, FightOwned, FightSource, SelfSlot, SourcedEffect, StatId,
} from '../contracts/fight/index.ts';
import { FIGURES_CARRIED, SELF_SLOTS } from '../contracts/fight/index.ts';

const TWISTS_PER_ABILITY = 2;
/** What an element carries changes that element only, as far as a stat is about abilities. The rest is for the whole player. */
const PER_ABILITY: ReadonlySet<StatId> = new Set(['power', 'abilityPower', 'haste', 'critChance', 'critDamage', 'statusPower', 'fatigueGain', 'linkPower']);

const strengthOf = (color: PointColor, region: RegionId): number => (color === region ? 1.5 : color === 'white' ? 1.25 : 1);

/** Looks everything up, in the order of the catalog, so the order of lighting stars never matters. */
export function resolve(build: FightBuild, catalog: FightCatalog, owned: FightOwned): FightLoadout {
  const effects: SourcedEffect[] = [];
  const stars = new Map(catalog.stars.map((star) => [star.id, star]));
  const learned = new Set<AbilityId>(catalog.abilities.filter((one) => one.known).map((one) => one.id));
  const twists = new Map<AbilityId, number>();
  const figures = new Set([...(catalog.figures ?? []).filter((one) => one.known).map((one) => one.id), ...(owned.figures ?? [])]);

  for (const { id, star, region } of catalog.sky.stars) {
    const color = Object.hasOwn(build.stars, id) ? build.stars[id] : undefined;
    const def = stars.get(star);
    if (color === undefined || !def) continue;
    if (def.kind === 'ability' && def.ability) learned.add(def.ability);
    if (def.figure) figures.add(def.figure);
    if (def.kind === 'twist' && def.ability) {
      const before = twists.get(def.ability) ?? 0;
      if (before >= TWISTS_PER_ABILITY) continue;
      twists.set(def.ability, before + 1);
    }
    const source: FightSource = def.kind === 'twist' ? { from: 'twist', id: def.id }
      : def.kind === 'big' || def.kind === 'duo' ? { from: def.kind, id: def.id } : { from: 'small', star: id, kind: def.id };
    const strength = def.kind === 'small' && !catalog.plainPoints ? strengthOf(color, region) : 1;
    for (const effect of def.effects) effects.push({ source, effect, strength });
  }

  const used = new Set<ItemId>();
  const carry = (id: ItemId | undefined, carrier: ElementId | SelfSlot): void => {
    if (id === undefined || used.has(id)) return;
    used.add(id);
    for (const effect of itemEffects(id, carrier, catalog, owned)) effects.push({ source: { from: 'item', id, carrier }, effect, strength: 1 });
  };
  for (const { id } of catalog.elements) if (build.row.includes(id)) carry(build.elementItems[id], id);
  for (const slot of SELF_SLOTS) carry(build.selfItems[slot], slot);

  const carried = [...new Set(build.figures ?? [])].filter((id) => figures.has(id)).flatMap((id) => (catalog.figures ?? []).filter((one) => one.id === id));
  return {
    row: build.row, abilities: build.row.map((element) => abilitiesOf(element, build, catalog, learned)), effects,
    // Also without any figure these are the rules with figures.
    ...(catalog.figures ? { figures: carried.slice(0, FIGURES_CARRIED) } : {}),
  };
}

/** What was chosen, filled up with what the player knows. */
function abilitiesOf(element: ElementId, build: FightBuild, catalog: FightCatalog, learned: ReadonlySet<AbilityId>): readonly [AbilityDef, AbilityDef] {
  const can = catalog.abilities.filter((one) => one.element === element && learned.has(one.id));
  const chosen = (build.abilities[element] ?? []).flatMap((id) => can.filter((one) => one.id === id));
  const [first, second] = [...new Set([...chosen, ...can])];
  if (!first || !second) throw new Error(`${element} needs two abilities that are known from the start`);
  return [first, second];
}

function itemEffects(id: ItemId, carrier: ElementId | SelfSlot, { items }: FightCatalog, owned: FightOwned): readonly Effect[] {
  const moment = owned.moments.find((one) => one.id === id);
  const own = owned.items.find((one) => one.item === id);
  if (!moment && !own) return [];
  const def = items.find((one) => one.id === (moment ? moment.effectOf : id));
  const self = (SELF_SLOTS as readonly string[]).includes(carrier);
  if (!def || (self ? def.slot !== carrier : def.slot !== 'element')) return [];
  if (def.onlyFor && def.onlyFor !== carrier) return [];
  const level = own?.level ?? 1;
  const effects: Effect[] = [...def.levels[level - 1]!];
  for (const at of [3, 5] as const) {
    const choice = own?.choices[at];
    if (level >= at && choice !== undefined) effects.push(...def.choices[at][choice]);
  }
  return self ? effects : effects.map((effect) => onCarrier(effect, carrier as ElementId));
}

function onCarrier(effect: Effect, element: ElementId): Effect {
  if (effect.kind === 'stat' && !effect.for && PER_ABILITY.has(effect.stat)) return { ...effect, for: { element } };
  if (effect.kind === 'ability' && !effect.for.element && !effect.for.ability) return { ...effect, for: { ...effect.for, element } };
  return effect;
}

/** Random builds for the second proof: stars along the paths of the sky, any row, abilities, figures and items. */
import type { AbilityId, ElementId, FigureId, FightLoadout } from '../../src/contracts/fight/index.ts';
import { SELF_SLOTS } from '../../src/contracts/fight/index.ts';
import type { ItemId, StarId } from '../../src/contracts/index.ts';
import { deepCatalog, fightEngine } from '../../src/fight/index.ts';
import { createGraph, trialSky } from '../../src/sky/map/index.ts';
import { mulberry } from '../fight-proof/players.ts';

const catalog = { ...deepCatalog, sky: trialSky(deepCatalog.stars) };
const graph = createGraph(catalog.sky);
const starAt = new Map(catalog.sky.stars.map(({ id, star }) => [id, star]));
const isBig = (id: StarId): boolean => catalog.stars.find((one) => one.id === starAt.get(id))!.kind === 'big';
const allBig = catalog.sky.stars.map(({ id }) => id).filter(isBig);
const allSmall = catalog.sky.stars.map(({ id }) => id).filter((id) => !isBig(id));
const owned = {
  items: catalog.items.map(({ id }) => ({ item: id, level: 1 as const, choices: {} })), moments: [], figures: catalog.figures!.map(({ id }) => id),
};

export interface DeepPlan {
  row: [ElementId, ElementId, ElementId, ElementId]; abilities: Partial<Record<ElementId, readonly [AbilityId, AbilityId]>>;
  figures: FigureId[]; items: ItemId[]; stars: StarId[];
}

/** The same number always gives the same build. */
export function deepPlan(index: number, points: number): DeepPlan {
  const rng = mulberry(index * 2654435761 + 29);
  const take = <T>(from: T[]): T => from.splice(Math.floor(rng() * from.length), 1)[0]!;
  const elements = catalog.elements.map(({ id }) => id);
  const row: DeepPlan['row'] = [take(elements), take(elements), take(elements), take(elements)];
  const abilities = Object.fromEntries(row.map((element) => {
    const own = catalog.abilities.filter((one) => one.element === element).map(({ id }) => id);
    return [element, [take(own), take(own)] as const];
  }));
  const figures = catalog.figures!.map(({ id }) => id);
  const picked = [take(figures), take(figures), take(figures)];
  const items = SELF_SLOTS.map((slot) => take(catalog.items.filter((one) => one.slot === slot).map(({ id }) => id)));
  const stars = new Set<StarId>();
  // Someone who picks stars goes for something: half of the time a big one, and takes what is on the way.
  for (let tries = 0; stars.size < points && tries < 200; tries++) {
    const from = rng() < 0.5 && tries < 20 ? allBig : allSmall;
    const route = graph.route(stars, from[Math.floor(rng() * from.length)]!);
    if (stars.size + route.length <= points) for (const id of route) stars.add(id);
  }
  return { row, abilities, figures: picked, items, stars: [...stars] };
}

export function deepLoadout(plan: DeepPlan): FightLoadout {
  return fightEngine.resolve({
    stars: Object.fromEntries(plan.stars.map((id) => [id, 'white'])), row: plan.row, abilities: plan.abilities, figures: plan.figures, elementItems: {},
    selfItems: Object.fromEntries(SELF_SLOTS.map((slot, i) => [slot, plan.items[i]])),
  }, catalog, owned);
}
export const starNames = (plan: DeepPlan): string[] => plan.stars.map((id) => starAt.get(id)!);

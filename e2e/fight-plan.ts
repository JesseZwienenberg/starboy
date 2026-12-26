import type { FightBossDef, FightBuild, FightResult, TimedCommand } from '../src/contracts/fight/index.ts';
import type { StarId } from '../src/contracts/index.ts';
import { deepBosses, deepCatalog, fightEngine, play } from '../src/fight/index.ts';
import { trialEarned, type TrialReached } from '../src/game/trial.ts';
import { createGraph } from '../src/sky/map/graph.ts';
import { trialSky } from '../src/sky/map/index.ts';

const catalog = { ...deepCatalog, sky: trialSky(deepCatalog.stars) };
const graph = createGraph(catalog.sky);
/** Whoever looks at this turn only: thinking ahead takes too long for thousands of tries. */
const STYLE = { answers: true, chains: true, ahead: false };
export const bossOf = (id: string): FightBossDef => deepBosses.find((one) => one.id === id)!;

export function loadoutOf(build: FightBuild, reached: TrialReached) {
  const { figures, items } = trialEarned(reached);
  return fightEngine.resolve(build, catalog, { figures, moments: [], items: items.map((item) => ({ item, level: 1, choices: {} })) });
}
export interface Attempt { result: FightResult; commands: readonly TimedCommand[] }
/** The same build and commands give the same fight in the browser, so its moves can be tapped there. */
export function attempt(build: FightBuild, reached: TrialReached, boss: FightBossDef): Attempt {
  const { fight, result } = play({ loadout: loadoutOf(build, reached), opponent: boss }, STYLE);
  return { result, commands: fight.commands };
}

/**
 * Changes one thing at a time until the player made of rules beats the boss, with only what was
 * earned. Found while the test runs, so other numbers do not break the story.
 */
export function planToWinFight(start: FightBuild, boss: FightBossDef, reached: TrialReached, tries = 3000): Attempt & { build: FightBuild } {
  let seed = 7;
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = <T>(from: readonly T[]): T => from[Math.floor(chance() * from.length)]!;
  const earned = trialEarned(reached);
  const figures = [...catalog.figures!.filter(({ known }) => known).map(({ id }) => id), ...earned.figures];

  const fill = (stars: readonly StarId[]) => {
    const lit = graph.connected(new Set(stars));
    while (lit.size < earned.points) {
      const next = [...graph.choosable(lit)];
      if (next.length === 0) break;
      lit.add(pick(next));
    }
    return Object.fromEntries([...lit].map((id) => [id, 'plain' as const]));
  };
  const change = (build: FightBuild): FightBuild => {
    const what = chance();
    if (what < 0.3) return { ...build, stars: fill(Object.keys(build.stars).filter(() => chance() > 0.25)) };
    if (what < 0.5) return { ...build, figures: [...figures].map((id) => [chance(), id] as const).sort(([a], [b]) => a - b).slice(0, 3).map(([, id]) => id) };
    if (what < 0.65) {
      const selfItems = { ...build.selfItems };
      const elementItems = { ...build.elementItems };
      const item = catalog.items.find(({ id }) => id === (earned.items.length > 0 ? pick(earned.items) : ''));
      if (!item) return build;
      if (item.slot === 'element') elementItems[pick(build.row)] = item.id;
      else selfItems[item.slot] = item.id;
      return { ...build, selfItems, elementItems };
    }
    if (what < 0.8) {
      const element = pick(build.row);
      const own = catalog.abilities.filter((one) => one.element === element).map(({ id }) => id);
      const first = pick(own);
      return { ...build, abilities: { ...build.abilities, [element]: [first, pick(own.filter((id) => id !== first))] } };
    }
    const row = [...build.row] as [FightBuild['row'][0], FightBuild['row'][0], FightBuild['row'][0], FightBuild['row'][0]];
    const at = Math.floor(chance() * 4);
    const other = pick(catalog.elements).id;
    const there = row.indexOf(other);
    if (there >= 0) row[there] = row[at]!;
    row[at] = other;
    return { ...build, row };
  };

  const first: FightBuild = { ...start, stars: fill(Object.keys(start.stars)) };
  let best = { build: first, ...attempt(first, reached, boss) };
  for (let tried = 1; ; tried += 1) {
    if (best.result.won) return best;
    if (tried > tries) throw new Error(`No winning build against ${boss.id} in ${tries} tries; the best came to ${best.result.reached}`);
    const build = change(best.build);
    const next = attempt(build, reached, boss);
    if (next.result.won || next.result.reached >= best.result.reached) best = { build, ...next };
  }
}

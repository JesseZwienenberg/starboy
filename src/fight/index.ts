/** The fight in which the player uses abilities. See docs/GEVECHT.md. */
import type { FightCatalog, FightEngine, FightInput, StatSheet } from '../contracts/fight/index.ts';
import { abilities } from './data/abilities.ts';
import { elements, links } from './data/elements.ts';
import { stats } from './data/stats.ts';
import { reactions, statuses } from './data/statuses.ts';
import { createFight } from './fight.ts';
import { withHardenings } from './hardenings.ts';
import { replay, report } from './report.ts';
import { resolve } from './resolve.ts';

/** Goes up when the same commands no longer give the same fight. */
export const FIGHT_RULES_VERSION = 1;

/** Nobody to fight: a sheet is about the player alone. */
const NOBODY: FightInput['opponent'] = {
  id: 'nobody', kind: 'ordinary', foes: [{ id: 'nobody', hp: 1, armor: 0, resist: {}, balance: 1, brokenFor: 1 }],
  attacks: [], phases: [{ from: 1, script: [], between: 1 }], rules: [], timeLimit: 1,
};
const sheet: FightEngine['sheet'] = (loadout) => {
  const { stat } = createFight({ loadout, opponent: NOBODY });
  return Object.fromEntries(stats.map(({ id }) => [id, stat(id)])) as StatSheet;
};

export const fightEngine: FightEngine = {
  rulesVersion: FIGHT_RULES_VERSION,
  start: (input) => createFight(input),
  replay, report, resolve, sheet, withHardenings,
  compare(before, after) {
    const [old, now] = [sheet(before), sheet(after)];
    return stats.flatMap(({ id }) => (old[id] === now[id] ? [] : [{ stat: id, before: old[id], after: now[id] }]));
  },
};

/** Without a sky and items yet: those belong to the next round. */
export const fightCatalog: FightCatalog = {
  stats, elements, abilities, links, statuses, reactions, sky: { stars: [], paths: [] }, stars: [], items: [],
};

export { bursts } from './data/abilities.ts';
export { bosses } from './data/bosses.ts';
export { trialBuilds } from './data/trial.ts';
export { createBot, play } from './bot.ts';

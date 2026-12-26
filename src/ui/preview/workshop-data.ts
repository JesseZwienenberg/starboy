/** The second proof as the workshop gets it, with stand-in builds to begin with. For its preview and its tests. */
import type { FightCatalog, FightStarter } from '../../contracts/fight/index.ts';
import { deepCatalog } from '../../fight/index.ts';
import { trialSky } from '../../sky/map/index.ts';

export const workshopCatalog: FightCatalog = { ...deepCatalog, sky: trialSky(deepCatalog.stars) };

const starter = (id: string, row: FightStarter['build']['row'], picks: FightStarter['build']['abilities'], chosen: readonly string[]): FightStarter =>
  ({ id, build: { stars: {}, row, abilities: picks, figures: chosen, elementItems: {}, selfItems: {} } });
export const workshopStarters: readonly FightStarter[] = [
  starter('starter-counter', ['smith', 'sleeper', 'vibora', 'cook'], { smith: ['hammer', 'anvil-guard'], sleeper: ['lullaby', 'nap'], vibora: ['sting', 'smash-return'], cook: ['pepper', 'broth'] }, ['counter', 'set-up', 'rested']),
  starter('starter-dance', ['vibora', 'swimmer', 'diesel', 'cook'], { vibora: ['sting', 'sidestep'], swimmer: ['wave', 'dive'], diesel: ['steady-burn', 'overtake'], cook: ['pepper', 'broth'] }, ['counter', 'set-up', 'savour']),
  starter('starter-dream', ['sleeper', 'swimmer', 'cook', 'diesel'], { sleeper: ['lullaby', 'dream-veil'], swimmer: ['wave', 'dive'], cook: ['pepper', 'clear-the-table'], diesel: ['steady-burn', 'overtake'] }, ['counter', 'rested', 'set-up']),
];

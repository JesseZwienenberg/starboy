/**
 * Three builds to begin the second proof with, for exactly the twelve points a player starts with, and with only
 * the figures everyone knows. Each defends in its own way. `fight-trial.test.ts` checks that they fit.
 */
import type { FightBuild, FightStarter } from '../contracts/fight/index.ts';
import type { RegionId } from '../contracts/index.ts';

/** Places of `trialSky`: `padel: 'abf+'` is three small stars and the big one within the figure. */
const places = (given: Partial<Record<RegionId, string>>): FightBuild['stars'] => Object.fromEntries(
  Object.entries(given).flatMap(([region, letters]) => [...letters].map((one) => [`trial.${region}.${one === '+' ? 'near' : one}`, 'plain' as const])),
);
const starter = (id: string, stars: Partial<Record<RegionId, string>>, build: Pick<FightBuild, 'row' | 'abilities' | 'figures'>): FightStarter =>
  ({ id, build: { ...build, stars: places(stars), elementItems: {}, selfItems: {} } });

export const trialStarters: readonly FightStarter[] = [
  starter('dancer', { padel: 'abcdef+', running: 'fae', food: 'fa' }, {
    row: ['vibora', 'swimmer', 'diesel', 'cook'], figures: ['counter', 'set-up', 'savour'],
    abilities: { vibora: ['sting', 'smash-return'], swimmer: ['wave', 'dive'], diesel: ['steady-burn', 'overtake'], cook: ['pepper', 'broth'] },
  }),
  starter('anvil', { crossfit: 'abcdef+', sleep: 'baf', food: 'fa' }, {
    row: ['smith', 'sleeper', 'vibora', 'cook'], figures: ['counter', 'set-up', 'rested'],
    abilities: { smith: ['hammer', 'anvil-guard'], sleeper: ['lullaby', 'nap'], vibora: ['sting', 'smash-return'], cook: ['pepper', 'broth'] },
  }),
  starter('dreamer', { swimming: 'abcdef+', sleep: 'baf', food: 'fa' }, {
    row: ['sleeper', 'swimmer', 'cook', 'diesel'], figures: ['counter', 'set-up', 'rested'],
    abilities: { sleeper: ['lullaby', 'dream-veil'], swimmer: ['wave', 'dive'], cook: ['pepper', 'broth'], diesel: ['steady-burn', 'long-run'] },
  }),
];

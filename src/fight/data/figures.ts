import type { AbilityEffect, FigureDef, Sign } from '../../contracts/fight/index.ts';
import { hit } from './steps.ts';

type Gives = Omit<AbilityEffect, 'kind' | 'for'>;
const figure = (id: string, recipe: readonly [Sign, Sign, ...Sign[]], gives: Gives, more: { known?: true } = {}): FigureDef =>
  ({ id, recipe, gives: { kind: 'ability', for: {}, ...gives }, ...more });
const known = { known: true } as const;

/** What the last move of the recipe gets. Strength is what comes on top: 0.6 is 60% more. */
export const figures: readonly FigureDef[] = [
  figure('counter', ['guard', 'strike'], { strength: 0.6 }, known),
  figure('set-up', ['craft', 'strike'], { strength: 0.5 }, known),
  figure('rested', ['breathe', 'strike'], { strength: 0.45, cost: -1 }, known),
  figure('savour', ['strike', 'breathe'], { also: [{ do: 'heal', amount: { base: 40, abilityPower: 0.4 } }] }, known),
  figure('feint', ['strike', 'craft'], { strength: 0.2, also: [{ do: 'weaken', share: 0.4 }] }),
  figure('triple', ['strike', 'strike', 'strike'], { strength: 1.4 }),
  figure('false-bottom', ['craft', 'craft', 'strike'], { strength: 1.7, also: [{ do: 'burstStatus', status: 'any', factor: 1 }] }),
  figure('trap', ['guard', 'craft', 'strike'], { strength: 1.8 }),
  figure('wave-break', ['strike', 'guard', 'strike'], { strength: 0.9, also: [hit('impact', 0.6, 0, { breaks: 12, builds: 0 })] }),
  figure('quiet-force', ['breathe', 'craft', 'strike'], { strength: 1.8, also: [{ do: 'rest', element: 'all', share: 0.3 }] }),
  figure('fortress', ['guard', 'breathe', 'guard'], { also: [{ do: 'shield', amount: { base: 100, abilityPower: 2 } }] }),
  figure('masterpiece', ['craft', 'guard', 'breathe', 'strike'], { strength: 3.2 }),
];

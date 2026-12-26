/** The eight items of the second proof. They have no levels yet, so every level does the same. */
import type { Effect, FightItemDef, SelfSlot } from '../../contracts/fight/index.ts';
import { turns } from './steps.ts';

const NOTHING = [[], []] as const;
const item = (id: string, slot: SelfSlot, ...effects: Effect[]): FightItemDef =>
  ({ id, slot, levels: [effects, effects, effects, effects, effects], choices: { 3: NOTHING, 5: NOTHING } });

export const items: readonly FightItemDef[] = [
  // After an evaded attack the next strike is free.
  item('loose-lace', 'pocket', {
    kind: 'trigger', moment: { on: 'evaded' }, wait: turns(1) / 2,
    steps: [{ do: 'buff', id: 'loose-lace', ticks: turns(5), uses: 1, effects: [{ kind: 'ability', for: { sign: 'strike' }, cost: -1 }] }],
  }),
  item('half-cup', 'pocket', { kind: 'ability', for: { sign: 'strike' }, strength: 0.5, when: { breathBelow: 0.3 } }),
  item('spare-key', 'pocket', { kind: 'rule', rule: 'lastStand', params: { ticks: turns(1) } }),
  item('kitchen-timer', 'wrist', { kind: 'ability', for: {}, cost: -0.5, when: { everyTurn: 4 } }),
  item('old-racket', 'wrist', { kind: 'rule', rule: 'countsAs', params: { moves: 'vibora', as: 'craft' } }),
  item('silent-whistle', 'wrist', { kind: 'trigger', moment: { on: 'foeBroken' }, steps: [{ do: 'relight' }] }),
  item('loose-brick', 'bag', { kind: 'trigger', moment: { on: 'guarded' }, wait: turns(1) / 2, steps: [{ do: 'shield', amount: { base: 160, ofArmor: 0.4 } }] }),
  item('cardboard-fan', 'bag', { kind: 'rule', rule: 'statusStacks', params: { status: 'burning', extra: 3 } }),
];

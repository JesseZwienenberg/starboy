/** Three fixed builds for the playable proof. Each defends in another way. */
import type { AbilityId, Effect, ElementId, FightSource, SourcedEffect, StatId, TrialBuild } from '../../contracts/fight/index.ts';
import { abilities } from './abilities.ts';

const get = (id: AbilityId) => abilities.find((one) => one.id === id)!;
/** Stats as if they came from points in the sky. */
const points = (given: Partial<Record<StatId, number>>): SourcedEffect[] => (Object.entries(given) as [StatId, number][]).map(([stat, value]) => ({
  source: { from: 'small', star: `trial-${stat}`, kind: `trial-${stat}` }, effect: { kind: 'stat', stat, op: 'add', value }, strength: 1,
}));
const star = (id: string, ...effects: Effect[]): SourcedEffect[] => {
  const source: FightSource = { from: 'big', id };
  return effects.map((effect) => ({ source, effect, strength: 1 }));
};
const build = (id: string, row: readonly [ElementId, AbilityId, AbilityId][], ...effects: SourcedEffect[][]): TrialBuild =>
  ({ id, loadout: { row: row.map(([element]) => element), abilities: row.map(([, upper, lower]) => [get(upper), get(lower)] as const), effects: effects.flat() } });

export const trialBuilds: readonly TrialBuild[] = [
  // Evading pays: what misses comes back in the next hit.
  build('trial-dodger', [['vibora', 'sting', 'smash-return'], ['swimmer', 'wave', 'dive'], ['diesel', 'steady-burn', 'overtake'], ['cook', 'pepper', 'broth']],
    points({ evasion: 0.36, power: 49, statusPower: 0.6, critChance: 0.1, critDamage: 0.1, focusGain: 0.16, dodgeRecharge: -2, maxHp: 130 }),
    star('trial-borrowed-force', { kind: 'rule', rule: 'borrowForce', params: { share: 0.8, max: 400 } })),
  // Stands still and hits back.
  build('trial-smith', [['smith', 'hammer', 'anvil-guard'], ['sleeper', 'lullaby', 'nap'], ['vibora', 'sting', 'smash-return'], ['cook', 'pepper', 'broth']],
    points({ armor: 224, power: 49, maxHp: 260, regen: 3, breathRegen: 1.2, armorPierce: 0.15 }),
    star('trial-body-as-anvil', { kind: 'convert', from: 'armor', to: 'power', share: 0.2, rate: 0.8 })),
  // Shield between the blows, and spells.
  build('trial-dreamer', [['sleeper', 'lullaby', 'dream-veil'], ['swimmer', 'wave', 'dive'], ['cook', 'pepper', 'clear-the-table'], ['diesel', 'steady-burn', 'overtake']],
    points({ maxShield: 420, shieldRecharge: 0.16, shieldWait: -1.5, abilityPower: 90, statusPower: 0.36, haste: 0.16, breathRegen: 1.6 }),
    star('trial-starlight', { kind: 'trigger', moment: { on: 'chainFull' }, steps: [{ do: 'shield', amount: { ofMaxShield: 0.25 } }] })),
];

/** The 48 stars of the second proof: per region one big star near, one far, and six small ones. */
import type { Effect, FightStarDef, Sign, StatId } from '../../contracts/fight/index.ts';
import type { RegionId } from '../../contracts/index.ts';

const small = (id: string, region: RegionId, ...effects: Effect[]): FightStarDef => ({ id, kind: 'small', regions: [region], effects });
const big = (id: string, region: RegionId, ...effects: Effect[]): FightStarDef => ({ id, kind: 'big', regions: [region], effects });
const add = (stat: StatId, value: number): Effect => ({ kind: 'stat', stat, op: 'add', value });
const more = (stat: StatId, value: number): Effect => ({ kind: 'stat', stat, op: 'increase', value });
const stronger = (sign: Sign, strength: number): Effect => ({ kind: 'ability', for: { sign }, strength });

export const stars: readonly FightStarDef[] = [
  // Padel: evading, crits, Focus.
  big('borrowed-force', 'padel', { kind: 'rule', rule: 'borrowForce', params: { share: 1, max: 700 } }, more('maxHp', -0.2)),
  big('poker-face', 'padel', { kind: 'rule', rule: 'pokerFace', params: {} }, add('startFocus', -100)),
  small('light-feet', 'padel', add('evasion', 0.12)),
  small('sharp-eye', 'padel', add('critChance', 0.12)),
  small('clean-hit', 'padel', add('critDamage', 0.3)),
  small('in-the-zone', 'padel', add('focusGain', 0.35)),
  small('split-step', 'padel', add('dodgeRecharge', -4)),
  small('venomous', 'padel', add('damage:venom', 0.2)),

  // Running: speed, fire, breath that comes back.
  big('fire-with-fire', 'running', { kind: 'rule', rule: 'statusStays', params: { status: 'burning', hurtsPlayer: 0.05 } }),
  big('one-breath', 'running', { kind: 'rule', rule: 'onePool', params: {} }, add('maxBreath', 50), {
    kind: 'trigger', moment: { on: 'hurt' }, wait: 20, steps: [{ do: 'gain', resource: 'breath', amount: -10 }],
  }),
  small('quick-feet', 'running', more('attackSpeed', 0.25)),
  small('steady-pace', 'running', add('breathRegen', 0.4)),
  small('second-wind', 'running', add('regen', 3)),
  small('tailwind', 'running', add('haste', 0.2)),
  small('fiery', 'running', add('damage:fire', 0.2)),
  small('heat-proof', 'running', add('resist:fire', 0.25)),

  // Swimming: the shield, spells, patience.
  big('only-stars', 'swimming', { kind: 'rule', rule: 'onlyShield', params: { share: 0.6 } }),
  big('later-is-later', 'swimming', add('delay', 0.4), more('maxShield', -0.5)),
  small('air-bubble', 'swimming', add('maxShield', 110)),
  small('back-to-the-surface', 'swimming', add('shieldWait', -3), add('shieldRecharge', 0.05)),
  small('deep-lungs', 'swimming', add('maxBreath', 30)),
  small('undercurrent', 'swimming', add('abilityPower', 16)),
  small('watery', 'swimming', add('damage:water', 0.2)),
  small('slow-stroke', 'swimming', stronger('breathe', 0.35)),

  // CrossFit: armor, power, his balance.
  big('body-as-anvil', 'crossfit', { kind: 'convert', from: 'armor', to: 'power', share: 0.3, rate: 1 }, more('evasion', -1)),
  big('long-arm', 'crossfit', { kind: 'rule', rule: 'linkReaches', params: { element: 'smith', share: 1 } }, {
    kind: 'stat', stat: 'fatigueGain', op: 'increase', value: 0.5, for: { element: 'smith' },
  }),
  small('raw-power', 'crossfit', add('power', 16)),
  small('thick-skin', 'crossfit', add('armor', 60)),
  small('wrecking-ball', 'crossfit', add('breakPower', 0.35)),
  small('hollow-point', 'crossfit', add('armorPierce', 0.25)),
  small('good-stance', 'crossfit', add('guardPower', 0.08), stronger('guard', 0.3)),
  small('heavy-hand', 'crossfit', add('damage:impact', 0.2)),

  // Food: life, statuses, reactions.
  big('free-hand', 'food', { kind: 'rule', rule: 'countsAs', params: { moves: 'rest', as: 'any' } }, { kind: 'rule', rule: 'restGives', params: { factor: 0.4 } }),
  big('afterglow', 'food', { kind: 'rule', rule: 'reactionKeeps', params: { share: 0.5 } }, add('statusPower', -0.25)),
  small('full-stomach', 'food', add('maxHp', 130)),
  small('home-made', 'food', add('healPower', 0.3)),
  small('strong-taste', 'food', add('statusPower', 0.25)),
  small('long-simmer', 'food', add('statusDuration', 0.35)),
  small('spicy', 'food', add('damage:spice', 0.2)),
  small('iron-gut', 'food', add('resist:venom', 0.25)),

  // Sleep: calm, passing on, tricks.
  big('back-and-forth', 'sleep', { kind: 'rule', rule: 'chainBackwards', params: {} }, more('linkPower', -0.3)),
  big('one-masterpiece', 'sleep', { kind: 'rule', rule: 'oneFigure', params: { stronger: 0.8 } }),
  small('well-rested', 'sleep', add('fatigueGain', -0.35)),
  small('helping-hand', 'sleep', add('linkPower', 0.5)),
  small('sleep-on-it', 'sleep', add('delay', 0.15)),
  small('dreamy', 'sleep', add('damage:dream', 0.25), add('statusPower', 0.1)),
  small('clear-head', 'sleep', add('startFocus', 35), add('haste', 0.12)),
  small('sly', 'sleep', stronger('craft', 0.8)),
];

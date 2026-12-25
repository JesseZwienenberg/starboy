import type { BigStarDef, Effect, PartId, RegionId } from '../../contracts/index.ts';
import { more, rule } from './build-helpers.ts';

const big = (region: RegionId, id: string, part: PartId | undefined, ...effects: Effect[]): BigStarDef =>
  ({ id, region, ...(part ? { part } : {}), effects });

/**
 * 36 big stars, six per region: each changes a rule, with an advantage and a price.
 * The sky places the first of a region nearest to the Heart, so what fits many
 * motors comes last: a star everyone passes on the way would end up in every build.
 */
export const bigStars: readonly BigStarDef[] = [
  big('padel', 'drop-shot', 'vibora',
    more('linkStrength', 1, { part: 'vibora' }), more('output', -0.22, { part: 'vibora' })),
  big('padel', 'short-rallies', 'vibora',
    more('output', 0.9, { part: 'vibora', when: { freshFor: 4 } }), more('output', -0.1, { part: 'vibora' }),
    more('recovery', 0.5, { part: 'vibora' })),
  big('padel', 'left-side', 'vibora',
    more('output', 0.5, { part: 'vibora', when: { position: 'first' } }), more('output', -0.1, { part: 'vibora' })),
  big('padel', 'off-the-glass', undefined, rule('rebound', { share: 0.45, as: 'tempo' }), more('stockCap', -0.15)),
  big('padel', 'off-the-fence', undefined, rule('offTheFence', { every: 3 }), more('reserveMax', -0.1)),
  big('padel', 'venom-tail', 'vibora', rule('venomTail', { every: 3, factor: 2.2, focusCost: 1.2 })),

  big('running', 'pacemaker', 'diesel',
    more('output', 0.35, { when: { after: 'diesel' } }), more('output', -0.15, { part: 'diesel' })),
  big('running', 'warm-up', undefined, more('demand', 0.3, { when: { phase: 'first' } }), more('fatigueGain', -0.2)),
  big('running', 'flywheel', 'diesel',
    more('output', 0.6, { part: 'diesel', when: { fatigueAbove: 0.4 } }), more('recovery', -0.3, { part: 'diesel' })),
  big('running', 'long-line', undefined,
    more('demand', -0.06, { when: { phase: 'long' } }), more('demand', 0.08, { when: { phase: 'short' } })),
  big('running', 'second-wind', undefined, rule('secondWind', { below: 0.25, breath: 20 })),
  big('running', 'diesel', 'diesel', rule('noRestStreak', { gainPerPhase: 0.1, maxPhases: 8 })),

  big('swimming', 'under-water', undefined, rule('underWater', { ticks: 3 }), more('reserveMax', -0.15)),
  big('swimming', 'relay', 'swimmer',
    rule('relay', { part: 'swimmer', share: 0.8 }), more('linkStrength', 0.5, { part: 'swimmer' }),
    more('output', -0.1, { part: 'swimmer' })),
  big('swimming', 'full-lungs', undefined,
    more('output', 0.13, { when: { stockAbove: { force: 'breath', share: 0.7 } } }), more('startStock', -0.3)),
  big('swimming', 'tide', 'swimmer', rule('tide', { part: 'swimmer', ticks: 4, high: 1.9, low: 0.5 })),
  big('swimming', 'streamline', undefined, rule('standIn', { short: 'tempo', from: 'breath' })),
  big('swimming', 'turning-point', undefined, rule('turningPoint', { factor: 2 }), more('recovery', -0.5)),

  big('crossfit', 'intervals', 'smith', rule('intervals', { part: 'smith', work: 2, rest: 2, gain: 1.3 })),
  big('crossfit', 'bellows', 'smith', rule('fuel', { part: 'smith', force: 'breath', cost: 1.5, gain: 0.4 })),
  big('crossfit', 'last-rep', undefined,
    more('output', 0.35, { when: { reserveBelow: 0.4 } }), more('reserveMax', -0.1)),
  big('crossfit', 'anvil', 'smith', rule('anvil', { part: 'smith', share: 0.6 })),
  big('crossfit', 'callus', undefined, rule('callus', { perPhase: 1 }), more('recovery', -0.1)),
  big('crossfit', 'glowing-iron', 'smith',
    rule('glowingIron', { part: 'smith', gainPerTick: 0.05, maxTicks: 14, drains: 'focus', drainPerTick: 0.6 })),

  big('food', 'big-breakfast', undefined, rule('bigBreakfast', { phases: 1 }), more('reserveMax', -0.28)),
  big('food', 'all-prepared', undefined, more('startStock', 1.5), more('stockCap', -0.1)),
  big('food', 'dessert', 'cook',
    more('output', 0.8, { part: 'cook', when: { position: 'last' } }), more('output', -0.1, { part: 'cook' })),
  big('food', 'broth', 'cook', rule('tradeRest', { share: 0.6 }), more('output', -0.1, { part: 'cook' })),
  big('food', 'pantry', undefined, rule('pantry', { share: 0.8 }), more('stockCap', -0.1)),
  big('food', 'leftovers', undefined, rule('leftovers', { loss: 0.68 }), more('reserveMax', -0.2)),

  big('sleep', 'dream-charge', 'sleeper', rule('dreamCharge', { part: 'sleeper', idleTurns: 3, rest: 9, burst: 3 })),
  big('sleep', 'night-shift', 'sleeper',
    more('output', 1.5, { part: 'sleeper', force: 'focus' }), more('restGain', -0.4)),
  big('sleep', 'sleeping-in', undefined, rule('longBreak', { recover: 0.8, stockKept: 0.3 })),
  big('sleep', 'power-nap', undefined, more('recovery', 0.8), more('fatigueGain', 0.1)),
  big('sleep', 'deep-night', undefined, more('reserveMax', 0.25), more('startStock', -0.5)),
  big('sleep', 'hibernation', undefined, rule('hibernation', { below: 0.25, reserveBack: 0.5 }), more('fatigueGain', -0.3)),
];

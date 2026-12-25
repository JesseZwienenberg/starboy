import type { Effect, RegionId, SmallStarKindDef } from '../../contracts/index.ts';
import { more, plus } from './build-helpers.ts';

const kind = (region: RegionId, id: string, ...effects: Effect[]): SmallStarKindDef => ({ id, region, effects });

/** Four kinds per region. Each is worth more in one motor than in another. */
export const smallKinds: readonly SmallStarKindDef[] = [
  kind('padel', 'front-runner', more('output', 0.104, { when: { position: 'first' } })),
  kind('padel', 'quick-feet', more('output', 0.104, { when: { freshFor: 4 } })),
  kind('padel', 'sharp-angles', more('output', 0.078, { part: 'vibora' })),
  kind('padel', 'clean-hands', more('shortageCost', -0.052)),

  kind('running', 'long-breath', more('fatigueGain', -0.078, { when: { phase: 'long' } })),
  kind('running', 'quick-start', more('output', 0.065, { when: { phase: 'short' } })),
  kind('running', 'steady-pace', more('output', 0.078, { part: 'diesel' })),
  kind('running', 'light-shoes', more('fatigueGain', -0.052)),

  kind('swimming', 'deep-water', more('output', 0.078, { part: 'swimmer' })),
  kind('swimming', 'smooth-handover', more('linkStrength', 0.078)),
  kind('swimming', 'even-stroke', more('output', 0.065, { when: { fatigueBelow: 0.4 } })),
  kind('swimming', 'full-lanes', more('stockCap', 0.13, { force: 'breath' }), more('output', 0.065, { force: 'breath' })),

  kind('crossfit', 'heavy-plates', more('output', 0.078, { part: 'smith' })),
  kind('crossfit', 'after-the-smith', more('output', 0.104, { when: { after: 'smith' } })),
  kind('crossfit', 'strong-finish', more('output', 0.156, { when: { phase: 'last' } })),
  kind('crossfit', 'grit', more('output', 0.078, { when: { fatigueAbove: 0.5 } })),

  kind('food', 'deep-pockets', more('stockCap', 0.065)),
  kind('food', 'packed-lunch', more('startStock', 0.156)),
  kind('food', 'good-seasoning', more('output', 0.078, { part: 'cook' })),
  kind('food', 'sweet-ending', more('output', 0.104, { when: { position: 'last' } })),

  kind('sleep', 'soft-pillow', more('recovery', 0.104)),
  kind('sleep', 'extra-hour', plus('restGain', 0.078)),
  kind('sleep', 'early-night', more('reserveMax', 0.039)),
  kind('sleep', 'clear-head', more('output', 0.078, { force: 'focus' })),
];

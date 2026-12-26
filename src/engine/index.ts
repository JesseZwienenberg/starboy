/** The motor: pure, synchronous, and the same on every device. */
import type { Engine } from '../contracts/index.ts';
import { explain } from './explain.ts';
import { withHardenings } from './hardenings.ts';
import { resolveBuild } from './resolve.ts';
import { simulate } from './simulate.ts';

/** Goes up whenever an outcome can change. `tests/engine/fixed-outcomes.json` guards it. */
export const RULES_VERSION = 1;

export const engine: Engine = {
  rulesVersion: RULES_VERSION,
  run: (input) => simulate(input),
  runWithLog: (input) => simulate(input, true),
  explain,
  resolveBuild,
  withHardenings,
};

export * from './data/index.ts';
export { TUNING } from './tuning.ts';
export { whyWorse } from './compare.ts';
export { canBeWon } from './search.ts';

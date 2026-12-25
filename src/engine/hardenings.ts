import type { BossDef, ChallengeDef, HardeningId } from '../contracts/index.ts';

/** The boss with these hardenings on. Their order never matters: they follow the order of the data. */
export function withHardenings(boss: BossDef, on: readonly HardeningId[]): ChallengeDef {
  const { id, kind, phases, scale, traits, partCount } = boss;
  return {
    id, kind, phases, scale,
    traits: [...traits, ...boss.hardenings.filter((hardening) => on.includes(hardening.id)).flatMap((hardening) => hardening.traits)],
    ...(partCount ? { partCount } : {}),
  };
}

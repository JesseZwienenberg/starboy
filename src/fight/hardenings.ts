import type { FightBossDef, OpponentDef } from '../contracts/fight/index.ts';
import type { HardeningId } from '../contracts/index.ts';

/** The boss with these hardenings on, in the order of the data. */
export function withHardenings(boss: FightBossDef, on: readonly HardeningId[]): OpponentDef {
  const chosen = boss.hardenings.filter((one) => on.includes(one.id));
  const extra = chosen.flatMap((one) => one.attacks ?? []);
  return {
    id: boss.id, kind: boss.kind, foes: boss.foes, timeLimit: boss.timeLimit,
    attacks: [...boss.attacks, ...extra],
    phases: extra.length === 0 ? boss.phases : boss.phases.map((phase) => ({ ...phase, script: [...phase.script, ...extra.map(({ id }) => id)] })),
    rules: [...boss.rules, ...chosen.flatMap((one) => one.rules)],
  };
}

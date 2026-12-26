/**
 * How far does a player of the first proof come by repeating six moves without looking?
 * Uses the real engine: `node tools/fight-depth/loops.ts`, about half a minute.
 */
import type { Command, FightLoadout, FightResult } from '../../src/contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { bosses, fightEngine, trialBuilds } from '../../src/fight/index.ts';
import { mulberry } from '../fight-proof/players.ts';

const SIZE = 6;
const moves: readonly Command[] = [
  ...([0, 1, 2, 3] as const).flatMap((place) => ([0, 1] as const).map((which): Command => ({ do: 'ability', slot: { place, which } }))),
  { do: 'dodge' }, { do: 'rest' },
];
/** The burst comes as soon as it is full; what cannot be done becomes a rest. */
function repeat(loadout: FightLoadout, loop: readonly number[]): FightResult {
  const fight = fightEngine.start({ loadout, opponent: bosses[0]! });
  for (let i = 0; ;) {
    const { tick, burst } = fight.state;
    fight.step([burst >= 1 ? { do: 'burst' } : moves[loop[i++ % SIZE]!]!]);
    if (fight.state.tick === tick) fight.step([{ do: 'rest' }]);
    for (let k = 1; k < TICKS_PER_TURN && !fight.state.result; k++) fight.step();
    if (fight.state.result) return fight.state.result;
  }
}
const worth = (result: FightResult): number => (result.won ? 2 + result.hpLeft : result.reached);

trialBuilds.forEach(({ id, loadout }, at) => {
  const rng = mulberry(at + 7);
  const pick = (): number => Math.floor(rng() * moves.length);
  let best: FightResult | undefined;
  for (let start = 0; start < 8; start++) {
    let loop = Array.from({ length: SIZE }, pick);
    let now = repeat(loadout, loop);
    for (let step = 0; step < 220; step++) {
      const other = [...loop];
      for (let k = rng() < 0.4 ? 2 : 1; k > 0; k--) other[Math.floor(rng() * SIZE)] = pick();
      const result = repeat(loadout, other);
      if (worth(result) >= worth(now)) { loop = other; now = result; }
    }
    if (!best || worth(now) > worth(best)) best = now;
  }
  console.log(`${id}: ${best!.won ? `wins with ${Math.round(best!.hpLeft * 100)}% life left` : `reaches ${Math.round(best!.reached * 100)}%`}`);
});

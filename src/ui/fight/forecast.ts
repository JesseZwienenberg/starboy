/** Plays one turn ahead in a copy of the fight. There is no chance in a fight, so what it says is what will happen. */
import type { Blow, Command, FightEngine, FightEvent, FightInput, FightState, FigureId, TimedCommand } from '../../contracts/fight/index.ts';
import { sumTurn } from './story.ts';

export interface Forecast { foe: number; you: number; healed: number; shield: number; after: FightState; /** Figures this turn makes. */ figures: readonly FigureId[]; /** What he shakes off of the move itself. */ absorbed: number; /** His attack of this turn, with what the move did to it. */ blow?: Blow; /** The player does not live through this turn. */ deadly: boolean }

export function forecast(engine: FightEngine, input: FightInput, commands: readonly TimedCommand[], now: number, command: Command): Forecast {
  const fight = engine.start(input);
  let next = 0;
  while (fight.state.tick < now && !fight.state.result) {
    const due: Command[] = [];
    while (next < commands.length && commands[next]!.tick <= fight.state.tick) due.push(commands[next++]!.command);
    fight.step(due);
  }
  const events: FightEvent[] = [...fight.step([command])];
  while (!fight.state.turn.choosing && !fight.state.result) events.push(...fight.step());
  const blow = events.find((event) => event.type === 'blow');
  return { ...sumTurn(events), ...(blow?.type === 'blow' ? { blow } : {}), after: fight.state, figures: events.flatMap((event) => (event.type === 'figure' ? [event.figure] : [])),
    absorbed: events.reduce((sum, event) => sum + (event.type === 'damage' && event.ability !== 'basic' ? event.absorbed ?? 0 : 0), 0), deadly: fight.state.result?.why === 'fell' };
}

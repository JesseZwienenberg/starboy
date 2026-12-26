import { describe, expect, it } from 'vitest';
import type { AttackDef, FightLoadout, OpponentDef } from '../../src/contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { createFight } from '../../src/fight/fight.ts';
import { deepBosses, deepCatalog, fightEngine, play, trialBuilds } from '../../src/fight/index.ts';
import { createThinker, movesOf, playTurn } from '../../src/fight/planner.ts';

const known = deepCatalog.figures!.filter((one) => one.known);
const loadout: FightLoadout = { ...trialBuilds[0]!.loadout, figures: known.slice(0, 3) };
const AHEAD = { answers: true, chains: true, ahead: true } as const;

describe('a fight with figures', () => {
  it('goes back to a turn it kept, as if nothing happened since', () => {
    for (const opponent of deepBosses) {
      const fight = createFight({ loadout, opponent });
      const thinker = createThinker({ loadout, opponent }, { ...AHEAD, ahead: false });
      for (let turn = 0; turn < 4 && !fight.state.result; turn++) playTurn(fight, thinker(fight));
      const back = fight.keep();
      const before = structuredClone(fight.state);
      const onward = () => movesOf(before).map((move) => { back(); return structuredClone(playTurn(fight, move)); });
      const first = onward();
      expect(onward()).toEqual(first);
      back();
      expect(fight.state).toEqual(before);
    }
  });

  it('hits harder every turn when the boss grows stronger', () => {
    const hit: AttackDef = { id: 'hit', weight: 'minor', hits: [{ at: 0, type: 'dream', damage: 20 }], answers: { evade: false, guard: false }, motion: 'swing' };
    const opponent: OpponentDef = {
      id: 'test', kind: 'ordinary', foes: [{ id: 'body', hp: 1e6, armor: 0, resist: {}, balance: 1e6, brokenFor: TICKS_PER_TURN }],
      attacks: [hit], phases: [{ from: 1, script: ['hit'] }], rules: [{ rule: 'growsStronger', params: { perTurn: 0.5 } }], timeLimit: TICKS_PER_TURN * 9,
    };
    const fight = createFight({ loadout: { ...loadout, effects: [] }, opponent });
    const hurt = [1, 2, 3].map(() => playTurn(fight, { do: 'rest' }).reduce((sum, event) => sum + (event.type === 'hurt' ? Object.values(event.stopped).reduce((all, one) => all + one, event.hp) : 0), 0));
    expect(hurt[1]! / hurt[0]!).toBeCloseTo(1.5, 6);
    expect(hurt[2]! / hurt[0]!).toBeCloseTo(2, 6);
  });
});

describe('the player made of rules', () => {
  it('leaves the fight it thinks about as it was', () => {
    const input = { loadout, opponent: deepBosses[0]! };
    const fight = createFight(input);
    const before = structuredClone(fight.state);
    createThinker(input, AHEAD)(fight);
    expect(fight.state).toEqual(before);
  });
  it('makes the same moves every time, and figures along the way', () => {
    const input = { loadout, opponent: deepBosses[0]! };
    const [one, two] = [play(input, AHEAD), play(input, AHEAD)];
    expect(one.fight.commands).toEqual(two.fight.commands);
    const again = fightEngine.start(input);
    let made = 0;
    for (const { command } of one.fight.commands) made += playTurn(again, command).filter(({ type }) => type === 'figure').length;
    expect(made).toBeGreaterThan(0);
  });
});

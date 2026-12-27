import { describe, expect, it } from 'vitest';
import type { AttackDef, FightLoadout, OpponentDef } from '../../src/contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { createFight } from '../../src/fight/fight.ts';
import { deepBosses, deepCatalog, fightEngine, play, trialBuilds } from '../../src/fight/index.ts';
import { createThinker, movesOf, playTurn } from '../../src/fight/planner.ts';
import { sumTurn } from '../../src/ui/fight/story.ts';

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

describe('a blow', () => {
  const body = { id: 'body', hp: 1e6, armor: 0, resist: {}, balance: 1e6, brokenFor: TICKS_PER_TURN };
  const attack = (id: string, damage: number, evade: boolean): AttackDef =>
    ({ id, weight: 'major', hits: [{ at: 0, type: 'dream', damage }, { at: 1, type: 'dream', damage }], answers: { evade, guard: false }, motion: 'swing' });
  const against = (script: readonly string[], rules: OpponentDef['rules'] = []): OpponentDef => ({
    id: 'test', kind: 'ordinary', foes: [body], attacks: [attack('fast', 300, false), attack('slow', 100, true)], phases: [{ from: 1, script }], rules, timeLimit: TICKS_PER_TURN * 9,
  });
  const plain: FightLoadout = { ...loadout, effects: [] };

  it('that nobody can step aside for takes a quarter of all life at most', () => {
    const fight = createFight({ loadout: plain, opponent: against(['fast'], [{ rule: 'growsStronger', params: { perTurn: 1 } }]) });
    const { blow } = fight.state.coming[0]!;
    expect(blow).toMatchObject({ usual: 600, total: 250, spared: 350 });
    playTurn(fight, { do: 'rest' });
    expect(fight.state.coming[0]!.blow).toMatchObject({ grown: 600, total: 250 });
  });
  it('gives back only when it can be dodged, says so beforehand, and a dodge empties it', () => {
    const rules: OpponentDef['rules'] = [{ rule: 'returnsBigHits', params: { above: 0, share: 1 } }];
    const start = () => createFight({ loadout: plain, opponent: against(['fast', 'slow'], rules) });
    const fight = start();
    const first = playTurn(fight, { do: 'rest' }).find((event) => event.type === 'blow');
    expect(first).toMatchObject({ attack: 'fast', stored: 0 });
    const saved = fight.state.foes[0]!.stored;
    expect(saved).toBeGreaterThan(0);
    expect(fight.state.coming[0]!.blow).toMatchObject({ attack: 'slow', usual: 200, stored: saved, total: 200 + saved });
    playTurn(fight, { do: 'dodge' });
    expect(fight.state.foes[0]!.stored).toBe(0);
  });
  it('that is put off seeps in later, and is told', () => {
    const later: FightLoadout = { ...plain, effects: [{ source: { from: 'big', id: 'test' }, strength: 1, effect: { kind: 'stat', stat: 'delay', op: 'add', value: 0.5 } }] };
    const fight = createFight({ loadout: later, opponent: against(['slow']) });
    const events = playTurn(fight, { do: 'rest' });
    const seeped = events.find((event) => event.type === 'seeped')!;
    expect(seeped).toMatchObject({ hp: 40, delayed: 40 });
    expect(sumTurn(events).you).toBeCloseTo(140, 6);
  });
  it('is healed less and less when the boss wears down', () => {
    const healed = (rules: OpponentDef['rules']) => {
      const input = { loadout: { ...plain }, opponent: against(['slow'], rules) };
      const fight = createFight(input);
      for (let turn = 0; turn < 3; turn++) playTurn(fight, { do: 'rest' });
      return fight.state.hp;
    };
    expect(healed([{ rule: 'wearsDown', params: { perTurn: 0.5 } }])).toBeLessThan(healed([]));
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

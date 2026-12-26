import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fightTexts } from '../../content/fight.ts';
import { fightUi } from '../../content/fight-ui.ts';
import { PLAIN_STATS, type AttackDef, type FightState } from '../../contracts/fight/index.ts';
import { abilities, BASE, bosses, bursts, links, reactions, statuses } from '../../../tools/fight-proof/data.ts';
import { answerOf, covered, dodgeAnswer, kindOf, timing, wantsAnswer, winding } from './answers.ts';
import { FightClock } from './clock.ts';
import { Describer, minutes, ticking } from './describe.ts';

const attacks = bosses.flatMap((boss) => boss.attacks);
const attack = (id: string): AttackDef => attacks.find((one) => one.id === id)!;
const ability = (id: string) => abilities.find((one) => one.id === id)!;

describe('texts of the fight', () => {
  const folder = new URL('.', import.meta.url);
  const code = readdirSync(folder).filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => readFileSync(new URL(file, folder), 'utf8')).join('\n');

  it('has every text that is asked for', () => {
    const wanted = [...code.matchAll(/'((?:choose|how|fight|sign|call|coach|lesson|basic|balance|guide|tip|pause|end|stats|step|which)\.[\w.]+)'/g)].map(([, key]) => key!);
    expect(wanted.length).toBeGreaterThan(80);
    expect(wanted.filter((key) => fightUi[key] === undefined)).toEqual([]);
  });

  it('has every text that is put together from an id', () => {
    const made = [
      ...links.flatMap(({ id }) => [`link.${id}`, `link.${id}.line`]),
      ...['trial-dodger', 'trial-smith', 'trial-dreamer'].flatMap((id) => [`build.${id}`, `build.${id}.line`]),
      ...Object.keys(PLAIN_STATS).map((group) => `group.${group}`),
      ...['cooldown', 'breath', 'focus', 'locked', 'out'].map((why) => `pause.not.${why}`),
      ...['evade', 'guard', 'interrupt'].map((kind) => `sign.${kind}`),
      ...['evaded', 'guarded', 'interrupted'].map((how) => `call.${how}`),
      ...['self', 'next', 'previous', 'mostTired', 'all'].map((which) => `which.${which}`),
      ...['chain', 'burst', 'breath'].flatMap((id) => [`tip.${id}`, `tip.${id}.line`]),
      ...['life', 'shield', 'breath', 'focus', 'basic', 'crit', 'critReady', 'evasionReady'].map((id) => `fight.${id}`),
      ...links.map(({ id }) => `lit.${id}`), ...[1, 2, 3, 4].map((n) => `lesson.end.${n}`), ...['basic', 'status', 'reaction'].map((id) => `end.damage.${id}`), 'step.gain.breath', 'step.gain.focus',
    ];
    expect(made.filter((key) => fightUi[key] === undefined)).toEqual([]);
  });

  it('names everything in the data', () => {
    expect([...abilities, ...bursts].filter(({ id }) => !fightTexts.abilities[id])).toEqual([]);
    expect(attacks.filter(({ id }) => !fightTexts.attacks[id])).toEqual([]);
    expect(reactions.filter(({ id }) => !fightTexts.reactions[id])).toEqual([]);
    expect(statuses.filter(({ id }) => !fightTexts.statuses[id])).toEqual([]);
    expect(Object.keys(BASE).filter((id) => !fightTexts.stats[id as keyof typeof BASE])).toEqual([]);
  });

  it('writes an attack naturally inside a sentence', () => {
    expect(fightTexts.cause({ cause: 'openingMissed', attack: 'ace', times: 1 })).toBe('Na de Ace stond hij één keer open zonder dat je toesloeg.');
    expect(fightTexts.cause({ cause: 'attack', attack: 'road-ends', answer: 'none' })).toMatch(/^De Weg Houdt Op deed/);
  });
});

describe('answers', () => {
  it('knows what works against what', () => {
    expect(answerOf(ability('anvil-guard'), attack('ace'))).toBeUndefined();
    expect(answerOf(ability('dive'), attack('ace'))?.kind).toBe('evade');
    expect(answerOf(ability('anvil-guard'), attack('stone-fist'))?.kind).toBe('guard');
    expect(answerOf(ability('lullaby'), attack('stack-up'))?.kind).toBe('interrupt');
    expect(dodgeAnswer(attack('stone-fist'), 20)).toBeUndefined();
    expect(wantsAnswer(attack('rally'))).toBe(false);
    expect(wantsAnswer(attack('ready-stance'))).toBe(false);
  });

  it('calls a dodge early until it lasts long enough', () => {
    const dodge = dodgeAnswer(attack('ace'), 20)!;
    expect([26, 20, 19, 1, 0].map((lands) => timing(dodge, attack('ace'), lands))).toEqual(['early', 'early', 'now', 'now', 'late']);
  });

  it('waits until a guard covers the whole volley', () => {
    const guard = answerOf(ability('anvil-guard'), attack('eight-at-once'))!;
    const last = attack('eight-at-once').hits.at(-1)!.at;
    const first = Array.from({ length: 45 }, (_, i) => 45 - i).find((lands) => timing(guard, attack('eight-at-once'), lands) === 'now')!;
    expect(first + last).toBeLessThan(28);
  });

  it('counts the time an ability needs before it works', () => {
    const slow = { kind: 'interrupt', after: 10, lasts: 0 } as const;
    expect([11, 10].map((lands) => timing(slow, attack('strike-out'), lands))).toEqual(['now', 'late']);
  });

  it('sees that an answer was already given', () => {
    const state = { evadeFor: 12, guardFor: 0, coming: [{ attack: 'ace', foe: 'body', lands: 12, planned: false }] } as unknown as FightState;
    expect(covered(state, attack('ace'), 12)).toBe('evade');
    expect(covered(state, attack('ace'), 13)).toBeUndefined();
    expect(covered(state, attack('stone-fist'), 5)).toBeUndefined();
    expect(winding(state)?.attack).toBe('ace');
    expect(winding({ ...state, coming: [{ ...state.coming[0]!, planned: true }] })).toBeUndefined();
  });

  it('gives an ability the sign of its main use', () => {
    expect(['sting', 'smash-return', 'dive', 'anvil-guard', 'lullaby', 'nap', 'dream-veil', 'deep-breath', 'overtake'].map((id) => kindOf(ability(id))))
      .toEqual(['strike', 'heavy', 'evade', 'guard', 'interrupt', 'heal', 'shield', 'breath', 'speed']);
  });
});

describe('the clock', () => {
  const run = (frames: readonly number[], onStep: (clock: FightClock) => void = () => {}) => {
    let steps = 0;
    const clock: FightClock = new FightClock(() => { steps++; onStep(clock); });
    clock.running = true;
    for (const at of frames) clock.frame(at);
    return { steps, clock };
  };

  it('takes ten steps a second at any frame rate', () => {
    expect(run(Array.from({ length: 61 }, (_, i) => (i * 1000) / 60 + i * 1e-6)).steps).toBe(10);
    expect(run(Array.from({ length: 13 }, (_, i) => i * 84)).steps).toBe(10);
  });
  it('does not catch up after a hitch', () => expect(run([0, 5000]).steps).toBe(2));
  it('stops in the middle of a frame', () => expect(run([0, 200], (clock) => { clock.running = false; }).steps).toBe(1));
  it('does not count the time it stood still', () => {
    const { clock } = run([0, 50]);
    clock.running = false;
    clock.running = true;
    let steps = 0;
    const other = new FightClock(() => { steps++; });
    other.running = true;
    other.frame(0);
    other.running = false;
    other.running = true;
    other.frame(9000);
    expect(steps).toBe(0);
    expect(clock.running).toBe(true);
  });
});

describe('numbers in words', () => {
  it('reads like a clock', () => {
    expect(minutes(1610)).toBe('2:41');
    expect(ticking(24)).toBe('2,4');
  });
  it('describes every ability in the data without a gap', () => {
    const say = (key: string, values: Readonly<Record<string, string | number>> = {}) => {
      expect(fightUi[key], key).toBeDefined();
      return fightUi[key]!.replace(/\{(\w+)\}/g, (_, name: string) => { expect(values[name], `${key} ${name}`).toBeDefined(); return String(values[name]); });
    };
    const describer = new Describer(say, fightTexts, [], (id) => id);
    for (const one of [...abilities, ...bursts]) expect(describer.ability(one, BASE as never).length, one.id).toBeGreaterThan(0);
    expect(describer.ability(ability('sting'), BASE as never)[0]).toBe('2 keer 90 Gifschade');
  });
});

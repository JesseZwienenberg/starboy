import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fightTexts } from '../../content/fight.ts';
import { fightUi } from '../../content/fight-ui.ts';
import { PLAIN_STATS, type AttackDef, type FightEvent } from '../../contracts/fight/index.ts';
import { abilities, BASE, bosses, bursts, links, reactions, statuses } from '../../../tools/fight-proof/data.ts';
import { answersAttack, kindOf, wantsAnswer } from './answers.ts';
import { FightClock } from './clock.ts';
import { shorten, sumTurn, tellTurn } from './story.ts';
import { CHAPTERS, KINDS } from './guide.ts';
import { Describer, statValue, turns } from './describe.ts';

const attacks = bosses.flatMap((boss) => boss.attacks);
const attack = (id: string): AttackDef => attacks.find((one) => one.id === id)!;
const ability = (id: string) => abilities.find((one) => one.id === id)!;

describe('texts of the fight', () => {
  const folder = new URL('.', import.meta.url);
  const code = readdirSync(folder).filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => readFileSync(new URL(file, folder), 'utf8')).join('\n');

  it('has every text that is asked for', () => {
    const wanted = [...code.matchAll(/'((?:choose|how|fight|sign|call|threat|strip|move|ahead|story|basic|guide|turns|level|end|stats|step|which)\.[\w.]+)'/g)].map(([, key]) => key!);
    expect(wanted.length).toBeGreaterThan(80);
    expect(wanted.filter((key) => fightUi[key] === undefined)).toEqual([]);
  });

  it('has every text that is put together from an id', () => {
    const made = [
      ...links.flatMap(({ id }) => [`link.${id}.line`]),
      ...['trial-dodger', 'trial-smith', 'trial-dreamer'].flatMap((id) => [`build.${id}`, `build.${id}.line`]),
      ...Object.keys(PLAIN_STATS).map((group) => `group.${group}`),
      ...['cooldown', 'breath', 'focus', 'locked', 'out'].map((why) => `pause.not.${why}`),
      ...['evade', 'guard', 'interrupt'].map((kind) => `sign.${kind}`),
      ...['self', 'next', 'previous', 'mostTired', 'all'].map((which) => `which.${which}`),
      ...CHAPTERS.flatMap((id) => [`guide.${id}`, `guide.${id}.line`]), ...KINDS.flatMap((id) => [`word.${id}`, `kind.${id}`]),
      ...['life', 'shield', 'breath', 'focus'].map((id) => `fight.${id}`),
      ...links.map(({ id }) => `lit.${id}`), ...['basic', 'status', 'reaction'].map((id) => `end.damage.${id}`), 'step.gain.breath', 'step.gain.focus',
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
    expect(answersAttack(ability('anvil-guard'), attack('ace'))).toBe(false);
    expect(answersAttack(ability('dive'), attack('ace'))).toBe(true);
    expect(answersAttack(ability('anvil-guard'), attack('stone-fist'))).toBe(true);
    expect(answersAttack(ability('lullaby'), attack('stack-up'))).toBe(true);
    expect(answersAttack(ability('hammer'), attack('top-spin'))).toBe(false);
    expect(wantsAnswer(attack('rally'))).toBe(false);
    expect(wantsAnswer(attack('ready-stance'))).toBe(false);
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

const say = (key: string, values: Readonly<Record<string, string | number>> = {}) => {
  expect(fightUi[key], key).toBeDefined();
  return fightUi[key]!.replace(/\{(\w+)\}/g, (_, name: string) => { expect(values[name], `${key} ${name}`).toBeDefined(); return String(values[name]); });
};

describe('numbers in words', () => {
  it('counts in turns', () => {
    expect([1, 40, 41, 120].map((ticks) => turns(say, ticks))).toEqual(['1 beurt', '1 beurt', '2 beurten', '3 beurten']);
    expect(statValue({ show: 'perSecond' }, 6, say)).toBe('24 per beurt');
  });
  it('describes every ability in the data without a gap', () => {
    const describer = new Describer(say, fightTexts, [], (id) => id);
    for (const one of [...abilities, ...bursts]) expect(describer.ability(one, BASE as never).length, one.id).toBeGreaterThan(0);
    expect(describer.ability(ability('sting'), BASE as never)[0]).toBe('2 keer 90 Gifschade');
  });
});

describe('the story of a turn', () => {
  const teller = { t: say, texts: fightTexts, abilityName: (id: string) => fightTexts.abilities[id]!.name, attackName: (id: string) => fightTexts.attacks[id]!.name };
  const hit = (ability: string, amount: number): FightEvent => ({ type: 'damage', to: 'body', amount, damage: 'impact', crit: false, ability, resisted: 'normal' });
  const hurt = (hp: number): FightEvent => ({ type: 'hurt', attack: 'rally', damage: 'impact', hp, stopped: {} });
  const used: FightEvent = { type: 'used', ability: 'hammer', slot: { place: 0, which: 0 }, linked: false };

  it('says what each side did, with all hits of one blow together', () => {
    const lines = tellTurn([used, hit('hammer', 1000), hit('basic', 60), hurt(10), hurt(12)], teller);
    expect(lines.map(({ text }) => text)).toEqual(['Hamerslag: 1.000 schade', 'Rally raakt je: 22 leven kwijt', 'Vanzelf: gewone aanval 60']);
  });
  it('gives the damage of a guard that hits back to the move', () => {
    const lines = tellTurn([{ ...used, ability: 'anvil-guard' } as FightEvent, { type: 'answered', attack: 'top-spin', how: 'guarded' }, hit('anvil-guard', 300)], teller);
    expect(lines.map(({ text }) => text)).toEqual(['Aambeeld: 300 schade', 'Topspin: helemaal opgevangen']);
  });
  it('keeps both sides when there is no room for everything', () => {
    const events: FightEvent[] = [used, hit('hammer', 1000), { type: 'reaction', reaction: 'forge', foe: 'body' }, hit('reaction', 200), { type: 'chainFull' }, hurt(50), { type: 'opening', foe: 'body', ticks: 40 }, hit('basic', 60)];
    const lines = shorten(tellTurn(events, teller), 3);
    expect(lines).toHaveLength(3);
    expect(lines.filter(({ main }) => main).map(({ mood }) => mood)).toEqual(['you', 'bad']);
    expect(sumTurn(events)).toEqual({ foe: 1260, you: 50, healed: 0, shield: 0 });
  });
});

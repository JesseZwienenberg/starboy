/** The rules of the second proof: signs, figures, forks, gathering, and what the stars and items do to them. */
import { describe, expect, it } from 'vitest';
import type {
  AttackDef, Command, Effect, FightBuild, FightEvent, FightLoadout, FightPhase, FightRule, FoeDef, OpponentDef, Sign,
} from '../../src/contracts/fight/index.ts';
import { FIGURE_DARK, TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { bosses, deepBosses, deepCatalog, fightCatalog, fightEngine, play, trialBuilds } from '../../src/fight/index.ts';

const turns = (count: number): number => count * TICKS_PER_TURN;
const ability = (id: string) => deepCatalog.abilities.find((one) => one.id === id)!;
const figure = (id: string) => deepCatalog.figures!.find((one) => one.id === id)!;
const slot = (place: 0 | 1 | 2 | 3, which: 0 | 1 = 0): Command => ({ do: 'ability', slot: { place, which } });
const [HAMMER, ANVIL, PEPPER, BROTH, LULLABY, STING] = [slot(0), slot(0, 1), slot(1), slot(1, 1), slot(2), slot(3)];
const DODGE: Command = { do: 'dodge' };
const REST: Command = { do: 'rest' };

const loadout = (figures: readonly string[], effects: readonly Effect[] = []): FightLoadout => ({
  row: ['smith', 'cook', 'sleeper', 'vibora'],
  abilities: [[ability('hammer'), ability('anvil-guard')], [ability('pepper'), ability('broth')], [ability('lullaby'), ability('nap')], [ability('sting'), ability('smash-return')]],
  effects: effects.map((effect, i) => ({ source: { from: 'big', id: `test-${i}` }, effect, strength: 1 })),
  figures: figures.map(figure),
});
const ofStar = (id: string): readonly Effect[] => deepCatalog.stars.find((one) => one.id === id)!.effects;
const ofItem = (id: string): readonly Effect[] => deepCatalog.items.find((one) => one.id === id)!.levels[0];

const foe: FoeDef = { id: 'body', hp: 1e6, armor: 0, resist: {}, balance: 1e6, brokenFor: turns(1) };
const attack = (id: string, more: Partial<AttackDef> = {}): AttackDef =>
  ({ id, weight: 'major', hits: [{ at: 0, type: 'dream', damage: 50 }], answers: { evade: true, guard: true }, motion: 'swing', ...more });
const quiet: Partial<AttackDef> = { hits: [], answers: { evade: false, guard: false } };
function opponent(phase: Partial<FightPhase> = {}, attacks: readonly AttackDef[] = [], rules: readonly FightRule[] = [], body = foe): OpponentDef {
  return { id: 'test', kind: 'ordinary', foes: [body], attacks: [attack('quiet', quiet), ...attacks], phases: [{ from: 1, script: ['quiet'], ...phase }], rules, timeLimit: turns(75) };
}
function run(own: FightLoadout, against: OpponentDef, moves: readonly Command[]) {
  const fight = fightEngine.start({ loadout: own, opponent: against });
  const perTurn = moves.map((move) => {
    expect(fight.state.turn.choosing).toBe(true);
    const events: FightEvent[] = [...fight.step([move])];
    while (!fight.state.turn.choosing && !fight.state.result) events.push(...fight.step());
    return events;
  });
  const made = perTurn.map((events) => events.flatMap((event) => (event.type === 'figure' ? [event.figure] : [])));
  const dealt = (turn: number, id: string): number => perTurn[turn - 1]!.reduce((sum, event) => sum + (event.type === 'damage' && event.ability === id ? event.amount : 0), 0);
  return { fight, state: fight.state, perTurn, made, dealt };
}

describe('the first proof', () => {
  it('still gives the very same fights', () => {
    const played = trialBuilds.flatMap(({ loadout: own }) => [true, false].map((ahead) => {
      const { result, fight } = play({ loadout: own, opponent: bosses[0]! }, { answers: true, chains: ahead, ahead });
      return [result.won, result.ticks, result.won ? result.hpLeft : result.reached, fight.commands.map(({ command }) => (command.do === 'ability' ? command.slot.place * 2 + command.slot.which : command.do[0])).join('')];
    }));
    expect(played).toMatchSnapshot();
  });
  it('knows no signs', () => {
    const { state } = fightEngine.start({ loadout: trialBuilds[0]!.loadout, opponent: bosses[0]! });
    for (const key of ['signs', 'figures', 'shapes']) expect(state).not.toHaveProperty(key);
    expect(state.elements[0]!.slots[0]).not.toHaveProperty('shape');
  });
});

describe('a figure', () => {
  it('is made by its last sign, and makes that move stronger', () => {
    const plain = run(loadout([]), opponent(), [PEPPER, HAMMER]);
    const { made, dealt } = run(loadout(['set-up']), opponent(), [PEPPER, HAMMER]);
    expect(made).toEqual([[], ['set-up']]);
    expect(dealt(2, 'hammer') / plain.dealt(2, 'hammer')).toBeCloseTo(1.5);
  });
  it('shows what is still missing, and which moves would finish it', () => {
    const { state } = run(loadout(['trap', 'counter']), opponent(), [DODGE]);
    expect(state.signs).toEqual([['guard']]);
    expect(state.figures).toEqual([{ figure: 'trap', missing: ['craft', 'strike'], dark: 0 }, { figure: 'counter', missing: ['strike'], dark: 0 }]);
    expect(state.elements[0]!.slots[0].shape).toEqual({ signs: ['strike'], finishes: ['counter'] });
    expect(state.shapes!.rest).toEqual({ signs: ['breathe'], finishes: [] });
    expect(state.shapes!.burst.finishes).toEqual(['counter']);
  });
  it('may begin with the end of another one', () => {
    expect(run(loadout(['set-up', 'savour', 'rested']), opponent(), [PEPPER, HAMMER, REST, STING]).made).toEqual([[], ['set-up'], ['savour'], ['rested']]);
  });
  it('goes dark until another one is made, or five turns have passed', () => {
    const { made, state } = run(loadout(['rested']), opponent(), [REST, HAMMER, REST, STING]);
    expect(made[3]).toEqual([]);
    expect(state.figures![0]!.dark).toBe(FIGURE_DARK - 2);
    expect(run(loadout(['rested']), opponent(), [REST, HAMMER, REST, REST, REST, REST, REST, STING]).made[7]).toEqual(['rested']);
    expect(run(loadout(['rested', 'savour']), opponent(), [REST, HAMMER, REST, STING]).made[3]).toEqual(['rested']);
  });
  it('charges the burst and gives Focus, longer ones more', () => {
    const short = run(loadout(['set-up']), opponent(), [PEPPER, HAMMER]).state;
    const long = run(loadout(['trap']), opponent(), [DODGE, PEPPER, HAMMER]).state;
    expect(short.burst).toBeCloseTo(2 / 12);
    expect(long.burst).toBeCloseTo(3 / 12);
  });
  it('can make a move free', () => {
    const own = loadout(['rested']);
    const { fight } = run(own, opponent(), [REST]);
    expect(fight.state.elements[0]!.slots[0].cost.breath).toBe(0);
    expect(run(loadout([]), opponent(), [REST]).state.elements[0]!.slots[0].cost.breath).toBeGreaterThan(0);
  });
  it('works for a move that is not an ability too', () => {
    const { made, state } = run(loadout(['fortress']), opponent(), [DODGE, REST, DODGE]);
    expect(made[2]).toEqual(['fortress']);
    expect(state.shield).toBeGreaterThan(200);
  });
  it('weakens his next blow with Schijnbeweging, and only that one', () => {
    const against = opponent({ script: ['hit'] }, [attack('hit')]);
    const { perTurn } = run(loadout(['feint']), against, [HAMMER, PEPPER, REST]);
    const lost = perTurn.map((events) => events.reduce((sum, event) => sum + (event.type === 'hurt' ? event.hp : 0), 0));
    expect(lost[1]! / lost[2]!).toBeCloseTo(0.6);
    expect(lost[0]).toBeCloseTo(lost[2]!);
  });
  it('replaces the growing bonus of the chain, while elements still pass things on', () => {
    const { perTurn, state } = run(loadout([]), opponent(), [HAMMER, PEPPER, LULLABY]);
    expect(perTurn.flat().some(({ type }) => type === 'chain' || type === 'chainFull')).toBe(false);
    expect(perTurn[2]).toContainEqual(expect.objectContaining({ type: 'used', ability: 'lullaby', linked: true }));
    expect(state.chain).toMatchObject({ steps: 0, next: 3, ticks: turns(2) });
  });
});

describe('a boss who looks at you', () => {
  const fork = (sign: Sign) => ({ script: ['quiet', 'hit'], forks: [{ at: 1, when: { sees: 'sign' as const, sign }, instead: 'other' }] });
  const attacks = [attack('hit'), attack('other')];
  it('shows the fork before it is settled, and follows your last move', () => {
    const { fight, state } = run(loadout([]), opponent(fork('strike'), attacks), []);
    expect(state.coming[1]).toMatchObject({ attack: 'hit', planned: true, fork: { instead: 'other', otherwise: 'hit', when: { sees: 'sign', sign: 'strike' } } });
    fight.step([HAMMER]);
    expect(fight.state.coming[1]!.attack).toBe('other');
    expect(run(loadout([]), opponent(fork('strike'), attacks), [HAMMER]).state.coming[0]).toMatchObject({ attack: 'other', planned: false });
    expect(run(loadout([]), opponent(fork('strike'), attacks), [REST]).state.coming[0]).toMatchObject({ attack: 'hit', planned: false });
  });
  it('can look at Focus, Breath, life, a shield, a figure and a status', () => {
    const after = (when: NonNullable<FightPhase['forks']>[number]['when'], own: FightLoadout, moves: readonly Command[]) =>
      run(own, opponent({ script: [...moves.map(() => 'quiet'), 'hit'], forks: [{ at: moves.length, when, instead: 'other' }] }, attacks), moves).state.coming[0]!.attack;
    const stat = (id: 'startFocus' | 'maxShield', value: number): Effect => ({ kind: 'stat', stat: id, op: 'add', value });
    expect(after({ sees: 'focusAbove', amount: 40 }, loadout([], [stat('startFocus', 60)]), [REST])).toBe('other');
    expect(after({ sees: 'focusAbove', amount: 40 }, loadout([]), [REST])).toBe('hit');
    expect(after({ sees: 'breathBelow', amount: 90 }, loadout([]), [HAMMER])).toBe('other');
    expect(after({ sees: 'breathBelow', amount: 90 }, loadout([]), [REST])).toBe('hit');
    expect(after({ sees: 'hpBelow', share: 0.5 }, loadout([]), [REST])).toBe('hit');
    expect(after({ sees: 'shield' }, loadout([], [stat('maxShield', 100)]), [REST])).toBe('other');
    expect(after({ sees: 'figure' }, loadout(['set-up']), [PEPPER, HAMMER])).toBe('other');
    expect(after({ sees: 'figure' }, loadout(['set-up']), [PEPPER, HAMMER, REST])).toBe('hit');
    const strong: Effect = { kind: 'stat', stat: 'statusPower', op: 'add', value: 9 };
    expect(after({ sees: 'status', status: 'seasoned' }, loadout([], [strong]), [PEPPER])).toBe('other');
  });
  it('gathers in full view, and loses the attack when he falls out of balance', () => {
    const big = attack('big', { gathers: 2, hits: [{ at: 0, type: 'impact', damage: 100 }] });
    const against = opponent({ script: ['big', 'quiet'] }, [big]);
    const seen = [[], [REST], [REST, REST]].map((moves) => run(loadout([]), against, moves).state.coming[0]);
    expect(seen.map((one) => [one!.attack, one!.lands])).toEqual([['big', 100], ['big', 60], ['big', 20]]);
    const { perTurn } = run(loadout([]), against, [REST, REST, REST, REST]);
    expect(perTurn.map((events) => events.filter(({ type }) => type === 'hurt').length)).toEqual([0, 0, 1, 0]);
    expect(perTurn.map((events) => events.filter((event) => event.type === 'windup' && event.attack === 'big').length)).toEqual([0, 0, 1, 0]);
    const shaky = { ...against, foes: [{ ...foe, balance: 5 }] };
    expect(run(loadout([]), shaky, [HAMMER, REST, REST]).perTurn.flat().some(({ type }) => type === 'hurt')).toBe(false);
  });
  it('sees a repeat coming', () => {
    const rules: FightRule[] = [{ rule: 'readsRepeats', params: { turns: 3, weaker: 0.5, share: 0.2 } }];
    const again = run(loadout([]), opponent({}, [], rules), [PEPPER, REST, PEPPER]);
    const plain = run(loadout([]), opponent(), [PEPPER, REST, PEPPER]);
    expect(again.dealt(1, 'pepper')).toBeCloseTo(plain.dealt(1, 'pepper'));
    expect(again.dealt(3, 'pepper') / plain.dealt(3, 'pepper')).toBeCloseTo(0.5);
    expect(again.state.foes[0]!.stored).toBeCloseTo(again.dealt(3, 'pepper') * 0.2);
    const waits = [1, 2, 3, 4].map((after) => run(loadout([]), opponent({}, [], rules), [PEPPER, ...Array(after - 1).fill(REST)]).state.elements[1]!.slots[0].read);
    expect(waits).toEqual([3, 2, 1, undefined]);
  });
  it('lets a fixed part of every move bounce off, less when cracked and nothing out of balance', () => {
    const rules: FightRule[] = [{ rule: 'absorbsEachMove', params: { amount: 100 } }];
    const plain = run(loadout([]), opponent(), [STING]);
    const { dealt, perTurn } = run(loadout([]), opponent({}, [], rules), [STING]);
    // Two hits, but one move.
    expect(plain.dealt(1, 'sting') - dealt(1, 'sting')).toBeCloseTo(100);
    expect(dealt(1, 'basic')).toBeCloseTo(plain.dealt(1, 'basic'));
    expect(perTurn[0]!.reduce((sum, event) => sum + (event.type === 'damage' ? event.absorbed ?? 0 : 0), 0)).toBeCloseTo(100);
    const crack: Effect = { kind: 'stat', stat: 'statusPower', op: 'add', value: 9 };
    const cracked = run(loadout([], [crack]), opponent({}, [], rules), [HAMMER, STING]).perTurn[1]!;
    expect(cracked.reduce((sum, event) => sum + (event.type === 'damage' ? event.absorbed ?? 0 : 0), 0)).toBeLessThan(80);
    const shaky = run(loadout([]), opponent({}, [], rules, { ...foe, balance: 5 }), [HAMMER, STING]).perTurn[1]!;
    expect(shaky.some((event) => event.type === 'damage' && event.absorbed)).toBe(false);
  });
});

describe('a star or an item changes how you play', () => {
  const hits = opponent({ script: ['hit'] }, [attack('hit')]);
  it('Vrije Hand: resting counts as anything', () => {
    expect(run(loadout(['trap'], ofStar('free-hand')), opponent(), [REST, REST, HAMMER]).made[2]).toEqual(['trap']);
    const breath = (effects: readonly Effect[]) => run(loadout([], effects), opponent(), [HAMMER, REST]).state.breath;
    expect(breath(ofStar('free-hand'))).toBeLessThan(breath([]));
  });
  it('Pokerface: he looks at the move before the last one', () => {
    const against = opponent({ script: ['quiet', 'quiet', 'hit'], forks: [{ at: 2, when: { sees: 'sign', sign: 'strike' }, instead: 'other' }] }, [attack('hit'), attack('other')]);
    expect(run(loadout([], ofStar('poker-face')), against, [REST, HAMMER]).state.coming[0]!.attack).toBe('hit');
    expect(run(loadout([], ofStar('poker-face')), against, [HAMMER, REST]).state.coming[0]!.attack).toBe('other');
  });
  it('Eén Meesterwerk: the first figure never goes dark, and the others are gone', () => {
    const { made, state } = run(loadout(['rested', 'savour'], ofStar('one-masterpiece')), opponent(), [REST, HAMMER, REST, STING]);
    expect(made).toEqual([[], ['rested'], [], ['rested']]);
    expect(state.figures).toHaveLength(1);
  });
  it('Vuur met Vuur: fire stays, and burns both', () => {
    const own: FightLoadout = { ...loadout([], [...ofStar('fire-with-fire'), { kind: 'stat', stat: 'statusPower', op: 'add', value: 9 }]), row: ['diesel', 'cook', 'sleeper', 'vibora'] };
    const { state } = run({ ...own, abilities: [[ability('steady-burn'), ability('overtake')], ...own.abilities.slice(1)] }, opponent(), [slot(0), ...Array<Command>(9).fill(REST)]);
    expect(state.foes[0]!.statuses.map(({ status }) => status)).toContain('burning');
    expect(state.hp).toBeLessThan(state.maxHp);
  });
  it('Geleende Kracht: what you evade is in your next strike, not in the basic attack', () => {
    const own = loadout([], ofStar('borrowed-force'));
    const plain = run(loadout([], ofStar('borrowed-force').slice(1)), hits, [DODGE, REST, HAMMER]);
    const { dealt } = run(own, hits, [DODGE, REST, HAMMER]);
    expect(dealt(3, 'hammer') - plain.dealt(3, 'hammer')).toBeCloseTo(50);
    expect(dealt(2, 'basic')).toBeCloseTo(plain.dealt(2, 'basic'));
  });
  it('De Losse Veter: one strike is free after an evaded attack', () => {
    const { fight } = run(loadout([], ofItem('loose-lace')), hits, [DODGE]);
    expect(fight.state.elements[0]!.slots[0].cost.breath).toBe(0);
    expect(run(loadout([], ofItem('loose-lace')), hits, [DODGE, HAMMER]).state.elements[3]!.slots[0].cost.breath).toBeGreaterThan(0);
  });
  it('De Kookwekker: every fourth turn costs half', () => {
    const cost = (turn: number) => run(loadout([], ofItem('kitchen-timer')), opponent(), Array<Command>(turn - 1).fill(REST)).state.elements[0]!.slots[0].cost.breath;
    expect([1, 2, 3, 4, 5].map((turn) => cost(turn) / cost(1))).toEqual([1, 1, 1, 0.5, 1]);
  });
  it('Het Racket: the Víbora counts as craft too', () => {
    const { state, made } = run(loadout(['set-up'], ofItem('old-racket')), opponent(), [STING, HAMMER]);
    expect(state.elements[3]!.slots[0].shape!.signs).toEqual(['strike', 'craft']);
    expect(made[1]).toEqual(['set-up']);
  });
  it('Het Stille Fluitje: out of balance, everything lights up again', () => {
    const against = opponent({}, [], [], { ...foe, balance: 8 });
    const moves = [REST, HAMMER, REST, STING];
    expect(run(loadout(['rested'], ofItem('silent-whistle')), against, moves).made[3]).toEqual(['rested']);
    expect(run(loadout(['rested']), against, moves).made[3]).toEqual([]);
  });
  it('De Losse Steen: a guarded blow gives shield', () => {
    expect(run(loadout([], ofItem('loose-brick')), hits, [ANVIL]).state.shield).toBeGreaterThan(100);
  });
  it('Het Halve Bekertje: strikes are stronger with little breath', () => {
    // Without anything coming back, three moves empty it.
    const slow: Effect[] = [{ kind: 'stat', stat: 'breathRegen', op: 'add', value: -9 }, { kind: 'stat', stat: 'maxBreath', op: 'increase', value: -0.25 }];
    const moves = [HAMMER, LULLABY, PEPPER, STING];
    const [own, plain] = [[...slow, ...ofItem('half-cup')], slow].map((effects) => run(loadout([], effects), opponent(), moves));
    expect(own!.dealt(1, 'hammer')).toBeCloseTo(plain!.dealt(1, 'hammer'));
    expect(own!.dealt(4, 'sting') / plain!.dealt(4, 'sting')).toBeGreaterThan(1.3);
  });
});

describe('the data of the second proof', () => {
  it('is JSON-safe, with every id used once', () => {
    const data = { ...deepCatalog, deepBosses };
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
    for (const list of [deepCatalog.figures!, deepCatalog.stars, deepCatalog.items, deepCatalog.abilities]) expect(new Set(list.map(({ id }) => id)).size).toBe(list.length);
  });
  it('has 12 figures, 48 stars and 8 items, and a sign on every ability', () => {
    expect(deepCatalog.figures).toHaveLength(12);
    expect(deepCatalog.figures!.filter(({ known }) => known).map(({ id }) => id)).toEqual(['counter', 'set-up', 'rested', 'savour']);
    expect(deepCatalog.stars.filter(({ kind }) => kind === 'big')).toHaveLength(12);
    expect(deepCatalog.stars.filter(({ kind }) => kind === 'small')).toHaveLength(36);
    for (const region of new Set(deepCatalog.stars.flatMap(({ regions }) => regions))) expect(deepCatalog.stars.filter(({ regions }) => regions[0] === region), region).toHaveLength(8);
    expect(deepCatalog.items).toHaveLength(8);
    for (const { id, sign } of deepCatalog.abilities) expect(sign, id).toBeDefined();
  });
  it('only plans attacks and forks that exist', () => {
    for (const { attacks, phases } of deepBosses) for (const { script, forks = [] } of phases) {
      for (const id of [...script, ...forks.map(({ instead }) => instead)]) expect(attacks.some((one) => one.id === id), id).toBe(true);
      for (const { at } of forks) expect(at).toBeLessThan(script.length);
    }
  });
  it('resolves a build: known, earned and at most three figures, with old ids skipped', () => {
    const build: FightBuild = {
      stars: { a: 'white', gone: 'white' }, row: ['vibora', 'cook', 'smith', 'sleeper'], abilities: { vibora: ['sidestep', 'gone'] },
      figures: ['gone', 'trap', 'counter', 'masterpiece', 'set-up', 'rested', 'savour'], elementItems: {}, selfItems: { pocket: 'loose-lace', bag: 'gone' },
    };
    const catalog = { ...deepCatalog, sky: { stars: [{ id: 'a', star: 'full-stomach', region: 'food' as const, x: 0, y: 0 }], paths: [] } };
    const own = fightEngine.resolve(build, catalog, { items: [{ item: 'loose-lace', level: 1, choices: {} }], moments: [], figures: ['trap'] });
    expect(own.figures!.map(({ id }) => id)).toEqual(['trap', 'counter', 'set-up']);
    expect(own.abilities[0]!.map(({ id }) => id)).toEqual(['sidestep', 'sting']);
    expect(fightEngine.sheet(own).maxHp).toBe(1130);
    expect(own.effects).toHaveLength(2);
    expect(fightEngine.resolve(build, fightCatalog, { items: [], moments: [] })).not.toHaveProperty('figures');
  });
});

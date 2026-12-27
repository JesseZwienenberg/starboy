/** What happened, and the one thing that mattered most, proven by playing the same commands again without it. */
import type {
  AbilityDef, AttackReport, DefenceLayer, Fight, FightCause, FightInput, FightReport, FightResult, FightState, FigureId, ReactionId, TimedCommand,
} from '../contracts/fight/index.ts';
import { DAMAGE_TYPES, TICKS_PER_SECOND, TICKS_PER_TURN } from '../contracts/fight/index.ts';
import { createFight, type WhatIf } from './fight.ts';

export function replay(input: FightInput, commands: readonly TimedCommand[]): Fight {
  const fight = createFight(input);
  repeat(fight, commands);
  return fight;
}
/** The commands at the ticks they were given, to the end of the fight. */
function repeat(fight: Fight, commands: readonly TimedCommand[], each?: (events: ReturnType<Fight['step']>) => void): void {
  let next = 0;
  for (let tick = 0; ; tick++) {
    const now = [];
    while (next < commands.length && commands[next]!.tick <= tick) now.push(commands[next++]!.command);
    const events = fight.step(now);
    each?.(events);
    if (events.at(-1)?.type === 'end') return;
  }
}

type Counted = { -readonly [K in keyof AttackReport]: AttackReport[K] } & { stopped: Partial<Record<DefenceLayer, number>>; openings: number; missed: number };

export function report(input: FightInput, commands: readonly TimedCommand[]): FightReport {
  const { opponent, loadout } = input;
  const attackById = new Map(opponent.attacks.map((attack) => [attack.id, attack]));
  const attacks = new Map<string, Counted>();
  const count = (id: string): Counted => {
    let found = attacks.get(id);
    if (!found) attacks.set(id, found = { attack: id, times: 0, answered: 0, cost: 0, couldAnswer: 0, stopped: {}, openings: 0, missed: 0 });
    return found;
  };
  const damage = new Map<string, { amount: number; uses: number }>();
  const reactions = new Map<ReactionId, number>();
  const figures = new Map<FigureId, number>();
  const line: { hp: number; shield: number; boss: number }[] = [];
  const allLife = opponentLife(input);
  const shieldIsLife = loadout.figures !== undefined && loadout.effects.some(({ effect }) => effect.kind === 'rule' && effect.rule === 'onlyShield');
  let fullChains = 0; let used = 0; let linked = 0; let noBreath = 0; let resisted = 0; let resistable = 0; let repeated = 0; let absorbed = 0;
  const lost = new Map<string, number>();
  const tired = loadout.row.map(() => 0);
  /** Attacks on their way: whether an answer was ready, and whether it came. */
  const open = new Map<string, { ready: boolean; answered: boolean }>();
  let opening: { attack: string; dealt: number; before: number; struck: boolean } | undefined;
  let dealt = 0; let ticks = 0; let turns = 0; let lastAttack = '';
  /** Attacks for which the player could have chosen an answer this turn. */
  let answerable = false;

  const fight = createFight(input);
  /** What the player saw while choosing. */
  const consider = (state: FightState): void => {
    if (!state.turn.choosing) return;
    const coming = state.coming.find(({ planned }) => !planned);
    answerable = coming !== undefined && coming.lands <= TICKS_PER_TURN && canAnswer(state, attackById.get(coming.attack)!.answers, loadout.abilities);
    turns++;
    const all = state.elements.flatMap(({ slots }) => slots);
    if (all.some((slot) => slot.notNow === 'breath') && all.every((slot) => slot.notNow !== undefined)) noBreath += TICKS_PER_TURN;
    state.elements.forEach(({ fatigue }, i) => { tired[i]! += fatigue; });
  };
  consider(fight.state);
  repeat(fight, commands, (events) => {
    const { state } = fight;
    ticks++;
    for (const event of events) switch (event.type) {
      case 'windup': count(event.attack).times++; open.set(event.attack, { ready: answerable, answered: false }); break;
      case 'answered': {
        const one = count(event.attack); const now = open.get(event.attack);
        if (event.how === 'evaded') one.stopped.evasion = (one.stopped.evasion ?? 0) + (event.stopped ?? 0);
        if (!event.byMeter && now && !now.answered) { now.answered = true; one.answered++; }
        lastAttack = event.attack;
        break;
      }
      case 'hurt': {
        const one = count(event.attack);
        // What is put off still comes.
        one.cost += event.hp + (loadout.figures ? event.stopped.delay ?? 0 : 0) + (shieldIsLife ? event.stopped.shield ?? 0 : 0);
        for (const [layer, amount] of Object.entries(event.stopped) as [DefenceLayer, number][]) one.stopped[layer] = (one.stopped[layer] ?? 0) + amount;
        const now = open.get(event.attack);
        if (now && !now.answered && now.ready) { one.couldAnswer++; now.ready = false; }
        lastAttack = event.attack;
        break;
      }
      case 'opening': count(lastAttack).openings++; opening = { attack: lastAttack, dealt: 0, struck: false, before: event.ticks + TICKS_PER_TURN - state.tick % TICKS_PER_TURN }; break;
      case 'damage': {
        const id = event.ability ?? 'basic';
        const one = damage.get(id) ?? { amount: 0, uses: 0 };
        one.amount += event.amount; damage.set(id, one); dealt += event.amount;
        if (opening) { opening.dealt += event.amount; if (!['basic', 'status'].includes(id)) opening.struck = true; }
        resistable += event.amount;
        if (event.read) repeated += event.amount;
        absorbed += event.absorbed ?? 0;
        if (event.resisted === 'strong') { resisted += event.amount; lost.set(event.damage, (lost.get(event.damage) ?? 0) + event.amount); }
        break;
      }
      case 'used': {
        const one = damage.get(event.ability) ?? { amount: 0, uses: 0 };
        one.uses++; damage.set(event.ability, one);
        if (event.slot !== 'burst') { used++; if (event.linked) linked++; }
        break;
      }
      case 'reaction': reactions.set(event.reaction, (reactions.get(event.reaction) ?? 0) + 1); break;
      case 'chainFull': fullChains++; break;
      case 'figure': figures.set(event.figure, (figures.get(event.figure) ?? 0) + 1); break;
      default:
    }
    if (opening && --opening.before <= 0) {
      // Less than an ordinary stretch of this length: nothing was saved for it.
      if (opening.dealt < dealt / turns && !(loadout.figures && opening.struck)) count(opening.attack).missed++;
      opening = undefined;
    }
    if (state.tick % TICKS_PER_SECOND === 0 || state.result) {
      line.push({ hp: state.hp / state.maxHp, shield: state.maxShield > 0 ? Math.min(1, state.shield / state.maxShield) : 0, boss: state.foes.reduce((sum, foe) => sum + foe.hp, 0) / allLife });
    }
  });
  const result = fight.state.result!;

  /** Every suspect with what to change to test it. */
  const suspects: { cause: FightCause; whatIf?: WhatIf }[] = [];
  const list = [...attacks.values()].sort((a, b) => b.cost - a.cost);
  for (const one of list.filter(({ cost }) => cost > 0).slice(0, loadout.figures ? 1 : 3)) {
    const { answers, weight } = attackById.get(one.attack)!;
    // The small ones are for the defence, not for an answer.
    const can = weight !== 'minor' && (answers.evade || answers.guard || answers.interrupt !== undefined);
    suspects.push({ cause: { cause: 'attack', attack: one.attack, answer: !can ? 'none' : one.couldAnswer > 0 ? 'notUsed' : 'notReady' }, whatIf: { withoutAttack: one.attack } });
    const layer = attackById.get(one.attack)!.ignores?.[0];
    if (layer) suspects.push({ cause: { cause: 'layerIgnored', layer, attack: one.attack }, whatIf: { layerHolds: layer } });
  }
  const type = DAMAGE_TYPES.reduce((most, one) => ((lost.get(one) ?? 0) > (lost.get(most) ?? 0) ? one : most));
  if (resisted > resistable * 0.3) suspects.push({ cause: { cause: 'resisted', type, share: resisted / resistable }, whatIf: { unresisted: type } });
  if (noBreath > ticks * 0.15) suspects.push({ cause: { cause: 'outOfBreath', ticks: noBreath }, whatIf: { endlessBreath: true } });
  const worn = tired.reduce((most, value, i) => (value > tired[most]! ? i : most), 0);
  if (tired[worn]! / turns > 0.4) suspects.push({ cause: { cause: 'tired', element: loadout.row[worn]!, fatigue: tired[worn]! / turns }, whatIf: { tireless: worn } });
  if (repeated > dealt * 0.3) suspects.push({ cause: { cause: 'readRepeats', share: repeated / dealt }, whatIf: { unread: true } });
  if (absorbed > (dealt + absorbed) * 0.3) suspects.push({ cause: { cause: 'absorbed', share: absorbed / (dealt + absorbed) }, whatIf: { soft: true } });
  const made = [...figures.values()].reduce((sum, times) => sum + times, 0);
  if (loadout.figures?.length && turns > 6 && turns / Math.max(1, made) > 4) suspects.push({ cause: { cause: 'figuresRarely', turns: turns / Math.max(1, made) } });
  if (!loadout.figures && used > 5 && linked / used < 0.4) suspects.push({ cause: { cause: 'chainRarely', share: linked / used } });
  for (const one of list) if (one.missed >= 2) suspects.push({ cause: { cause: 'openingMissed', attack: one.attack, times: one.missed } });
  if (result.why === 'timeUp') suspects.push({ cause: { cause: 'tooSlow', reached: result.reached } });

  const value = (one: FightResult): number => (one.won ? 1 + one.hpLeft : one.reached);
  const tested = suspects.map(({ cause, whatIf }) => {
    if (!whatIf) return { cause, gain: 0 };
    const again = createFight(input, whatIf);
    repeat(again, commands);
    const without = again.state.result!;
    return { cause, without, gain: value(without) - value(result) };
  }).sort((a, b) => b.gain - a.gain);
  const [first, ...rest] = tested;

  return {
    result,
    main: first ? { ...first.cause, ...(first.without ? { without: first.without } : {}) } : { cause: 'tooSlow', reached: result.reached },
    others: rest.map(({ cause }) => cause),
    attacks: list.map(({ openings: _, missed: __, ...one }) => one),
    damage: [...damage].map(([ability, one]) => ({ ability, ...one })).sort((a, b) => b.amount - a.amount),
    reactions: [...reactions].map(([reaction, times]) => ({ reaction, times })).sort((a, b) => b.times - a.times),
    fullChains, line,
    ...(loadout.figures ? { figures: [...figures].map(([figure, times]) => ({ figure, times })).sort((a, b) => b.times - a.times) } : {}),
  };
}

const opponentLife = (input: FightInput): number => createFight(input).state.foes.reduce((sum, foe) => sum + foe.maxHp, 0);

function canAnswer(state: FightState, answers: { evade: boolean; guard: boolean; interrupt?: number }, abilities: readonly (readonly AbilityDef[])[]): boolean {
  if (answers.evade && state.dodges > 0) return true;
  return abilities.some((pair, place) => pair.some((ability, which) =>
    state.elements[place]!.slots[which]!.notNow === undefined && ability.steps.some((step) =>
      (step.do === 'evade' && answers.evade) || (step.do === 'guard' && answers.guard)
      || (step.do === 'interrupt' && answers.interrupt !== undefined && step.strength >= answers.interrupt))));
}

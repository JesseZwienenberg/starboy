/**
 * Finds out why an attempt went the way it did, by running it again with one thing
 * changed each time. Only facts come out; the sentences are in `src/content`.
 */
import type {
  AttemptInput, AttemptLog, AttemptResult, BuildChange, Cause, EffectSource, Explanation, Finding, Force, Lesson, Loadout,
  Order, Orders, PartId, PreviousAttempt, StockHelp, TickLog,
} from '../contracts/index.ts';
import { FORCES, PART_IDS } from '../contracts/index.ts';
import { parts as partDefs } from './data/parts.ts';
import { simulate, type WhatIf } from './simulate.ts';
import { TUNING } from './tuning.ts';

const scoreOf = (result: AttemptResult): number => (result.won ? 1 + result.reserveLeft : result.reached);

/**
 * How much weight a cause gets. Something the player chose that turns out to do harm is
 * worth more than something that would always help, such as a boss without its rule.
 */
const WEIGHT: Readonly<Record<Cause['cause'], number>> = {
  order: 1.5, link: 1.5, effect: 1, stockFull: 1, partTired: 1.4, trait: 0.5, tooLittleMade: 0.4,
};
/** That more is asked is always true and never helps anyone, so it comes last. */
const weightOf = (why: Cause): number =>
  WEIGHT[why.cause] * (why.cause === 'trait' && (why.rule.trait === 'demandScale' || why.rule.trait === 'demandGrows') ? 0.2 : 1);
/** Smaller differences than this explain nothing. */
const NOTICEABLE = 0.01;

export function explain(input: AttemptInput, previous?: PreviousAttempt): Explanation {
  const log = simulate(input, true);
  const base = scoreOf(log.result);
  const { phase, force } = weakestSpot(log);
  const f = FORCES.indexOf(force);
  const ticks = log.ticks.filter((tick) => tick.phase === phase);
  const worst = ticks.reduce((a, b) => (b.shortage[f]! > a.shortage[f]! ? b : a));
  const { loadout, challenge } = input;

  const findings: { finding: Finding; score: number }[] = [];
  const consider = (why: Cause, changed: AttemptInput, whatIf?: WhatIf): void => {
    const without = simulate(changed, false, whatIf);
    const gained = scoreOf(without) - base;
    if (gained > NOTICEABLE) findings.push({ finding: { phase, force, why, without }, score: gained * weightOf(why) });
  };

  loadout.parts.forEach((id, index) => {
    const now = worst.parts.find((part) => part.part === id);
    if (!now || now.state === 'out') return;
    const makesIt = log.ticks.some((tick) => tick.parts.some((part) => part.part === id && part.made[f]! >= TUNING.makes));
    if (makesIt && now.fatigue >= 0.5) consider({ cause: 'partTired', part: id, fatigue: now.fatigue }, input, { tireless: index });
    const passed = log.ticks.flatMap((tick) => {
      const at = tick.parts.findIndex((part) => part.part === id);
      const next = tick.parts[at + 1];
      return next?.received ? [{ receiver: next.part, link: next.received }] : [];
    })[0];
    if (passed) consider({ cause: 'link', giver: id, ...passed, elsewhere: betterElsewhere(input, id, passed.receiver, base) }, input, { noLinkFrom: index });
  });
  loadout.orders.forEach((_, order) => {
    if (log.ticks.some((tick) => tick.events.some((event) => event.type === 'orderStarted' && event.order === order))) {
      consider({ cause: 'order', order }, input, { withoutOrder: order });
    }
  });
  for (const source of distinctSources(loadout)) {
    consider({ cause: 'effect', source }, { loadout: withoutSource(loadout, source), challenge });
  }
  for (const rule of new Map(challenge.traits.map((one) => [one.trait, one])).values()) {
    consider({ cause: 'trait', rule }, {
      loadout, challenge: { ...challenge, traits: challenge.traits.filter((one) => one.trait !== rule.trait) },
    });
  }
  const lostInPhase = mostOverflow(log.ticks, f, phase);
  if (lostInPhase !== undefined) consider({ cause: 'stockFull', lostInPhase, helps: stockHelps(input, lostInPhase, base) }, input, { endlessStock: true });

  const makers = loadout.parts.flatMap((id) => {
    // By its own nature: what a link adds now and then does not make it somebody's work.
    if ((partDefs.find((part) => part.id === id)?.output[f] ?? 0) < TUNING.makes) return [];
    return [{ part: id, worked: ticks.filter((tick) => tick.parts.some((part) => part.part === id && part.state === 'working')).length / ticks.length }];
  });
  // This one is always true enough to say, so there is always something to say.
  const less = simulate({
    loadout, challenge: { ...challenge, traits: [...challenge.traits, { trait: 'demandScale', params: { factor: 0.75, force } }] },
  });
  findings.push({
    finding: { phase, force, why: { cause: 'tooLittleMade', makers }, without: less },
    score: Math.max(0, scoreOf(less) - base) * WEIGHT.tooLittleMade,
  });

  const ranked = findings.sort((a, b) => b.score - a.score).map(({ finding }) => finding);
  // Somebody who is stuck has read about that rule already: the next cause is just as true.
  if (previous && ranked.length > 1 && ranked[0]!.why.cause === 'trait' && isStuck(input, log.result, previous)) ranked.push(ranked.shift()!);
  const main = ranked[0]!;
  const others = ranked.slice(1, 5);
  return { main, others, lesson: teach(input, log.result, others[0] ?? main, previous) };
}

/** Whether somebody else behind the giver gets further. */
function betterElsewhere({ loadout, challenge }: AttemptInput, giver: PartId, receiver: PartId, base: number): boolean {
  return PART_IDS.some((other) => other !== giver && other !== receiver
    && scoreOf(simulate({ loadout: { ...loadout, parts: traded(loadout.parts, receiver, other) }, challenge })) - base > NOTICEABLE);
}

/** Puts `other` in the place of `part`; when both are in the row they change places. */
function traded(row: readonly PartId[], part: PartId, other: PartId): PartId[] {
  return row.map((one) => (one === part ? other : one === other ? part : one));
}

/** What a player could do about a full stock, tried out here and now. */
function stockHelps({ loadout, challenge }: AttemptInput, phase: number, base: number): StockHelp[] {
  const gain = (changed: Partial<Loadout>): number => scoreOf(simulate({ loadout: { ...loadout, ...changed }, challenge })) - base;
  const { demand } = challenge.phases[phase]!;
  const calm: Order = {
    when: phase === 0 ? { if: 'firstPhase' } : { if: 'phaseWants', force: FORCES[demand.indexOf(Math.max(...demand))]! }, then: { do: 'save' },
  };
  const room = (value: number): number =>
    gain({ effects: [...loadout.effects, { source: { from: 'heart' }, strength: 1, effect: { kind: 'stat', stat: 'stockCap', op: 'percent', value } }] });
  return [
    ...(gain({ orders: [calm, ...loadout.orders] as unknown as Orders }) > NOTICEABLE ? ['calmer' as const] : []),
    // One star of it may not hurt, and a few have to help.
    ...(room(0.065) >= 0 && room(0.2) > NOTICEABLE ? ['room' as const] : []),
  ];
}

/** Lost twice at nearly the same place, with the same row. */
function isStuck({ loadout, challenge }: AttemptInput, now: AttemptResult, previous: PreviousAttempt): boolean {
  const { loadout: had, challenge: was } = previous.input;
  if (now.won || was.id !== challenge.id || was.scale !== challenge.scale || was.traits.length !== challenge.traits.length) return false;
  if (had.parts.join() !== loadout.parts.join()) return false;
  const before = simulate(previous.input);
  return !before.won && Math.abs(before.reached - now.reached) < 0.05;
}

/** Something that was left alone and really gets further here. Which one it is stays a secret. */
function freshAngle({ loadout, challenge }: AttemptInput, now: AttemptResult): Extract<Lesson, { lesson: 'angle' }>['angle'] | undefined {
  const helps = (part: PartId, other: PartId): boolean =>
    scoreOf(simulate({ loadout: { ...loadout, parts: traded(loadout.parts, part, other) }, challenge })) - now.reached > 0.02;
  const bench = PART_IDS.filter((part) => !loadout.parts.includes(part));
  const found = [
    ...(loadout.parts.some((part, i) => loadout.parts.slice(i + 1).some((other) => helps(part, other))) ? ['order' as const] : []),
    ...(loadout.parts.some((part) => bench.some((other) => helps(part, other))) ? ['part' as const] : []),
  ];
  // Not always the same one, without chance: it goes with how far the attempt came.
  return found[Math.floor(now.reached * 100) % Math.max(1, found.length)];
}

/** The phase and force that cost most Reserve, or came closest to it. */
function weakestSpot({ ticks, stockCap }: AttemptLog): { phase: number; force: Force } {
  const lost: number[][] = [];
  let before = 1;
  for (const tick of ticks) {
    const inPhase = (lost[tick.phase] ??= [0, 0, 0, 0]);
    const total = tick.shortage.reduce((sum, value) => sum + value, 0);
    const cost = Math.max(0, before - tick.reserve);
    before = tick.reserve;
    if (total > 0) for (let f = 0; f < 4; f++) inPhase[f] = inPhase[f]! + (cost * tick.shortage[f]!) / total;
  }
  let phase = 0;
  let force = 0;
  let most = 0;
  lost.forEach((inPhase, index) => {
    const total = inPhase.reduce((sum, value) => sum + value, 0);
    if (total > most) { most = total; phase = index; force = inPhase.indexOf(Math.max(...inPhase)); }
  });
  if (most > 0) return { phase, force: FORCES[force]! };
  let least = Infinity;
  for (const tick of ticks) for (let f = 0; f < 4; f++) {
    const left = tick.stock[f]! / stockCap[f]!;
    if (tick.demand[f]! > 0 && left < least) { least = left; phase = tick.phase; force = f; }
  }
  return { phase, force: FORCES[force]! };
}

function mostOverflow(ticks: readonly TickLog[], f: number, until: number): number | undefined {
  const lost = new Map<number, number>();
  for (const tick of ticks) if (tick.phase < until) lost.set(tick.phase, (lost.get(tick.phase) ?? 0) + tick.overflow[f]!);
  let best: number | undefined;
  let most = 1;
  for (const [phase, amount] of lost) if (amount > most) { most = amount; best = phase; }
  return best;
}

const keyOf = (source: EffectSource): string => JSON.stringify(source);
const distinctSources = ({ effects }: Loadout): EffectSource[] =>
  [...new Map(effects.filter(({ source }) => source.from !== 'heart' && source.from !== 'small')
    .map(({ source }) => [keyOf(source), source])).values()];
const withoutSource = (loadout: Loadout, source: EffectSource): Loadout =>
  ({ ...loadout, effects: loadout.effects.filter((one) => keyOf(one.source) !== keyOf(source)) });

function teach(input: AttemptInput, now: AttemptResult, open: Finding, previous?: PreviousAttempt): Lesson {
  if (previous && isStuck(input, now, previous)) {
    const angle = freshAngle(input, now);
    if (angle) return { lesson: 'angle', angle };
  }
  if (previous && now.reached > previous.best) return { lesson: 'record', before: previous.best, now: now.reached };
  if (previous && previous.input.challenge.id === input.challenge.id) {
    const change = whatChanged(previous.input.loadout, input);
    const before = simulate(previous.input);
    if (change.changed !== 'nothing') return { lesson: 'comparison', before, now, change };
  }
  return { lesson: 'question', about: open };
}

/** The difference that mattered most: each one is undone by itself. */
function whatChanged(before: Loadout, input: AttemptInput): BuildChange {
  const { loadout: after, challenge } = input;
  const now = scoreOf(simulate(input));
  const options: { change: BuildChange; undone: Loadout }[] = [];

  const out = before.parts.filter((part) => !after.parts.includes(part));
  const into = after.parts.filter((part) => !before.parts.includes(part));
  if (out.length === 1 && into.length === 1) {
    options.push({ change: { changed: 'part', out: out[0]!, in: into[0]! }, undone: { ...after, parts: before.parts } });
  } else if (out.length > 1) options.push({ change: { changed: 'several' }, undone: { ...after, parts: before.parts } });
  else if (before.parts.join() !== after.parts.join()) {
    options.push({ change: { changed: 'order-of-parts' }, undone: { ...after, parts: before.parts } });
  }
  if (JSON.stringify(before.orders) !== JSON.stringify(after.orders)) {
    options.push({ change: { changed: 'orders' }, undone: { ...after, orders: before.orders } });
  }
  const had = new Map(before.effects.map((one) => [keyOf(one.source), one.source]));
  const has = new Map(after.effects.map((one) => [keyOf(one.source), one.source]));
  for (const [key, source] of has) {
    if (!had.has(key)) options.push({ change: { changed: 'effect', source, added: true }, undone: withoutSource(after, source) });
  }
  for (const [key, source] of had) {
    if (has.has(key)) continue;
    const back = before.effects.filter((one) => keyOf(one.source) === key);
    options.push({ change: { changed: 'effect', source, added: false }, undone: { ...after, effects: [...after.effects, ...back] } });
  }
  if (options.length === 0) {
    return { changed: JSON.stringify(before.effects) === JSON.stringify(after.effects) ? 'nothing' : 'several' };
  }
  if (options.length === 1) return options[0]!.change;
  let best = options[0]!;
  let most = 0;
  for (const option of options) {
    const difference = Math.abs(now - scoreOf(simulate({ loadout: option.undone, challenge })));
    if (difference > most) { most = difference; best = option; }
  }
  return most > NOTICEABLE ? best.change : { changed: 'several' };
}

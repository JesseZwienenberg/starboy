/**
 * Turns the log of an attempt into a story: what happens when, in seconds. Knows
 * nothing about drawing, so that order and timing can be tested.
 */
import {
  FORCES, type AttemptLog, type ChallengeDef, type Force, type ForceVec, type PartId, type PartState, type Share, type TraitId,
} from '../contracts/index.ts';

export type Beat = { at: number } & (
  | { type: 'tick'; tick: number }
  | { type: 'phase'; phase: number; force: Force }
  | { type: 'part'; part: PartId; state: PartState; fatigue: Share; force: Force; /** 0 to 1, against its best tick. */ power: number }
  | { type: 'link'; from: PartId; to: PartId }
  /** The boss sends its demand on its way; `hit` follows when it lands. */
  | { type: 'strike'; force: Force; weight: number; flight: number }
  | { type: 'hit'; force: Force; weight: number; outcome: 'covered' | 'forgiven' | 'hurt'; reserve: Share; lost: Share }
  | { type: 'rule'; part?: PartId }
  | { type: 'order' }
  /** `turning`: it begins or ends on the way, so the attempt is different from here on. */
  | { type: 'trait'; trait: TraitId; starts: boolean; turning: boolean }
);

export interface Story {
  beats: readonly Beat[];
  /** Seconds per tick at normal speed. */
  tickLength: number;
  /** When the last tick is over. */
  end: number;
  /** After each tick: how far the boss has thawed, 1 when nothing is frozen. */
  thawed: readonly Share[];
}

/** An attempt takes about a minute; a short one is not stretched. */
const MINUTE = 58;
export const tickLength = (ticks: number): number => Math.min(1.1, Math.max(0.7, MINUTE / ticks));

/** Shares of a tick. */
const WHEN = { firstPart: 0.05, partStep: 0.115, link: 0.05, strike: 0.46, hit: 0.72, rule: 0.62 };

const sum = (v: ForceVec): number => v[0] + v[1] + v[2] + v[3];
export const mainForce = (v: ForceVec): Force => FORCES[v.indexOf(Math.max(...v))] ?? 'tempo';

export function tellStory(log: AttemptLog, challenge: ChallengeDef): Story {
  const length = tickLength(challenge.phases.reduce((total, phase) => total + phase.ticks, 0));
  const beats: Beat[] = [];
  const best = new Map<PartId, number>();
  let heaviest = 0;
  for (const tick of log.ticks) {
    heaviest = Math.max(heaviest, sum(tick.demand));
    for (const { part, made, rest } of tick.parts) best.set(part, Math.max(best.get(part) ?? 0.01, sum(made) + rest));
  }

  const frozen = challenge.traits.find((one) => one.trait === 'frozenUntil');
  const frozenBy = frozen?.trait === 'frozenUntil' ? frozen.params : undefined;
  const thawed: Share[] = [];
  const fired = new Set<TraitId>();
  let warmth = 0;
  let reserve = 1;
  let phase = -1;
  log.ticks.forEach((tick, i) => {
    const start = i * length;
    const add = (share: number, beat: DistributiveOmit<Beat, 'at'>): void => { beats.push({ at: start + share * length, ...beat } as Beat); };
    add(0, { type: 'tick', tick: tick.tick });
    if (tick.phase !== phase) {
      phase = tick.phase;
      add(0, { type: 'phase', phase, force: mainForce(challenge.phases[phase]?.demand ?? tick.demand) });
    }
    tick.parts.forEach((one, j) => {
      const at = WHEN.firstPart + WHEN.partStep * j;
      const before = tick.parts[j - 1];
      if (one.received && before) add(at - WHEN.link, { type: 'link', from: before.part, to: one.part });
      const power = one.state === 'working' ? (sum(one.made) + one.rest) / best.get(one.part)! : 0;
      add(at, { type: 'part', part: one.part, state: one.state, fatigue: one.fatigue, force: mainForce(one.made), power });
    });

    const weight = heaviest > 0 ? sum(tick.demand) / heaviest : 0;
    const force = mainForce(tick.demand);
    add(WHEN.strike, { type: 'strike', force, weight, flight: (WHEN.hit - WHEN.strike) * length });
    const lost = Math.max(0, reserve - tick.reserve);
    const missing = sum(tick.shortage) > 0.01;
    add(WHEN.hit, {
      type: 'hit', force: missing ? mainForce(tick.shortage) : force, weight, reserve: tick.reserve, lost,
      outcome: !missing ? 'covered' : tick.events.some((event) => event.type === 'shortageForgiven') ? 'forgiven' : 'hurt',
    });
    reserve = tick.reserve;

    for (const event of tick.events) {
      if (event.type === 'ruleFired') add(WHEN.rule, { type: 'rule', ...(event.part && { part: event.part }) });
      if (event.type === 'orderStarted') add(0.02, { type: 'order' });
      if (event.type === 'traitFired' || event.type === 'traitEnded') {
        // Some rules fire again and again; only the first time can be a turning point.
        const starts = event.type === 'traitFired';
        const late = challenge.traits.some((one) => one.trait === event.trait && (one.from ?? 0) > 0);
        add(0.02, { type: 'trait', trait: event.trait, starts, turning: !starts || (late && !fired.has(event.trait)) });
        fired.add(event.trait);
      }
    }
    if (frozenBy) {
      const f = FORCES.indexOf(frozenBy.force);
      warmth += tick.parts.reduce((total, one) => total + one.made[f]!, 0);
    }
    thawed.push(frozenBy ? Math.min(1, warmth / frozenBy.amount) : 1);
  });
  // Within a tick the parts are pushed before its events, so put everything in order.
  beats.sort((a, b) => a.at - b.at);
  return { beats, tickLength: length, end: log.ticks.length * length, thawed };
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

import { FORCES, type AttemptInput, type AttemptLog, type Engine, type Force } from '../contracts/index.ts';

export type Mood = 'better' | 'worse' | 'same';

/** What another build would do in the same attempt, as facts. `Words.forecast` says it. */
export type Forecast =
  | { change: 'wins' | 'loses' }
  /** Shares, positive when it is better. */
  | { change: 'reach' | 'reserve'; by: number }
  /** Close to the end and not won before: the last step is for the player to find. */
  | { change: 'near' | 'far' }
  | { change: 'nearly'; mood: Mood }
  /** It stops at the same tick, but was in a better or worse shape just before. */
  | { change: 'halt'; by: number }
  | { change: 'shortage'; force: Force; mood: 'better' | 'worse' }
  /** The first difference comes in a phase the player does not reach yet. */
  | { change: 'later'; phase: number }
  | { change: 'quiet' | 'none' };

/** From here on the forecast gets vague, until this version was won once. */
const NEAR = 0.9;
const TINY = 1e-9;

const score = ({ result }: AttemptLog) => (result.won ? 1 + result.reserveLeft : result.reached);
const isNear = ({ result }: AttemptLog) => result.won || result.reached >= NEAR;
const moodOf = (by: number): Mood => (by > TINY ? 'better' : by < -TINY ? 'worse' : 'same');

/** The same motor with so much Reserve that it never stops: shows what happens after the point where it does. */
const endless = ({ loadout, challenge }: AttemptInput): AttemptInput => ({
  challenge,
  loadout: { ...loadout, effects: [...loadout.effects, { source: { from: 'heart' }, strength: 1, effect: { kind: 'stat', stat: 'reserveMax', op: 'percent', value: 1000 } }] },
});

/** The phase in which two attempts first go another way. */
function parting(before: AttemptLog, after: AttemptLog): number | undefined {
  const work = ({ demand, parts, stock, shortage }: AttemptLog['ticks'][number]) => JSON.stringify([demand, parts, stock, shortage]);
  return after.ticks.find((tick, i) => !before.ticks[i] || work(tick) !== work(before.ticks[i]))?.phase;
}

/** `won`: the player has beaten this version before, so there is nothing left to give away. */
export function forecast(engine: Pick<Engine, 'runWithLog'>, now: AttemptInput, next: AttemptInput, won: boolean): Forecast {
  const [before, after] = [engine.runWithLog(now), engine.runWithLog(next)];
  const by = score(after) - score(before);
  if (won) {
    if (after.result.won !== before.result.won) return { change: after.result.won ? 'wins' : 'loses' };
    if (after.result.won) return { change: 'reserve', by };
  } else if (isNear(before) || isNear(after)) {
    if (!isNear(before)) return { change: 'near' };
    if (!isNear(after)) return { change: 'far' };
    return { change: 'nearly', mood: moodOf(by) };
  }
  if (Math.abs(by) > TINY) return { change: 'reach', by };

  const left = ({ ticks }: AttemptLog) => ticks.at(-2)?.reserve ?? 1;
  const spare = left(after) - left(before);
  if (Math.abs(spare) >= 0.006) return { change: 'halt', by: spare };
  const short = ({ ticks }: AttemptLog, force: number) => ticks.reduce((sum, { shortage }) => sum + shortage[force]!, 0);
  const saved = FORCES.map((_, force) => short(before, force) - short(after, force));
  const most = saved.reduce((best, one, i) => (Math.abs(one) > Math.abs(saved[best]!) ? i : best), 0);
  if (Math.abs(saved[most]!) > 0.05) return { change: 'shortage', force: FORCES[most]!, mood: saved[most]! > 0 ? 'better' : 'worse' };
  if (parting(before, after) !== undefined) return { change: 'quiet' };
  const phase = parting(engine.runWithLog(endless(now)), engine.runWithLog(endless(next)));
  return phase !== undefined && phase > before.result.lastPhase ? { change: 'later', phase } : { change: 'none' };
}

/** Only the direction: for a trade of parts, where trying is the fun. */
export function direction(engine: Pick<Engine, 'run'>, now: AttemptInput, next: AttemptInput): Mood {
  const [before, after] = [now, next].map((input) => engine.run(input));
  return moodOf((after!.won ? 1 + after!.reserveLeft : after!.reached) - (before!.won ? 1 + before!.reserveLeft : before!.reached));
}

import type { BotStyle, FightInput, TimedCommand } from '../../contracts/fight/index.ts';
import { play } from '../bot.ts';
import { report } from '../report.ts';

export type Job =
  | { do: 'report'; input: FightInput; commands: readonly TimedCommand[] }
  | { do: 'playMany'; inputs: readonly FightInput[]; style: BotStyle };
export interface Request { id: number; job: Job }
export type Response = { id: number; ok: true; value: unknown } | { id: number; ok: false; message: string };

/** One question, one answer. A mistake goes back to whoever asked, so nobody waits forever. */
export function answer({ id, job }: Request): Response {
  try {
    const value = job.do === 'report' ? report(job.input, job.commands) : job.inputs.map((input) => play(input, job.style).result);
    return { id, ok: true, value };
  } catch (error) {
    return { id, ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

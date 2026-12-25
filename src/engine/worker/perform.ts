import { explain } from '../explain.ts';
import { canBeWon } from '../search.ts';
import { simulate } from '../simulate.ts';
import type { Job, Request, Response } from './messages.ts';

function work(job: Job): unknown {
  switch (job.do) {
    case 'explain': return explain(job.input, job.previous);
    case 'runMany': return job.inputs.map((input) => simulate(input));
    case 'canBeWon': return canBeWon(job.challenge, job.means, job.candidates);
  }
}

/** One question, one answer. A mistake goes back to whoever asked, so nobody waits forever. */
export function answer({ id, job }: Request): Response {
  try {
    return { id, ok: true, value: work(job) };
  } catch (error) {
    return { id, ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

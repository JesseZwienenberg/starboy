import type { AttemptInput, ChallengeDef, Means, PreviousAttempt } from '../../contracts/index.ts';

export type Job =
  | { do: 'explain'; input: AttemptInput; previous?: PreviousAttempt }
  | { do: 'runMany'; inputs: readonly AttemptInput[] }
  | { do: 'canBeWon'; challenge: ChallengeDef; means: Means; candidates: number };
export interface Request { id: number; job: Job }
export type Response = { id: number; ok: true; value: unknown } | { id: number; ok: false; message: string };

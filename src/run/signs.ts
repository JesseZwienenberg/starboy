/**
 * A sign for every force and every part, so that nothing depends on colour alone.
 * Lines only, on a square of 24 by 24 with y down: usable as `d` of an SVG path
 * and in a canvas with `new Path2D(sign)`. Draw with a round stroke of about 1.8.
 */
import type { Force, PartId } from '../contracts/index.ts';

export const FORCE_SIGNS: Readonly<Record<Force, string>> = {
  /** A dumbbell. */
  strength: 'M8.5 12h7M6 7.5h2.5v9H6zM15.5 7.5H18v9h-2.5zM3.5 9.7v4.6M20.5 9.7v4.6',
  /** Two arrowheads, forwards. */
  tempo: 'M5 5.5l6.5 6.5L5 18.5M12.5 5.5L19 12l-6.5 6.5',
  /** Wind. */
  breath: 'M3 9.5h10.5a2.9 2.9 0 1 0-2.8-3.7M3 13.2h15a2.7 2.7 0 1 1-2.6 3.5M3 16.9h7.3a2 2 0 1 1-1.9 2.6',
  /** An eye. */
  focus: 'M2.5 12C5 7.6 8.3 5.5 12 5.5s7 2.1 9.5 6.5c-2.5 4.4-5.8 6.5-9.5 6.5S5 16.4 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z',
};

export const PART_SIGNS: Readonly<Record<PartId, string>> = {
  /** A padel racket. */
  vibora: 'M13.5 3.2c4 0 6.7 2.8 6.7 6.1 0 3.7-3.2 6.3-7.4 6.7L9 17.4l-1.4-1.4L9 12.2c-.7-1.2-1-2.3-1-3.4 0-3.2 2.3-5.6 5.5-5.6zM8.3 16.7l-4.5 4.5M12.3 7.5h.01M16 7.5h.01M14.2 10.7h.01',
  /** A flame. */
  diesel: 'M12 2.8c.7 4.2 6.5 6.3 6.5 11.7 0 4-2.9 6.7-6.5 6.7s-6.5-2.7-6.5-6.4c0-2.7 1.7-4 2.3-6.3 1 .5 1.7 1.2 2 2.1C11.3 8.7 12.2 6 12 2.8zM12 13.5c1.8 1.5 2.5 2.6 2.5 4 0 1.5-1 2.6-2.5 2.6s-2.5-1.1-2.5-2.6c0-1.4.7-2.5 2.5-4z',
  /** Waves. */
  swimmer: 'M2.5 7.5c2.4-2.6 4.7-2.6 7.1 0s4.7 2.6 7.1 0c1.5-1.7 3-2.3 4.8-1.7M2.5 12.5c2.4-2.6 4.7-2.6 7.1 0s4.7 2.6 7.1 0c1.5-1.7 3-2.3 4.8-1.7M2.5 17.5c2.4-2.6 4.7-2.6 7.1 0s4.7 2.6 7.1 0c1.5-1.7 3-2.3 4.8-1.7',
  /** A hammer. */
  smith: 'M4 4.5h11l5 2.7v1.1l-5 2.7H4zM8.2 11v9.5h3.6V11',
  /** A moon. */
  sleeper: 'M14.5 3.3A9 9 0 1 0 21 15.8 7.8 7.8 0 0 1 14.5 3.3z',
  /** A pan with steam. */
  cook: 'M3 12h18M4.7 12l.9 6.3c.2 1.5 1 2.2 2.5 2.2h7.8c1.5 0 2.3-.7 2.5-2.2l.9-6.3M8.5 8.7c-1.2-1.6 1.2-2.7 0-4.7M12 8.7c-1.2-1.6 1.2-2.7 0-4.7M15.5 8.7c-1.2-1.6 1.2-2.7 0-4.7',
};

/** What works against an attack: get out of the way, hold it off, or stop it before it comes. */
export const ANSWER_SIGNS: Readonly<Record<'evade' | 'guard' | 'interrupt', string>> = {
  /** An arrow that bends aside. */
  evade: 'M19 19c.4-7.4-3.8-11-13-11M10.5 3.5L5.5 8l5 4.5',
  /** A shield. */
  guard: 'M12 3l7.5 2.8v5.4c0 4.6-3 7.8-7.5 9.8-4.5-2-7.5-5.2-7.5-9.8V5.8z',
  /** A bolt. */
  interrupt: 'M13.5 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z',
};

/** Turns the time of the browser into steps of a tenth of a second. Knows nothing of the fight. */
import { TICKS_PER_SECOND } from '../../contracts/fight/index.ts';

const STEP = 1000 / TICKS_PER_SECOND;
/** After a hitch the fight goes on where it was, instead of catching up behind the player's back. */
const MOST_PER_FRAME = 2;

export class FightClock {
  readonly #step: () => void;
  #left = 0;
  #last: number | undefined;
  #running = false;

  constructor(step: () => void) { this.#step = step; }

  get running() { return this.#running; }
  set running(on: boolean) {
    this.#running = on;
    this.#last = undefined;
  }

  /** Call every frame. A step may stop the clock. */
  frame(now: number) {
    if (!this.#running) return;
    this.#left += Math.max(0, now - (this.#last ?? now));
    this.#last = now;
    let steps = 0;
    while (this.#running && this.#left >= STEP) {
      this.#left -= STEP;
      if (++steps > MOST_PER_FRAME) {
        this.#left = 0;
        break;
      }
      this.#step();
    }
  }
}

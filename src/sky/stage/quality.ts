/** Steps from sharp to cheap. `ratio` is the most device pixels per CSS pixel. */
export const LEVELS = [
  { ratio: 2, samples: 4 },
  { ratio: 1.6, samples: 4 },
  { ratio: 1.3, samples: 4 },
  { ratio: 1.1, samples: 2 },
  { ratio: 0.85, samples: 0 },
] as const;

const SLOW = 1 / 50;
const WINDOW = 45;
/** How long all has to go well before trying a sharper picture. */
const TRY_AGAIN = 8;
const LONGEST_WAIT = 240;

/**
 * Chooses how sharp the picture is from how long frames take. Goes down when it
 * stutters and carefully back up. When a cheaper picture is not faster, as with a
 * phone that saves power at 30 frames per second, it keeps the sharp one.
 */
export class QualityControl {
  level: number;
  private sum = 0;
  private count = 0;
  private good = 0;
  private wait = TRY_AGAIN;
  private before: number | undefined;
  private capped = false;
  private skip = 5;

  constructor(start = 1) {
    this.level = start;
  }

  /** 0 to 1. */
  get quality(): number {
    return 1 - this.level / (LEVELS.length - 1);
  }

  /** Takes the time since the last frame. Returns true when the level has changed. */
  frame(seconds: number): boolean {
    // The first frames after a change or a pause say nothing.
    if (seconds > 0.4) this.skip = 5;
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.sum += seconds;
    if (++this.count < WINDOW) return false;
    const average = this.sum / this.count;
    this.sum = this.count = 0;

    if (this.before !== undefined) {
      const helped = average < this.before * 0.92;
      this.before = undefined;
      if (!helped) {
        this.capped = true;
        return this.change(-1);
      }
    }
    if (average > SLOW) {
      this.good = 0;
      if (this.capped || this.level === LEVELS.length - 1) return false;
      this.before = average;
      this.wait = Math.min(this.wait * 2, LONGEST_WAIT);
      return this.change(1);
    }
    this.capped = false;
    this.good += average * WINDOW;
    if (this.good < this.wait || this.level === 0) return false;
    this.good = 0;
    return this.change(-1);
  }

  private change(by: number): boolean {
    this.level += by;
    this.skip = 5;
    return true;
  }
}

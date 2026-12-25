import { describe, expect, it } from 'vitest';
import { LEVELS, QualityControl } from './quality.ts';

/** Runs for some seconds on a device where `cost` says how long a frame takes at a level. */
function run(control: QualityControl, seconds: number, cost: (level: number) => number) {
  let changes = 0;
  for (let time = 0; time < seconds;) {
    const frame = cost(control.level);
    time += frame;
    if (control.frame(frame)) changes++;
  }
  return changes;
}

describe('quality', () => {
  it('becomes sharp on a fast phone', () => {
    const control = new QualityControl();
    run(control, 60, () => 1 / 60);
    expect(control.level).toBe(0);
    expect(control.quality).toBe(1);
  });

  it('goes down until it runs well and then hardly changes any more', () => {
    const control = new QualityControl();
    const cost = (level: number) => (level >= 3 ? 1 / 60 : 1 / (25 + level * 8));
    run(control, 20, cost);
    expect(run(control, 600, cost)).toBeLessThan(14);
    expect(control.level).toBeGreaterThanOrEqual(2);
  });

  it('stays sharp when cheaper is not faster', () => {
    const control = new QualityControl();
    run(control, 60, () => 1 / 30);
    expect(control.level).toBe(1);
  });

  it('never leaves the list', () => {
    const control = new QualityControl();
    run(control, 60, (level) => 0.2 / (level + 1));
    expect(LEVELS[control.level]).toBeDefined();
    expect(control.quality).toBe(0);
  });
});

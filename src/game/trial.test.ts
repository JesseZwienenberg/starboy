import { describe, expect, it } from 'vitest';
import { trialTexts } from '../content/fight-trial.ts';
import { SIGNS, STATUS_IDS, type Sees } from '../contracts/fight/index.ts';
import { trialArc, trialEarned, trialGained, trialReach, type TrialReached } from './trial.ts';

const KNOWN = ['counter', 'set-up', 'rested', 'savour'];
const bosses = [...new Set(trialArc.steps.map(({ boss }) => boss))];

describe('the small arc of the second proof', () => {
  it('starts with 12 points and never gives more than 28', () => {
    expect(trialEarned({}).points).toBe(12);
    expect(trialEarned(Object.fromEntries(bosses.map((boss) => [boss, 1]))).points).toBe(28);
  });

  it('gives every figure that is not known yet and every item exactly once', () => {
    const all = trialEarned(Object.fromEntries(bosses.map((boss) => [boss, 1])));
    expect([...KNOWN, ...all.figures].sort()).toEqual(Object.keys(trialTexts.figures!).sort());
    expect([...all.items].sort()).toEqual(Object.keys(trialTexts.items!).sort());
    expect(all.ahead).toEqual([]);
  });

  it('never takes anything back, in any order of better and worse attempts', () => {
    const shares = [0.1, 0.6, 0.3, 0.25, 0.99, 0.5, 1, 0];
    let reached: TrialReached = {};
    for (const [i, share] of [...shares, ...shares].entries()) {
      const before = trialEarned(reached);
      const next = trialReach(reached, bosses[(i * 3 + (i >> 1)) % bosses.length]!, share);
      const after = trialEarned(next);
      expect(after.points).toBeGreaterThanOrEqual(before.points);
      expect(after.figures).toEqual(expect.arrayContaining([...before.figures]));
      expect(after.items).toEqual(expect.arrayContaining([...before.items]));
      expect(trialGained(reached, next).length).toBe(before.ahead.length - after.ahead.length);
      reached = next;
    }
  });

  it('keeps the win for a win', () => {
    expect(trialEarned({ 'tennis-player': 0.99 }).figures).toHaveLength(3);
    expect(trialEarned({ 'tennis-player': 1 }).figures).toHaveLength(4);
  });
});

describe('the texts of the second proof', () => {
  it('stay short enough for the fight', () => {
    for (const { name } of Object.values(trialTexts.figures!)) expect(name.length, name).toBeLessThanOrEqual(14);
    const all: Sees[] = [
      ...SIGNS.map((sign) => ({ sees: 'sign', sign }) as const), ...STATUS_IDS.map((status) => ({ sees: 'status', status }) as const),
      { sees: 'focusAbove', amount: 40 }, { sees: 'breathBelow', amount: 40 }, { sees: 'hpBelow', share: 0.5 }, { sees: 'shield' }, { sees: 'figure' },
    ];
    for (const sees of all) expect(trialTexts.sees!(sees).split(' ').length, trialTexts.sees!(sees)).toBeLessThanOrEqual(6);
  });
});

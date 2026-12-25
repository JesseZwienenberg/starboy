import { describe, expect, it } from 'vitest';
import { ACTIVITY_COLOR, ACTIVITY_IDS, FIRST_BOSS_IDS, REGION_IDS } from '../../src/contracts/index.ts';
import * as examples from './examples.ts';

describe('contracts', () => {
  it('hold everything from the brief as plain JSON', () => {
    // Saves, workers and the Node/Chromium comparison all rely on this.
    expect(JSON.parse(JSON.stringify(examples))).toEqual({ ...examples });
  });

  it('cover the eighteen big stars and the four bosses the brief names', () => {
    expect(new Set(examples.bigStars.map((star) => star.id)).size).toBe(18);
    for (const region of REGION_IDS) {
      expect(examples.bigStars.filter((star) => star.region === region)).toHaveLength(3);
    }
    expect(examples.bosses.map((boss) => boss.id)).toEqual([...FIRST_BOSS_IDS]);
  });

  it('give every activity a colour, white for what has no region', () => {
    expect(Object.keys(ACTIVITY_COLOR)).toEqual([...ACTIVITY_IDS]);
    expect(ACTIVITY_IDS.filter((id) => ACTIVITY_COLOR[id] === 'white')).toEqual(['project', 'together', 'outing']);
    expect(new Set(Object.values(ACTIVITY_COLOR))).toEqual(new Set(['white', ...REGION_IDS]));
  });
});

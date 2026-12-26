import { describe, expect, it } from 'vitest';
import { SIGNS, type Sign } from '../contracts/fight/index.ts';
import { figurePath } from './figure-sky.ts';

describe('the figure behind the boss', () => {
  const recipes: Sign[][] = SIGNS.flatMap((a) => SIGNS.flatMap((b) => [[a, b], ...SIGNS.map((c) => [a, b, c]), [a, b, 'craft', 'strike']])) as Sign[][];

  it('stays within the picture', () => {
    for (const recipe of recipes) for (const [x] of figurePath(recipe)) expect(Math.abs(x)).toBeLessThan(0.95);
  });

  it('looks different for every recipe', () => {
    expect(new Set(recipes.map((recipe) => JSON.stringify(figurePath(recipe)))).size).toBe(new Set(recipes.map(String)).size);
  });
});

import { describe, expect, it } from 'vitest';
import { CLOSEST, Navigator } from './navigator.ts';
import { pick } from './pick.ts';

const small = (id: string, x: number, y: number) => ({ id, x, y, important: false });

describe('pick', () => {
  it('takes the nearest star within reach', () => {
    expect(pick([small('a', 0, 0), small('b', 60, 0)], 20, 0, true)).toEqual({ kind: 'star', id: 'a' });
    expect(pick([small('a', 0, 0)], 40, 0, true)).toEqual({ kind: 'nothing' });
  });

  it('goes closer when it cannot tell, and chooses when it is as close as possible', () => {
    const pair = [small('a', 0, 0), small('b', 16, 0)];
    expect(pick(pair, 7, 0, true)).toEqual({ kind: 'closer' });
    expect(pick(pair, 7, 0, false)).toEqual({ kind: 'star', id: 'a' });
  });
});

describe('pick with a big star', () => {
  const big = { id: 'big', x: 0, y: 0, important: true };
  it('gives the big star from far away and the small one from nearby', () => {
    expect(pick([small('a', 13, 0), big], 6, 0, true)).toEqual({ kind: 'star', id: 'big' });
    expect(pick([small('a', 27, 0), big], 26, 0, true)).toEqual({ kind: 'star', id: 'a' });
  });
});

describe('navigator', () => {
  const make = () => {
    const navigator = new Navigator(11.5);
    navigator.resize(390, 800);
    return navigator;
  };

  it('keeps the sky under the fingers while pinching', () => {
    const navigator = make();
    const before = navigator.toSky(100, 250);
    navigator.zoom(1.7, 100, 250);
    const after = navigator.toSky(100, 250);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('stays between the whole sky and the closest view', () => {
    const navigator = make();
    navigator.zoom(1000, 195, 400);
    expect(navigator.scale).toBe(CLOSEST);
    navigator.zoom(0.0001, 195, 400);
    expect(navigator.scale * 2 * 11.5).toBeCloseTo(390);
    for (let i = 0; i < 50; i++) navigator.pan(500, 500);
    expect(Math.hypot(navigator.x, navigator.y)).toBeLessThanOrEqual(11.51);
  });

  it('brings a star to the middle of what is not behind panels', () => {
    const navigator = make();
    navigator.setInsets({ top: 100, bottom: 300 });
    navigator.flyTo({ x: 3, y: -2, scale: 60 });
    for (let i = 0; i < 300; i++) navigator.update(1 / 60);
    expect(navigator.moving).toBe(false);
    const middle = navigator.toSky(195, 300);
    expect(middle.x).toBeCloseTo(3);
    expect(middle.y).toBeCloseTo(-2);
  });
});

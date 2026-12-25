import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { texts } from '../content/index.ts';
import { rules } from '../app/rules.ts';
import { PART_IDS, type SaveState } from '../contracts/index.ts';
import type { ScreensInput } from '../contracts/view.ts';
import { TIPS } from './home.ts';
import { exchange } from './motor.ts';
import { phaseDemands, wantsMost } from './profile.ts';
import { Session } from './session.ts';
import { Words } from './words.ts';
import { bosses, engine } from '../engine/index.ts';

const words = new Words(texts);
const result = (reached: number, reserveLeft = 0) => ({ won: reached === 1, reached, reserveLeft, lastPhase: 0 });

describe('texts of the screens', () => {
  const folder = new URL('.', import.meta.url);
  const code = readdirSync(folder).filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => readFileSync(new URL(file, folder), 'utf8')).join('\n');

  it('has every text that is asked for', () => {
    const wanted = [...code.matchAll(/\b(?:t|\.t)\('([^']+)'/g)].map(([, key]) => key!);
    const counted = [...code.matchAll(/\bcount\('([^']+)'/g)].flatMap(([, key]) => [`${key}.one`, `${key}.many`]);
    expect(wanted.length).toBeGreaterThan(80);
    expect([...wanted, ...counted].filter((key) => texts.ui[key] === undefined)).toEqual([]);
  });

  it('has every text that is put together from an id', () => {
    const made = {
      'orders.if.': ['reserveBelow', 'partTired', 'firstPhase', 'lastPhase', 'phaseWants', 'stockFull'],
      'orders.do.': ['deliver', 'save', 'rest', 'allOut', 'keepStock'],
      'opening.': PART_IDS,
      'stat.': ['output', 'fatigueGain', 'recovery', 'restGain', 'linkStrength', 'stockCap', 'startStock', 'reserveMax', 'shortageCost', 'demand'],
      'tip.': TIPS,
    };
    const wanted = Object.entries(made).flatMap(([start, ids]) => ids.map((id) => `${start}${id}`));
    expect(wanted.filter((key) => texts.ui[key] === undefined)).toEqual([]);
  });
});

describe('what a star would do', () => {
  it.each([
    [result(0.4), result(0.46), 'Je zou 6% verder komen'],
    [result(0.4), result(0.37), 'Je zou 3% minder ver komen'],
    [result(0.4), result(0.4), 'Je zou even ver komen'],
    [result(0.4), result(0.402), 'Je zou een fractie verder komen'],
    [result(0.9), result(1, 0.1), 'Je zou het einde halen'],
    [result(1, 0.1), result(1, 0.25), 'Je zou 15% meer Reserve overhouden'],
    [result(1, 0.1), result(0.8), 'Je zou het einde niet meer halen'],
  ])('says it in one sentence', (before, after, said) => {
    expect(words.difference(before, after).text).toBe(said);
  });

  it('never rounds up to the end', () => {
    expect(words.reached(0.998)).toBe('99%');
    expect(words.reached(0.001)).toBe('1%');
  });

  it('shows the numbers of a brighter star', () => {
    expect(words.numbers([{ source: { from: 'heart' }, strength: 1.5, effect: { kind: 'stat', stat: 'output', op: 'percent', value: 0.08, when: { position: 'first' } } }]))
      .toEqual(['+12% opbrengst (vooraan)']);
  });
});

describe('changing the row', () => {
  const row = ['vibora', 'diesel', 'sleeper', 'cook'] as const;
  it('lets two parts change places', () => {
    expect(exchange(row, 'vibora', 'cook')).toEqual(['cook', 'diesel', 'sleeper', 'vibora']);
  });
  it('takes a part from the bench, whichever way it is dragged', () => {
    expect(exchange(row, 'smith', 'diesel')).toEqual(['vibora', 'smith', 'sleeper', 'cook']);
    expect(exchange(row, 'diesel', 'smith')).toEqual(['vibora', 'smith', 'sleeper', 'cook']);
  });
  it('leaves the row alone when both sit on the bench', () => {
    expect(exchange(row, 'smith', 'swimmer')).toBe(row);
  });
});

it('draws a hardening in the profile', () => {
  const tennis = bosses[0]!;
  const heavier = engine.withHardenings(tennis, ['fifth-set']);
  const sum = (demand: readonly number[]) => demand.reduce((total, one) => total + one, 0);
  expect(sum(phaseDemands(heavier).at(-1)!)).toBeCloseTo(sum(phaseDemands(tennis).at(-1)!) * 1.4);
  expect(wantsMost([0, 1, 3, 2])).toBe('breath');
});

describe('orders and items', () => {
  const day = '2030-01-01';
  const sessionOf = (change: Partial<SaveState>) => new Session(
    { rules, engine, clock: { now: () => 0, today: () => day }, store: { save: async () => undefined } } as unknown as ScreensInput,
    { ...rules.newGame(day), ...change }, () => undefined);
  const settings = { ...rules.newGame(day).settings, explanations: false };

  it('waits with orders until the first quarter of a boss, and never needs the explanations for it', () => {
    expect(sessionOf({ settings }).opened('orders')).toBe(false);
    const session = sessionOf({ settings, challenges: { 'tennis-player': { best: 0.3, milestones: [0.25], won: false, hardeningsBeaten: [] } } });
    expect(session.isNew('orders')).toBe(true);
    session.introduce('orders');
    expect(session.isNew('orders')).toBe(false);
    expect(session.opened('orders')).toBe(true);
  });
  it('shows items as soon as there is one', () => {
    expect(sessionOf({ settings }).opened('items')).toBe(false);
    expect(sessionOf({ settings, items: [{ item: 'any', level: 1, choices: {} }] }).isNew('items')).toBe(true);
  });
});

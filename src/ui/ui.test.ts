import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { texts } from '../content/index.ts';
import { rules } from '../app/rules.ts';
import { PART_IDS, type AttemptInput, type AttemptLog, type LoadoutEffect, type SaveState, type Trait } from '../contracts/index.ts';
import type { ScreensInput } from '../contracts/view.ts';
import { TIPS } from './home.ts';
import { forecast, type Forecast } from './forecast.ts';
import { benched, exchange } from './motor.ts';
import { spanOf } from './opponents.ts';
import { phaseDemands, wantsMost } from './profile.ts';
import { Session } from './session.ts';
import { Words } from './words.ts';
import { bosses, engine } from '../engine/index.ts';

const words = new Words(texts);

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
      'span.': ['from', 'during', 'through', 'into'],
      'trade.': ['better', 'worse', 'same'],
      'preview.': ['wins', 'loses', 'near', 'far', 'quiet', 'none', 'later', 'shortage.better', 'shortage.worse', 'halt.more', 'halt.less', 'reserve.same',
        ...['better', 'worse', 'same'].map((mood) => `nearly.${mood}`), ...['reach', 'reserve'].flatMap((what) => ['more', 'less', 'bitMore', 'bitLess'].map((how) => `${what}.${how}`))],
    };
    const wanted = Object.entries(made).flatMap(([start, ids]) => ids.map((id) => `${start}${id}`));
    expect(wanted.filter((key) => texts.ui[key] === undefined)).toEqual([]);
  });
});

describe('what a star would do', () => {
  const said = (one: Forecast) => words.forecast(one).text;
  it.each([
    [{ change: 'reach', by: 0.06 }, 'Je zou 6% verder komen'],
    [{ change: 'reach', by: -0.03 }, 'Je zou 3% minder ver komen'],
    [{ change: 'reach', by: 0.002 }, 'Je zou een fractie verder komen'],
    [{ change: 'reserve', by: 0.15 }, 'Je zou 15% meer Reserve overhouden'],
    [{ change: 'halt', by: 0.07 }, 'Je zou even ver komen, maar met 7% meer Reserve vlak voor je strandt'],
    [{ change: 'shortage', force: 'breath', mood: 'better' }, 'Je zou even ver komen, maar met minder tekort aan Adem'],
    [{ change: 'later', phase: 5 }, 'Je zou pas vanaf fase 6 verschil merken. Zo ver kom je nu nog niet'],
  ] satisfies [Forecast, string][])('says it in one sentence', (one, text) => {
    expect(said(one)).toBe(text);
  });

  /** An attempt of four equal phases, with one tick of its own per number. */
  const log = (won: boolean, reserve: readonly number[], shortage: readonly number[] = []): AttemptLog => ({
    result: { won, reached: won ? 1 : reserve.length / 20, reserveLeft: won ? reserve.at(-1)! : 0, lastPhase: Math.floor((reserve.length - 1) / 5) },
    stockCap: [9, 9, 9, 9],
    ticks: reserve.map((left, tick) => ({
      tick, phase: Math.floor(tick / 5), demand: [1, 1, 1, 1], parts: [], stock: [0, 0, 0, 0], shortage: [shortage[tick] ?? 0, 0, 0, 0], overflow: [0, 0, 0, 0], reserve: left, events: [],
    })),
  });
  const compare = (before: AttemptLog, after: AttemptLog, won = false) => {
    const [now, next] = [{ loadout: { effects: [] } }, { loadout: { effects: [] } }] as unknown as [AttemptInput, AttemptInput];
    return forecast({ runWithLog: (input) => (input === now ? before : input === next ? after : log(true, Array(20).fill(1))) }, now, next, won);
  };
  const lost = (ticks: number, spare = 0.2) => log(false, [...Array<number>(ticks - 1).fill(spare), 0]);
  it('tells what is better when it stops at the same tick', () => {
    expect(compare(lost(8), lost(8, 0.3))).toMatchObject({ change: 'halt' });
    expect(compare(log(false, [0.5, 0], [2, 1]), log(false, [0.5, 0], [1, 1]))).toEqual({ change: 'shortage', force: 'strength', mood: 'better' });
    expect(compare(lost(8), lost(8))).toEqual({ change: 'none' });
  });
  it('never gives a first win away, and is exact after it', () => {
    const winner = log(true, Array(20).fill(0.4));
    const almost = lost(19);
    expect(compare(lost(8), winner)).toEqual(compare(lost(8), almost));
    expect(compare(almost, winner)).toEqual({ change: 'nearly', mood: 'better' });
    expect(compare(winner, lost(8))).toEqual({ change: 'far' });
    expect(compare(almost, winner, true)).toEqual({ change: 'wins' });
  });
  it('sees an effect that only comes after the point where it stops', () => {
    const challenge = bosses[1]!;
    const build = (effects: LoadoutEffect[]): AttemptInput => ({ challenge, loadout: { parts: ['diesel', 'cook', 'swimmer', 'sleeper'], effects, orders: [] } });
    const late: LoadoutEffect = { source: { from: 'heart' }, strength: 1, effect: { kind: 'stat', stat: 'output', op: 'percent', value: 0.5, when: { phase: 'last' } } };
    expect(forecast(engine, build([]), build([late]), false)).toEqual({ change: 'later', phase: challenge.phases.length - 1 });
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
  it('knows an order for a part on the bench', () => {
    expect(benched({ when: { if: 'partTired', part: 'smith' }, then: { do: 'save' } }, row)).toBe('smith');
    expect(benched({ when: { if: 'partTired' }, then: { do: 'rest', part: 'diesel' } }, row)).toBeUndefined();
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

it('says from which phase a rule holds', () => {
  const [tennis, wall] = bosses;
  expect(spanOf(tennis!, tennis!.traits[0]!)).toBeUndefined();
  expect(spanOf(wall!, wall!.traits[0]!)).toEqual({ when: 'during', phase: 6 });
  const { params, trait } = wall!.traits[0]! as Extract<Trait, { trait: 'linksOff' }>;
  expect(spanOf(wall!, { trait, params, from: 0.75 })).toEqual({ when: 'from', phase: 7 });
  expect(spanOf(wall!, { trait, params, until: 0.5 })).toEqual({ when: 'through', phase: 4 });
  expect(spanOf(wall!, { trait, params, until: 0.45 })).toEqual({ when: 'into', phase: 4 });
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

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { SaveState } from '../contracts/index.ts';
import { save as example } from '../../tests/contracts/examples.ts';
import { afterRulesChange, createManualDaySource, createSaveStore, migrate, withMonthlyCopy } from './index.ts';

const store = (factory = new IDBFactory()) => createSaveStore({ factory, now: () => 5 });

describe('the save store', () => {
  it('has nothing for a new player', async () => {
    expect(await store().load()).toBeUndefined();
  });

  it('gives back what was saved, also after a restart', async () => {
    const factory = new IDBFactory();
    await store(factory).save(example);
    expect(await store(factory).load()).toEqual(example);
  });

  it('keeps the newest of saves that follow each other quickly', async () => {
    const one = store();
    await Promise.all([1, 2, 3].map((dustEarned) => one.save({ ...example, dustEarned })));
    expect((await one.load())?.dustEarned).toBe(3);
  });

  it('keeps the previous state when saving fails', async () => {
    const one = store();
    await one.save(example);
    const impossible = { ...example, dustEarned: (() => 1) as unknown as number };
    await expect(one.save(impossible)).rejects.toBeDefined();
    expect(await one.load()).toEqual(example);
  });

  it('exports a file that another phone can import', async () => {
    const [mine, other] = [store(), store()];
    await mine.save(example);
    const file = await mine.exportFile();
    expect(file).toMatchObject({ app: 'starboy', exportedAt: 5 });
    expect(await other.importFile(JSON.stringify(file))).toEqual({ ok: true, state: example });
    expect(await other.load()).toEqual(example);
  });

  it.each([
    ['notAStarboyFile', 'hallo'],
    ['notAStarboyFile', '{"app":"iets anders"}'],
    ['notAStarboyFile', 'null'],
    ['damaged', JSON.stringify({ app: 'starboy', state: { version: 1 } })],
    ['damaged', JSON.stringify({ app: 'starboy', state: { ...example, current: { ...example.current, parts: ['smith'] } } })],
    ['damaged', JSON.stringify({ app: 'starboy' })],
    ['fromNewerVersion', JSON.stringify({ app: 'starboy', state: { ...example, version: 99 } })],
  ])('changes nothing when a file is %s', async (problem, text) => {
    const one = store();
    await one.save(example);
    expect(await one.importFile(text)).toEqual({ ok: false, problem });
    expect(await one.load()).toEqual(example);
  });
});

describe('migrations', () => {
  const steps = {
    1: (state: Record<string, unknown>) => ({ ...state, dustEarned: (state.dustEarned as number) + 1 }),
    2: (state: Record<string, unknown>) => ({ ...state, discoveries: ['renamed'] }),
  };

  it('takes every step in order and leaves the original alone', () => {
    const before = structuredClone(example);
    const after = migrate(example, steps, 3);
    expect(after).toMatchObject({ version: 3, dustEarned: example.dustEarned + 1, discoveries: ['renamed'] });
    expect(example).toEqual(before);
  });

  it('starts at the version of the save', () => {
    expect(migrate({ ...example, version: 2 }, steps, 3).dustEarned).toBe(example.dustEarned);
  });

  it('refuses a save it has no step for', () => {
    expect(() => migrate({ ...example, version: 0 }, steps, 3)).toThrow('damaged');
  });
});

describe('upkeep', () => {
  it('gives all points back when the rules changed, and takes nothing that was earned', () => {
    const { state, changed } = afterRulesChange(example, 2);
    expect(changed).toBe(true);
    expect(state.current.stars).toEqual({});
    expect(state.current.parts).toEqual(example.current.parts);
    expect(state.builds).toEqual(example.builds);
    expect(state.pointsEarned).toEqual(example.pointsEarned);
    expect(state.challenges['tennis-player']!.milestones).toEqual([0.25]);
    expect(afterRulesChange(state, 2).changed).toBe(false);
  });

  it('keeps one copy of the build per month', () => {
    const next = withMonthlyCopy(example, '2030-02-03');
    expect(next.monthlyBuilds.map(({ month }) => month)).toEqual(['2030-01', '2030-02']);
    expect(withMonthlyCopy(next, '2030-02-20')).toBe(next);
  });
});

it('reads the days that were tapped in', async () => {
  let state: SaveState = example;
  const source = createManualDaySource(() => state, async ({ day, activities }) => {
    state = { ...state, days: { ...state.days, [day]: { activities, color: 'white' } } };
  });
  await source.record({ day: '2030-01-03', activities: ['rest'] });
  expect(await source.read('2030-01-02', '2030-01-09')).toEqual([
    { day: '2030-01-02', activities: ['together'] }, { day: '2030-01-03', activities: ['rest'] },
  ]);
});

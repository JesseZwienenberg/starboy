import { SAVE_VERSION, type ImportProblem, type SaveFile, type SaveState } from '../contracts/index.ts';

type Loose = Record<string, unknown>;

/**
 * What turns a save of version n into one of version n + 1. A save on a phone can
 * be years old, so a step is never changed after it has been published.
 */
export const MIGRATIONS: Readonly<Record<number, (state: Loose) => Loose>> = {};

export class SaveProblem extends Error {
  readonly problem: ImportProblem;
  constructor(problem: ImportProblem) {
    super(problem);
    this.problem = problem;
  }
}

const isRecord = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);

export function migrate(raw: unknown, migrations = MIGRATIONS, target: number = SAVE_VERSION): SaveState {
  if (!isRecord(raw) || !Number.isInteger(raw.version)) throw new SaveProblem('damaged');
  let state: Loose = structuredClone(raw);
  if ((state.version as number) > target) throw new SaveProblem('fromNewerVersion');
  for (let version = state.version as number; version < target; version++) {
    const step = migrations[version];
    if (!step) throw new SaveProblem('damaged');
    state = { ...step(state), version: version + 1 };
  }
  if (!isSound(state)) throw new SaveProblem('damaged');
  return state as unknown as SaveState;
}

export function readFile(text: string): SaveState {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new SaveProblem('notAStarboyFile');
  }
  if (!isRecord(file) || file.app !== 'starboy') throw new SaveProblem('notAStarboyFile');
  return migrate((file as unknown as SaveFile).state);
}

const isShare = (value: unknown) => typeof value === 'number' && value >= 0 && value <= 1;
const isDay = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isAmount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isTextList = (value: unknown) => Array.isArray(value) && value.every((one) => typeof one === 'string');

function isBuild(value: unknown): boolean {
  return isRecord(value)
    && isRecord(value.stars) && Object.values(value.stars).every((color) => typeof color === 'string')
    && isTextList(value.parts) && (value.parts as string[]).length === 4 && new Set(value.parts as string[]).size === 4
    && Array.isArray(value.orders) && value.orders.length <= 3
    && value.orders.every((order) => isRecord(order) && isRecord(order.when) && isRecord(order.then))
    && isRecord(value.partItems);
}

/** Whether every screen can rely on this. Unknown ids are fine: they are skipped where they are used. */
function isSound(state: Loose): boolean {
  const { settings } = state;
  return isAmount(state.rulesVersion) && isAmount(state.dustEarned) && isDay(state.firstDay)
    && isRecord(state.pointsEarned) && Object.values(state.pointsEarned).every(isAmount)
    && isRecord(state.days) && Object.entries(state.days).every(([day, one]) => isDay(day) && isRecord(one) && typeof one.color === 'string' && isTextList(one.activities))
    && isBuild(state.current)
    && Array.isArray(state.builds) && state.builds.every((one) => isRecord(one) && typeof one.id === 'string' && typeof one.name === 'string' && isBuild(one.build))
    && Array.isArray(state.items) && state.items.every((one) => isRecord(one) && typeof one.item === 'string' && [1, 2, 3, 4, 5].includes(one.level as number) && isRecord(one.choices))
    && Array.isArray(state.moments) && state.moments.every((one) => isRecord(one) && typeof one.id === 'string' && typeof one.title === 'string' && isDay(one.day) && typeof one.effectOf === 'string' && typeof one.shape === 'string')
    && isRecord(state.challenges) && Object.values(state.challenges).every((one) => isRecord(one) && isShare(one.best) && Array.isArray(one.milestones) && typeof one.won === 'boolean' && Array.isArray(one.hardeningsBeaten))
    && isTextList(state.discoveries) && isTextList(state.introduced)
    && Array.isArray(state.monthlyBuilds) && state.monthlyBuilds.every((one) => isRecord(one) && typeof one.month === 'string' && isBuild(one.build))
    && isRecord(settings) && ['music', 'sound', 'explanations'].every((key) => typeof settings[key] === 'boolean')
    && ['system', 'calm', 'full'].includes(settings.motion as string);
}

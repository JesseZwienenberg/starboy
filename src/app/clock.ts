import type { Clock } from '../contracts/index.ts';

const two = (value: number) => String(value).padStart(2, '0');

export const clock: Clock = {
  now: () => Date.now(),
  today() {
    const now = new Date();
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  },
};

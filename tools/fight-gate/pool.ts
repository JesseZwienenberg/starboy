/** Plays many fights on all cores. The answer never depends on timing. */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Played, Task } from './worker.ts';

const SIZE = 50;
export class Pool {
  readonly #all = Array.from({ length: availableParallelism() }, () => new Worker(new URL('./worker.ts', import.meta.url)));
  readonly #idle = [...this.#all];
  readonly #waiting: (() => void)[] = [];

  async play(task: Task): Promise<Played[]> {
    const parts = Array.from({ length: Math.ceil(task.count / SIZE) }, (_, i) =>
      ({ ...task, from: task.from + i * SIZE, count: Math.min(SIZE, task.count - i * SIZE) }));
    return (await Promise.all(parts.map((part) => this.#one(part)))).flat();
  }
  async #one(task: Task): Promise<Played[]> {
    while (this.#idle.length === 0) await new Promise<void>((resolve) => this.#waiting.push(resolve));
    const worker = this.#idle.pop()!;
    try {
      return await new Promise((resolve, reject) => {
        const failed = (error: Error): void => { worker.off('message', done); reject(error); };
        const done = (played: Played[]): void => { worker.off('error', failed); resolve(played); };
        worker.once('message', done);
        worker.once('error', failed);
        worker.postMessage(task);
      });
    } finally {
      this.#idle.push(worker);
      this.#waiting.shift()?.();
    }
  }
  async close(): Promise<void> { await Promise.all(this.#all.map((worker) => worker.terminate())); }
}

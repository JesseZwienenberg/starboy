/** Runs tasks on all cores. Results come back in the order asked, so a report never depends on timing. */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Task, TaskResult } from './tasks.ts';

export class Pool {
  private readonly workers: Worker[];
  private readonly idle: Worker[];
  private readonly waiting: (() => void)[] = [];

  constructor(size = availableParallelism()) {
    this.workers = Array.from({ length: size }, () => new Worker(new URL('./worker.ts', import.meta.url)));
    this.idle = [...this.workers];
  }

  async run<T extends Task>(task: T): Promise<TaskResult<T>> {
    while (this.idle.length === 0) await new Promise<void>((resolve) => this.waiting.push(resolve));
    const worker = this.idle.pop()!;
    try {
      return await new Promise((resolve, reject) => {
        const done = (result: TaskResult<T>): void => { worker.off('error', reject); resolve(result); };
        worker.once('message', done);
        worker.once('error', reject);
        worker.postMessage(task);
      });
    } finally {
      this.idle.push(worker);
      this.waiting.shift()?.();
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.terminate()));
  }
}

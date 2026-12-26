/** The slow questions about a fight, in a worker. It starts at the first question. */
import type { FightWorker } from '../../contracts/fight/index.ts';
import type { Job, Request, Response } from './perform.ts';

interface Waiting { resolve(value: never): void; reject(error: Error): void }

export function createFightWorker(): FightWorker {
  const waiting = new Map<number, Waiting>();
  let worker: Worker | undefined;
  let lastId = 0;

  const start = (): Worker => {
    const started = new Worker(new URL('./entry.ts', import.meta.url), { type: 'module' });
    started.addEventListener('message', ({ data }: MessageEvent<Response>) => {
      const asked = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.ok) asked?.resolve(data.value as never);
      else asked?.reject(new Error(data.message));
    });
    started.addEventListener('error', (event) => {
      // The next question starts a new one.
      if (worker === started) worker = undefined;
      started.terminate();
      for (const asked of waiting.values()) asked.reject(new Error(event.message || 'The worker stopped'));
      waiting.clear();
    });
    return started;
  };
  const ask = <T>(job: Job): Promise<T> => new Promise<T>((resolve, reject) => {
    const id = ++lastId;
    waiting.set(id, { resolve, reject });
    worker ??= start();
    worker.postMessage({ id, job } satisfies Request);
  });

  return {
    report: (input, commands) => ask({ do: 'report', input, commands }),
    playMany: (inputs, style) => ask({ do: 'playMany', inputs, style }),
  };
}

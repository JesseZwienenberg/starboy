import type { SaveFile, SaveState, SaveStore } from '../contracts/index.ts';
import { migrate, readFile, SaveProblem } from './migrate.ts';

const STORE = 'save';
const CURRENT = 'current';
/** The last save that could be read, from before it was migrated. */
const BEFORE = 'before-migration';

const settled = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export interface StoreOptions {
  name?: string;
  now?(): number;
  /** Tests bring their own. */
  factory?: IDBFactory;
}

export function createSaveStore({ name = 'starboy', now = Date.now, factory = indexedDB }: StoreOptions = {}): SaveStore {
  let opening: Promise<IDBDatabase> | undefined;
  const open = () => opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const database = request.result;
      const forget = () => {
        opening = undefined;
      };
      database.onclose = forget;
      database.onversionchange = () => {
        database.close();
        forget();
      };
      resolve(database);
    };
    request.onerror = () => {
      opening = undefined;
      reject(request.error);
    };
  });

  const read = async (key: string): Promise<unknown> => {
    const database = await open();
    return settled(database.transaction(STORE).objectStore(STORE).get(key));
  };
  /** One transaction: either all of it is written or nothing. */
  const write = async (entries: Record<string, unknown>) => {
    const database = await open();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite', { durability: 'strict' });
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      try {
        for (const [key, value] of Object.entries(entries)) transaction.objectStore(STORE).put(value, key);
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  };
  // Saves go one after another, so an older one can never land on top of a newer one.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const result = last.then(work, work);
    last = result.catch(() => undefined);
    return result;
  };

  const load = async (): Promise<SaveState | undefined> => {
    const raw = await read(CURRENT);
    if (raw === undefined) return undefined;
    const state = migrate(raw);
    if (state.version !== (raw as SaveState).version) await write({ [BEFORE]: raw, [CURRENT]: state });
    return state;
  };

  return {
    load: () => inTurn(load),
    save: (state) => inTurn(() => write({ [CURRENT]: state })),
    async exportFile(): Promise<SaveFile> {
      const state = await inTurn(load);
      if (!state) throw new Error('There is nothing to export yet');
      return { app: 'starboy', exportedAt: now(), state };
    },
    async importFile(text) {
      let state: SaveState;
      try {
        state = readFile(text);
      } catch (error) {
        if (error instanceof SaveProblem) return { ok: false, problem: error.problem };
        throw error;
      }
      await inTurn(() => write({ [CURRENT]: state }));
      return { ok: true, state };
    },
  };
}

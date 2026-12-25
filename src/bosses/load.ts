import { decodeModel, type BossModel } from './model-format.ts';

const loading = new Map<string, Promise<BossModel>>();

/** Fetches a model the first time it is asked for. After a failure the next call tries again. */
export function loadBossModel(name: string): Promise<BossModel> {
  const known = loading.get(name);
  if (known) return known;
  const fresh = fetch(`${import.meta.env.BASE_URL}models/${name}.bin`).then(async (response) => {
    if (!response.ok) throw new Error(`Model ${name}: ${response.status}`);
    return decodeModel(await response.arrayBuffer());
  });
  loading.set(name, fresh);
  fresh.catch(() => loading.delete(name));
  return fresh;
}

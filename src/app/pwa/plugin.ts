import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Writes `sw.js` with the name and hash of every file in the build, but for those in `without`. */
export function offline({ without = [] }: { without?: readonly string[] } = {}): Plugin {
  return {
    name: 'starboy-offline',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) return;
      const files: Record<string, string> = {};
      for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
        const full = join(entry.parentPath, entry.name);
        if (!entry.isFile() || entry.name === 'sw.js') continue;
        const path = full.slice(dir.length + 1).split(sep).join('/');
        if (without.includes(path)) continue;
        files[path] = createHash('sha256').update(readFileSync(full)).digest('hex').slice(0, 16);
      }
      const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
      const template = readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8');
      writeFileSync(join(dir, 'sw.js'), template.replace('__FILES__', () => JSON.stringify(sorted)));
    },
  };
}

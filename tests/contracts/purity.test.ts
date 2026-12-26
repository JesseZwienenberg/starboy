/** Guards the fixed rules for code whose outcome must be the same on every device. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');

function sources(folder: string): { file: string; code: string }[] {
  const path = join(root, folder);
  if (!existsSync(path)) return [];
  return readdirSync(path, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => ({
      file: relative(root, join(path, file)),
      code: readFileSync(join(path, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''),
    }));
}

/** The names of files whose code matches. */
const offenders = (folder: string, pattern: RegExp) =>
  sources(folder).filter(({ code }) => pattern.test(code)).map(({ file }) => file);

/** Exact by definition, unlike `Math.pow` or `Math.sin`, which may differ in the last digit. */
const INEXACT_MATH = /\bMath\s*(?:\.\s*(?!(?:sqrt|min|max|abs|floor|ceil|trunc|sign|imul)\b)\w+|\[)|\*\*/;

/** `src/fight` is the new engine; it may not exist yet. */
describe.each(['src/engine', 'src/fight'])('%s', (folder) => {
  it('uses only arithmetic that is exact everywhere', () => {
    expect(offenders(folder, INEXACT_MATH)).toEqual([]);
  });

  it('knows no time, chance or locale', () => {
    expect(offenders(folder, /\bDate\b|\bperformance\b|\bcrypto\b|\btoLocale|\blocaleCompare\b|\bIntl\b/)).toEqual([]);
  });

  it('imports nothing but itself and the pure contracts', () => {
    const outside = sources(folder).flatMap(({ file, code }) =>
      [...code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)]
        .map((match) => match[1] ?? '')
        .filter((from) => !from.startsWith('.') || from.endsWith('/view.ts') ||
          !/^src\/(engine|fight|contracts)\//.test(relative(root, join(root, file, '..', from))))
        .map((from) => `${file}: ${from}`));
    expect(outside).toEqual([]);
  });
});

describe('the guard itself', () => {
  it('sees the difference between exact and inexact', () => {
    expect(INEXACT_MATH.test('Math.sqrt(x) + Math.max(a, b)')).toBe(false);
    for (const code of ['Math.pow(a, 2)', 'a ** 2', 'Math.random()', 'Math.sin(x)', "Math['pow']"]) {
      expect(INEXACT_MATH.test(code), code).toBe(true);
    }
  });
});

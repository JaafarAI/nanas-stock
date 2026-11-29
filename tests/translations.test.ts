/**
 * Checks the English and Dutch texts against each other and against the
 * code. TypeScript already checks that both files have the same keys; these
 * tests catch what it can't see.
 */
import * as fs from 'fs';
import * as path from 'path';

import { en } from '@/i18n/en';
import { nl } from '@/i18n/nl';

type Texts = { [key: string]: string | Texts };

/** { a: { b: 'x' } } → [['a.b', 'x']] */
function flatten(texts: Texts, prefix = ''): [string, string][] {
  return Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${prefix}${key}`, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}

const english = new Map(flatten(en));
const dutch = new Map(flatten(nl));

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();
}

describe('translations', () => {
  it('English and Dutch have exactly the same texts', () => {
    expect([...dutch.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('use the same {{placeholders}} in both languages', () => {
    const mismatches = [...english].filter(([key, text]) => {
      const other = dutch.get(key) ?? '';
      // A plural "_one" form may leave out {{count}} ("Het product…").
      const ignoreCount = (names: string[]) => (key.endsWith('_one') ? names.filter((n) => n !== 'count') : names);
      return ignoreCount(placeholders(text)).join() !== ignoreCount(placeholders(other)).join();
    });
    expect(mismatches.map(([key]) => key)).toEqual([]);
  });

  it('have no empty texts', () => {
    const empty = [...english, ...dutch].filter(([, text]) => text.trim() === '');
    expect(empty.map(([key]) => key)).toEqual([]);
  });

  it('have both plural forms (_one and _other) wherever there is one', () => {
    const keys = [...english.keys()];
    const missing = keys
      .filter((key) => key.endsWith('_one') || key.endsWith('_other'))
      .map((key) => key.replace(/_(one|other)$/, ''))
      .filter((base) => !keys.includes(`${base}_one`) || !keys.includes(`${base}_other`));
    expect(missing).toEqual([]);
  });

  it('are all used somewhere in the app (no forgotten leftovers)', () => {
    const sourceText = readSourceFiles(path.join(__dirname, '..', 'src'));
    // t('home.title') or t(`units.${unit}`) → 'home.title' / 'units.'
    const usedKeys = new Set([...sourceText.matchAll(/\bt\(\s*['`]([\w.]+)/g)].map((match) => match[1]));
    const usedPrefixes = [...usedKeys].filter((key) => key.endsWith('.'));

    const unused = [...english.keys()]
      .map((key) => key.replace(/_(one|other)$/, ''))
      .filter((key) => !usedKeys.has(key) && !usedPrefixes.some((prefix) => key.startsWith(prefix)));
    expect([...new Set(unused)]).toEqual([]);
  });
});

function readSourceFiles(directory: string): string {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .map((entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return readSourceFiles(fullPath);
      // Skip the translation files themselves (en.ts, nl.ts).
      const isTranslationFile = /[\\/]i18n[\\/](en|nl)\.ts$/.test(fullPath);
      return /\.tsx?$/.test(entry.name) && !isTranslationFile ? fs.readFileSync(fullPath, 'utf8') : '';
    })
    .join('\n');
}

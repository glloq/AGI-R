import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { MIGRATION_ORDER, SCHEMA_BASE_VERSION } from '../src/content/schema-version';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { listedUpgrades, type Conversion } from '../src/content/room-migrations';

/* Schema versions numbered when a branch merges (docs/80 MD-4, R1, R2). */

test('la version du schéma est v98 plus une par conversion listée', () => {
  expect(ROOM_SCHEMA_VERSION).toBe(SCHEMA_BASE_VERSION + MIGRATION_ORDER.length);
});

test('chaque conversion listée a son fichier, et chaque fichier est listé une fois', () => {
  const files = (existsSync('src/content/migrations') ? readdirSync('src/content/migrations') : []).filter(name => name.endsWith('.ts')).map(name => name.slice(0, -3)).sort();
  expect([...MIGRATION_ORDER].sort()).toEqual(files);
  expect(new Set(MIGRATION_ORDER).size).toBe(MIGRATION_ORDER.length);
  for (const id of MIGRATION_ORDER) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test('une conversion convertit quelque chose (un champ optionnel ne monte pas la version)', () => {
  for (const id of MIGRATION_ORDER) {
    const body = readFileSync(`src/content/migrations/${id}.ts`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(body, `migrations/${id}.ts ne fait que recopier le document`).not.toMatch(/=>\s*\(?\s*\{\s*\.\.\.\s*\w+\s*\}\s*\)?\s*;?\s*$|return\s*\{\s*\.\.\.\s*\w+\s*\}\s*;?\s*\}\s*$/);
  }
});

test('plus de marche toVnn écrite à la main après v98', () => {
  const source = readFileSync('src/content/room-migrations.ts', 'utf8');
  const steps = [...source.matchAll(/function toV(\d+)\(/g)].map(match => Number(match[1]));
  expect(Math.max(...steps)).toBe(SCHEMA_BASE_VERSION);
});

test('les conversions prennent leur numéro dans l’ordre de la liste, pas dans leur branche', () => {
  const conversions: Record<string, Conversion> = {
    './migrations/renomme-a.ts': document => {
      const { a, ...rest } = document;
      return { ...rest, b: a };
    },
    './migrations/double-b.ts': document => ({ ...document, b: Number(document.b) * 2, schemaVersion: 4242 }),
  };
  const steps = listedUpgrades(['renomme-a', 'double-b'], conversions, 98);
  const first = steps[0]!({ schemaVersion: 98, a: 3 });
  expect(first).toEqual({ schemaVersion: 99, b: 3 });
  expect(steps[1]!(first)).toEqual({ schemaVersion: 100, b: 6 });
  expect(() => listedUpgrades(['absente'], conversions, 98)).toThrow(/absente/);
});

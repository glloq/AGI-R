import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, test } from 'vitest';
import { TOOL_GROUPS } from '../src/apps/route-tool';
import { DIALOGUE_NODE_WORDS } from '../src/content/dialogues';
import { offeredCapabilityIds } from '../src/content/level-settings';
import { REACTION_LIMITS } from '../src/content/reactions';
import { ports, ROOM_LIMITS } from '../src/content/room';

/**
 * The reference pages say what the Lab and the engine do today (docs/README.md). A thing added to a
 * registry without its line, a dead link or a number nobody can find fail here, not months later.
 */
const read = (file: string) => readFileSync(file, 'utf8');
const files = (folder: string, extensions: RegExp): string[] => readdirSync(folder, { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? files(join(folder, entry.name), extensions) : extensions.test(entry.name) ? [join(folder, entry.name)] : []);

const missing = (page: string, names: readonly string[]) => {
  const text = read(page);
  return names.filter(name => !text.includes(name));
};
const quoted = (names: readonly string[]) => names.map(name => `\`${name}\``);
/** The ids of a union of the reactions' schema, read from its source: the unions are not exported. */
const literals = (key: 'on' | 'do') => [...new Set([...read('src/content/reactions.ts').matchAll(new RegExp(`\\b${key}: z\\.(?:literal|enum)\\((\\[[^\\]]*\\]|'[^']+')`, 'g'))]
  .flatMap(([, value]) => [...value!.matchAll(/'([^']+)'/g)].map(([, id]) => id!)))];

describe('les inventaires de la documentation sont complets', () => {
  test('chaque mécanisme a sa ligne dans docs/10-mecanismes.md', () => {
    expect(missing('docs/10-mecanismes.md', quoted(Object.keys(ports)))).toEqual([]);
  });
  test('chaque déclencheur, action et nœud de dialogue est dans docs/reference/logique.md', () => {
    expect(literals('on').length).toBeGreaterThan(20);
    expect(literals('do').length).toBeGreaterThan(35);
    expect(missing('docs/reference/logique.md', quoted([...literals('on'), ...literals('do'), ...Object.keys(DIALOGUE_NODE_WORDS)]))).toEqual([]);
  });
  test('chaque ordre donné à une animation aussi', () => {
    const commands = /const clipCommands = \[([^\]]+)\]/.exec(read('src/content/reactions.ts'))![1]!;
    expect(missing('docs/reference/logique.md', quoted([...commands.matchAll(/'([^']+)'/g)].map(([, id]) => id!)))).toEqual([]);
  });
  test('chaque outil de Construire est dans docs/reference/lab.md', () => {
    expect(missing('docs/reference/lab.md', TOOL_GROUPS.flatMap(group => [group.label, ...group.tools.map(tool => tool.name)]))).toEqual([]);
  });
  test('chaque capacité de R-01 est dans docs/reference/robot.md', () => {
    expect(missing('docs/reference/robot.md', quoted(offeredCapabilityIds))).toEqual([]);
  });
  test('les limites écrites sont celles du code', () => {
    expect(missing('docs/reference/capacites.md', [
      `| Objets | ${ROOM_LIMITS.entities} |`, `| Liens directs | ${ROOM_LIMITS.links} |`,
      `| Réactions / mémoires | ${REACTION_LIMITS.reactions} / ${REACTION_LIMITS.memories} |`,
    ])).toEqual([]);
  });
});

describe('la documentation se tient', () => {
  const pages = [...files('docs', /\.md$/), 'README.md', 'AGENTS.md'];

  test('aucun lien vers un fichier absent', () => {
    const dead = pages.flatMap(page => [...read(page).replace(/`[^`\n]*`/g, '').matchAll(/\]\((?!https?:|mailto:|#)([^)\s#]+)(?:#[^)\s]*)?\)/g)]
      .filter(([, target]) => !existsSync(normalize(join(dirname(page), decodeURI(target!)))))
      .map(([, target]) => `${page} → ${target}`));
    expect(dead).toEqual([]);
  });

  test('chaque « docs/NN » cité dans le code existe, ou est expliqué dans docs/HISTORIQUE.md', () => {
    const numbered = (folder: string) => readdirSync(folder).flatMap(name => /^(\d+)-.*\.md$/.exec(name)?.[1] ?? []);
    const known = new Set([
      ...numbered('docs').map(number => `docs/${number}`), ...numbered('docs/engine').map(number => `docs/engine/${number}`),
      ...[...read('docs/HISTORIQUE.md').matchAll(/^\| docs\/(\d+) \|/gm)].map(([, number]) => `docs/${number}`),
      ...[...read('docs/HISTORIQUE.md').matchAll(/^\| (\d+)-[^|/]* \|/gm)].map(([, number]) => `docs/engine/${number}`),
    ]);
    const lost = [...files('src', /\.(ts|css)$/), ...files('tests', /\.ts$/), ...files('tools', /\.(ts|mjs|md)$/)]
      .flatMap(file => [...read(file).matchAll(/\bdocs\/(?:engine\/)?\d{2,3}(?!\d)/g)].map(([cited]) => cited).filter(cited => !known.has(cited)).map(cited => `${file} : ${cited}`));
    expect([...new Set(lost)]).toEqual([]);
  });

  test('chaque document de docs/ est atteint depuis docs/README.md, chaque ADR depuis son index', () => {
    const index = read('docs/README.md');
    expect(readdirSync('docs').filter(name => name.endsWith('.md') && name !== 'README.md' && !index.includes(`(${name})`))).toEqual([]);
    const adr = read('docs/adr/README.md');
    expect(readdirSync('docs/adr').filter(name => /^\d/.test(name) && !adr.includes(`(${name})`))).toEqual([]);
  });
});

// Real import graph of `src/` (docs/engine/01-audit-structurel.md): modules, static / dynamic /
// type-only edges, cycles, fan-in and fan-out, the graph between folders and the modules each
// entry point reaches without a dynamic import. Read from the source files, not from the docs.
//
//   node tools/engine-audit/import-graph.mjs            → writes docs/engine/data/import-graph.{json,md} (git-ignored, docs/80 R4)
//   node tools/engine-audit/import-graph.mjs --check    → exits 1 on a layering violation or a cycle
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = join(root, 'src');

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.ts$/.test(name) && !/\.d\.ts$/.test(name) ? [path] : [];
  });
}

const files = walk(src);
const known = new Set(files);
const id = path => relative(src, path).replaceAll('\\', '/');

function resolveImport(from, spec) {
  if (!spec.startsWith('.')) return undefined;
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, join(base, 'index.ts')]) if (known.has(candidate)) return candidate;
  return undefined;
}

/** Imports of one file: `kind` is static, type (erased at build) or dynamic (`import()`). */
function imports(path) {
  const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const found = [];
  const add = (spec, kind) => {
    const target = resolveImport(path, spec);
    if (target) found.push({ to: target, kind });
    else if (!spec.startsWith('.')) found.push({ external: spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/'), spec, kind });
  };
  for (const match of text.matchAll(/(?:^|\n)\s*(import|export)\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
    // `import { type A, type B }` is erased too when every binding is a type.
    const names = match[3].trim();
    const allTypes = /^\{[^}]*\}$/.test(names) && names.slice(1, -1).split(',').map(part => part.trim()).filter(Boolean).every(part => part.startsWith('type '));
    add(match[4], match[2] || allTypes ? 'type' : 'static');
  }
  for (const match of text.matchAll(/(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g)) add(match[1], 'static');
  for (const match of text.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    // `typeof import('…')` and `ReturnType<typeof import('…')>` are types.
    const before = text.slice(Math.max(0, match.index - 8), match.index);
    add(match[1], /typeof\s*$/.test(before) ? 'type' : 'dynamic');
  }
  return found;
}

const graph = new Map(files.map(path => [path, imports(path)]));
const folderOf = path => {
  const parts = id(path).split('/');
  return parts.length === 1 ? '(racine)' : parts[0];
};

// Cycles: strongly connected components of the static (runtime, non-type) edges.
function cycles() {
  let index = 0;
  const stack = [];
  const state = new Map();
  const found = [];
  const visit = node => {
    const entry = { index, low: index, on: true };
    index++;
    state.set(node, entry);
    stack.push(node);
    for (const edge of graph.get(node)) {
      if (!edge.to || edge.kind !== 'static') continue;
      const next = state.get(edge.to);
      if (!next) {
        visit(edge.to);
        entry.low = Math.min(entry.low, state.get(edge.to).low);
      } else if (next.on) entry.low = Math.min(entry.low, next.index);
    }
    if (entry.low === entry.index) {
      const component = [];
      for (;;) {
        const member = stack.pop();
        state.get(member).on = false;
        component.push(member);
        if (member === node) break;
      }
      if (component.length > 1) found.push(component.map(id).sort());
    }
  };
  for (const node of files) if (!state.has(node)) visit(node);
  return found;
}

/** Modules reached from `entry` through static imports only (what one chunk group must download). */
function reach(entry) {
  const seen = new Set([entry]);
  const queue = [entry];
  while (queue.length) {
    for (const edge of graph.get(queue.pop())) {
      if (edge.to && edge.kind === 'static' && !seen.has(edge.to)) {
        seen.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return seen;
}

const lines = path => readFileSync(path, 'utf8').split('\n').length;
const fanIn = new Map(files.map(path => [path, 0]));
for (const edges of graph.values()) for (const edge of edges) if (edge.to && edge.kind !== 'type') fanIn.set(edge.to, fanIn.get(edge.to) + 1);

const folders = [...new Set(files.map(folderOf))].sort();
const folderEdges = new Map();
for (const [from, edges] of graph) {
  for (const edge of edges) {
    if (!edge.to) continue;
    const a = folderOf(from);
    const b = folderOf(edge.to);
    if (a === b) continue;
    const key = `${a}>${b}`;
    const entry = folderEdges.get(key) ?? { from: a, to: b, static: 0, type: 0, dynamic: 0 };
    entry[edge.kind]++;
    folderEdges.set(key, entry);
  }
}

/**
 * Layers of docs/02-architecture.md as the code holds them: a folder may only import (at run time)
 * the folders listed for it. Type-only imports are checked too, except where a port is typed by
 * its adapter (none today).
 */
const ALLOWED = {
  core: [],
  // Browser services at the leaves, shared by boot and audio without importing either.
  platform: [],
  // Editable geometry of the Meshs atelier (docs/53): pure arithmetic, no dependency.
  geometry: [],
  content: ['core', 'geometry'],
  runtime: ['core', 'content'],
  audio: ['content', 'runtime'],
  loading: ['core', 'content'],
  rendering: ['core', 'content', 'runtime', 'loading', 'geometry'],
  apps: ['core', 'content', 'runtime', 'audio', 'loading', 'rendering', 'geometry'],
  '(racine)': ['loading', 'apps'],
};
// `loading` reaches the WebP encoder only from its Lab worker (ADR 0099), never from the Player.
const EXTERNAL = {
  core: [], platform: [], geometry: [], content: ['zod'], runtime: ['zod'], audio: [], loading: ['zod', '@jsquash/webp'],
  rendering: ['three'], apps: ['three', 'zod'], '(racine)': [],
};
const violations = [];
for (const [from, edges] of graph) {
  const folder = folderOf(from);
  for (const edge of edges) {
    if (edge.to) {
      const target = folderOf(edge.to);
      // Only these two dependency-free browser services cross the loading/audio boundary.
      // Do not open a general platform dependency to either layer.
      const bootAudioPort = (folder === 'loading' || folder === 'audio') && target === 'platform'
        && ['platform/audio-context.ts', 'platform/audio-volume.ts'].includes(id(edge.to));
      if (target !== folder && !bootAudioPort && !(ALLOWED[folder] ?? []).includes(target)) violations.push(`${id(from)} → ${id(edge.to)} (${edge.kind})`);
    } else if (edge.kind !== 'type' && !(EXTERNAL[folder] ?? []).includes(edge.external)) violations.push(`${id(from)} → ${edge.spec} (${edge.kind})`);
  }
}

const entries = { game: 'game.ts', player: 'apps/play.ts', lab: 'apps/lab.ts', studio2d: 'apps/studio.ts', benchmark: 'apps/benchmark.ts', session: 'apps/session.ts', boot: 'main.ts' };
const reachOf = Object.fromEntries(Object.entries(entries).map(([name, file]) => {
  const set = reach(join(src, file));
  const three = [...set].some(path => graph.get(path).some(edge => edge.external === 'three' && edge.kind === 'static'));
  return [name, { modules: set.size, lines: [...set].reduce((sum, path) => sum + lines(path), 0), three, files: [...set].map(id).sort() }];
}));

/** Modules reached from `entry` through static and dynamic imports (everything it may ever load). */
function reachAll(entry) {
  const seen = new Set([entry]);
  const queue = [entry];
  while (queue.length) {
    for (const edge of graph.get(queue.pop())) {
      if (edge.to && edge.kind !== 'type' && !seen.has(edge.to)) {
        seen.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return seen;
}

/**
 * Editor-only code (docs/53 § 18): the Player plays published models and never loads the atelier
 * Meshs, its editable geometry nor its history, even lazily. The Lab loads it only on demand.
 * Exception (ADR 0144, lot FP-1): the parametric forms of a room are built lazily from the pure
 * generators `primitives`, `mesh`, `compile` and `triangulate`; the editing operations stay out.
 */
const EDITOR_ONLY = [/^apps\/mesh-editor\//, /^geometry\/(?!(primitives|platform|stair-rail|mesh|compile|triangulate)\.ts$)/, /^content\/mesh-asset/, /^rendering\/mesh-asset\//, /^loading\/mesh-asset-store\.ts$/, /^core\/history\.ts$/];
const editorOnly = file => EDITOR_ONLY.some(pattern => pattern.test(file));
for (const file of [...reachAll(join(src, entries.player))].map(id).filter(editorOnly)) violations.push(`Player → ${file} (code d’édition)`);
for (const file of reachOf.lab.files.filter(file => /^apps\/mesh-editor\//.test(file))) violations.push(`Lab (statique) → ${file} (l’atelier Meshs se charge à la demande)`);

const report = {
  generated: 'tools/engine-audit/import-graph.mjs',
  modules: files.length,
  lines: files.reduce((sum, path) => sum + lines(path), 0),
  edges: {
    static: [...graph.values()].flat().filter(edge => edge.to && edge.kind === 'static').length,
    type: [...graph.values()].flat().filter(edge => edge.to && edge.kind === 'type').length,
    dynamic: [...graph.values()].flat().filter(edge => edge.to && edge.kind === 'dynamic').length,
  },
  folders: folders.map(folder => {
    const own = files.filter(path => folderOf(path) === folder);
    return { folder, modules: own.length, lines: own.reduce((sum, path) => sum + lines(path), 0) };
  }),
  folderEdges: [...folderEdges.values()].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)),
  cycles: cycles(),
  violations,
  largest: files.map(path => ({ file: id(path), lines: lines(path), fanOut: graph.get(path).filter(edge => edge.to && edge.kind !== 'type').length, fanIn: fanIn.get(path) }))
    .sort((a, b) => b.lines - a.lines).slice(0, 25),
  mostImported: files.map(path => ({ file: id(path), fanIn: fanIn.get(path) })).sort((a, b) => b.fanIn - a.fanIn).slice(0, 15),
  dynamicImports: [...graph].flatMap(([from, edges]) => edges.filter(edge => edge.to && edge.kind === 'dynamic').map(edge => `${id(from)} ⇢ ${id(edge.to)}`)).sort(),
  reach: reachOf,
  modulesList: files.map(path => ({ file: id(path), imports: graph.get(path).filter(edge => edge.to).map(edge => ({ to: id(edge.to), kind: edge.kind })) })),
};

if (process.argv.includes('--check')) {
  for (const line of report.violations) console.error(`Frontière franchie : ${line}`);
  for (const cycle of report.cycles) console.error(`Cycle d’imports : ${cycle.join(' ↔ ')}`);
  process.exit(report.violations.length || report.cycles.length ? 1 : 0);
}

const mermaid = ['```mermaid', 'flowchart LR'];
for (const { folder, modules, lines: count } of report.folders) mermaid.push(`  ${folder.replace(/[()]/g, '')}["${folder}<br/>${modules} modules · ${count} lignes"]`);
for (const edge of report.folderEdges) {
  const label = [edge.static && `${edge.static}`, edge.dynamic && `${edge.dynamic} dyn.`, edge.type && `${edge.type} types`].filter(Boolean).join(' · ');
  const arrow = edge.static ? '-->' : edge.dynamic ? '-.->' : '-.-';
  mermaid.push(`  ${edge.from.replace(/[()]/g, '')} ${arrow}|${label}| ${edge.to.replace(/[()]/g, '')}`);
}
mermaid.push('```');

const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(row => `| ${row.join(' | ')} |`)].join('\n');
const markdown = `# Graphe réel des imports de \`src/\`

Produit par \`node tools/engine-audit/import-graph.mjs\` à partir des fichiers source (pas de la documentation). Ne pas modifier à la main.

- ${report.modules} modules TypeScript, ${report.lines} lignes.
- Arêtes entre modules : ${report.edges.static} statiques, ${report.edges.dynamic} dynamiques (\`import()\`), ${report.edges.type} de types seuls (effacées au build).
- Cycles d’imports statiques : **${report.cycles.length}**${report.cycles.length ? ' (liste plus bas)' : ''}.
- Frontières de couches franchies : **${report.violations.length}**.

## Dossiers

${mermaid.join('\n')}

Flèche pleine : imports statiques ; pointillée : seulement dynamiques ou de types.

${table(['De', 'Vers', 'Statiques', 'Dynamiques', 'Types'], report.folderEdges.map(edge => [edge.from, edge.to, edge.static, edge.dynamic, edge.type]))}

## Ce que chaque entrée atteint sans import dynamique

${table(['Entrée', 'Fichier', 'Modules', 'Lignes', 'Atteint three'], Object.entries(entries).map(([name, file]) => [name, `\`${file}\``, reachOf[name].modules, reachOf[name].lines, reachOf[name].three ? 'oui' : 'non']))}

## Modules les plus gros

${table(['Fichier', 'Lignes', 'Imports sortants', 'Importé par'], report.largest.map(item => [`\`${item.file}\``, item.lines, item.fanOut, item.fanIn]))}

## Modules les plus importés

${table(['Fichier', 'Importé par'], report.mostImported.map(item => [`\`${item.file}\``, item.fanIn]))}

## Cycles

${report.cycles.length ? report.cycles.map(cycle => `- ${cycle.map(file => `\`${file}\``).join(' ↔ ')}`).join('\n') : 'Aucun.'}

## Frontières franchies

${report.violations.length ? report.violations.map(line => `- ${line}`).join('\n') : 'Aucune.'}

## Imports dynamiques (${report.dynamicImports.length})

${report.dynamicImports.map(line => `- \`${line}\``).join('\n')}
`;

const out = join(root, 'docs/engine/data');
if (!existsSync(out)) mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'import-graph.json'), JSON.stringify(report, null, 1) + '\n');
writeFileSync(join(out, 'import-graph.md'), markdown);
console.log(`${report.modules} modules, ${report.edges.static} imports statiques, ${report.cycles.length} cycle(s), ${report.violations.length} frontière(s) franchie(s).`);

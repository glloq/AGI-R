/**
 * The game's styles without those of the Lab (lot OPTIM-7, docs/153). `src/style.css` dresses the
 * game, the Studio and the Lab; half of it names classes only the Studio writes. The build of the
 * game leaves out the rules that name a class, an id or a `data-` attribute no module of the game
 * can write. In doubt a rule stays: a word found anywhere in these modules, comments included, or
 * begun by a template (`focus-${kind}`, or `'focus-' + kind`), counts as written.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

/** The text of every module the game may load, from its entry, `import()` included; and of its page. */
export function gameSources(root: string) {
  const seen = new Set<string>();
  const queue = [join(root, 'src/game.ts')];
  let text = readFileSync(join(root, 'index.html'), 'utf8');
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const code = readFileSync(file, 'utf8');
    text += `\n${code}`;
    for (const [, path] of code.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const base = join(dirname(file), path!);
      const found = [base, `${base}.ts`, `${base}.js`, join(base, 'index.ts')].find(candidate => /\.(ts|js)$/.test(candidate) && existsSync(candidate));
      if (found) queue.push(found);
    }
  }
  return text;
}

/** Splits at `separator`, outside parentheses, brackets and strings. */
function split(text: string, separator: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === separator && !depth) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  return [...parts, text.slice(start)];
}

export function cssForGame(css: string, sources: string) {
  const words = new Set(sources.match(/[\w-]+/g));
  // `row-${id}` and 'row-' + id: every class that starts so may be written.
  const starts = [...new Set([...sources.matchAll(/([a-zA-Z][\w-]*-)(?:\$\{|['"`]\s*\+)/g)].map(match => match[1]!))];
  const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
  const written = (name: string) => words.has(name) || (name.startsWith('data-') && words.has(camel(name.slice(5)))) || starts.some(start => name.startsWith(start));
  const selector = (text: string) => {
    // What `:not(…)`, `:is(…)`, `:where(…)` and `:has(…)` hold may be absent or a choice: never a reason to drop.
    let bare = text.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '');
    for (let before = ''; before !== bare;) { before = bare; bare = bare.replace(/\([^()]*\)/g, ''); }
    return [...bare.matchAll(/(?:[.#]|\[\s*(?=data-))([a-zA-Z][\w-]*)/g)].every(match => written(match[1]!));
  };
  const rules = (text: string): string => {
    let out = '';
    let start = 0;
    let depth = 0;
    let open = 0;
    let quote = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i]!;
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === '{') { if (!depth++) open = i; }
      else if (c === '}' && !--depth) {
        const head = text.slice(start, open).trim();
        const body = text.slice(open + 1, i);
        start = i + 1;
        if (/^@(media|supports|container|layer)\b/.test(head)) {
          const kept = rules(body);
          if (kept) out += `${head}{${kept}}\n`;
        } else if (head.startsWith('@')) out += `${head}{${body}}\n`;
        else {
          const kept = split(head, ',').filter(selector);
          if (kept.length) out += `${kept.join(',')}{${body}}\n`;
        }
      } else if (c === ';' && !depth) { out += `${text.slice(start, i + 1).trim()}\n`; start = i + 1; }
    }
    return out;
  };
  return rules(css.replace(/\/\*[\s\S]*?\*\//g, ''));
}

/** Vite plugin of the game's build. */
export function gameCssPlugin(root: string): Plugin {
  return {
    name: 'agi-r-game-css',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      return id.replace(/\\/g, '/').endsWith('/src/style.css') ? { code: cssForGame(code, gameSources(root)), map: null } : undefined;
    },
  };
}

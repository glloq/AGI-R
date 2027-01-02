/**
 * The game without the members only the Lab calls (lot OPTIM-10, docs/153). The view, the session and the world serve
 * both the game and the Lab: a bundler drops a function nobody imports, never a method nobody calls. The build of the
 * game leaves out the methods and accessors of our classes, and those of the object an exported function returns, whose
 * name no module of the game reads; then those only the members left out read. It also knows that its view is never the
 * editor's. In doubt a member stays: a name read anywhere on any object, Three.js included, or written in a string.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import type { Plugin } from 'vite';

/** Members called by the language or the browser, not by our code. */
const CALLED = new Set(['constructor', 'toString', 'toJSON', 'valueOf', 'then', 'next', 'return', 'throw', 'handleEvent']);
/** What says that a view is the editor's: never in the game. */
const EDITOR = [['/src/rendering/view.ts', /\bthis\.editable\b(?!\s*=[^=])/g], ['/src/apps/session.ts', /\boptions\.editable\b/g]] as const;

interface Member { readonly file: string; readonly start: number; readonly end: number; readonly name: string; readonly reads: ReadonlySet<string> }
interface Module { readonly file: string; readonly code: string; readonly members: readonly Member[]; readonly reads: ReadonlySet<string> }

const parse = (file: string, code: string) => ts.createSourceFile(file, code, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JS);
const named = (name: ts.Node | undefined) => (name && (ts.isIdentifier(name) || ts.isPrivateIdentifier(name)) ? name.text : undefined);
const method = (node: ts.Node) => ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node);
const callable = (node: ts.ObjectLiteralElementLike) => method(node) || (ts.isPropertyAssignment(node) && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)));
/** A function, or a group of functions and names (`edit: { … }`): writing it does nothing, and it is not data one could list or save. */
const inert = (node: ts.ObjectLiteralElementLike): boolean => callable(node) || (ts.isPropertyAssignment(node) && ts.isObjectLiteralExpression(node.initializer)
  && node.initializer.properties.some(callable) && node.initializer.properties.every(property => inert(property)
    || ts.isShorthandPropertyAssignment(property) || (ts.isPropertyAssignment(property) && ts.isIdentifier(property.initializer))));

/** What a module reads of any object, and its members that may be left out. */
function readModule(file: string, code: string, ours: boolean): Module {
  const source = parse(file, code);
  const members: Member[] = [];
  const own = new Set<string>();
  const visit = (node: ts.Node, reads: Set<string>) => {
    if (ts.isPropertyAccessExpression(node)) reads.add(node.name.text);
    else if (ts.isStringLiteralLike(node)) { if (/^[\w$]+$/.test(node.text)) reads.add(node.text); }
    else if (ts.isBindingElement(node)) { const name = named(node.propertyName ?? node.name); if (name) reads.add(name); }
    // `{ name }` may be the pattern of an assignment.
    else if (ts.isShorthandPropertyAssignment(node)) reads.add(node.name.text);
    const parts: readonly ts.Node[] = !ours ? []
      : ts.isClassLike(node) && !node.heritageClauses?.length ? node.members.filter(method)
        : ts.isReturnStatement(node) && node.expression && ts.isObjectLiteralExpression(node.expression) && returned(node) ? node.expression.properties.filter(property => !ts.isAccessor(property) && inert(property)) : [];
    const candidates = new Set(parts);
    const walk = (child: ts.Node) => {
      const name = candidates.has(child) ? named((child as ts.MethodDeclaration).name) : undefined;
      if (!name || CALLED.has(name)) { visit(child, reads); return; }
      const inner = new Set<string>();
      ts.forEachChild(child, part => visit(part, inner));
      members.push({ file, start: child.getStart(source), end: child.end, name, reads: inner });
    };
    if (ts.isReturnStatement(node) && parts.length) ts.forEachChild(node.expression!, walk);
    else ts.forEachChild(node, walk);
  };
  visit(source, own);
  return { file, code, members, reads: own };
}

/** Whether a `return` is that of an exported function itself. */
function returned(node: ts.ReturnStatement) {
  const body = node.parent, owner = body?.parent;
  return ts.isBlock(body) && ts.isFunctionDeclaration(owner!) && Boolean(owner.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword));
}

const known = (node: ts.Expression): boolean | undefined => node.kind === ts.SyntaxKind.FalseKeyword ? false : node.kind === ts.SyntaxKind.TrueKeyword ? true
  : ts.isParenthesizedExpression(node) ? known(node.expression) : undefined;

/** What `false` in the editor's place makes unreachable goes before the names are read: what only it calls goes too. */
const withoutDeadBranches: ts.TransformerFactory<ts.SourceFile> = context => source => {
  const { factory } = context;
  const visit = (node: ts.Node): ts.Node => {
    const next = ts.visitEachChild(node, visit, context);
    if (ts.isPrefixUnaryExpression(next) && next.operator === ts.SyntaxKind.ExclamationToken) {
      const value = known(next.operand);
      if (value !== undefined) return value ? factory.createFalse() : factory.createTrue();
    }
    if (ts.isBinaryExpression(next)) {
      const left = known(next.left), and = next.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken;
      if (left !== undefined && (and || next.operatorToken.kind === ts.SyntaxKind.BarBarToken)) return left === and ? next.right : next.left;
    }
    if (ts.isConditionalExpression(next)) {
      const value = known(next.condition);
      if (value !== undefined) return factory.createParenthesizedExpression(value ? next.whenTrue : next.whenFalse);
    }
    if (ts.isIfStatement(next)) {
      const value = known(next.expression);
      if (value !== undefined) return (value ? next.thenStatement : next.elseStatement) ?? factory.createEmptyStatement();
    }
    return next;
  };
  return ts.visitNode(source, visit) as ts.SourceFile;
};

/** A module of ours without its types, nor what is only for the editor. */
export function scriptOf(file: string, code: string) {
  if (!file.endsWith('.ts')) return code;
  const editor = EDITOR.find(([end]) => file.endsWith(end));
  return ts.transpileModule(editor ? code.replace(editor[1], 'false') : code, {
    compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, removeComments: true, useDefineForClassFields: true },
    ...(editor ? { transformers: { before: [withoutDeadBranches] } } : {}),
  }).outputText;
}

/** Every module the game may load, `import()` included, without its types: an import of a type alone brings nothing. */
export function gameScripts(root: string) {
  const modules = new Map<string, string>();
  const queue = [join(root, 'src/game.ts').replace(/\\/g, '/')];
  while (queue.length) {
    const file = queue.pop()!;
    if (modules.has(file)) continue;
    const code = scriptOf(file, readFileSync(file, 'utf8'));
    modules.set(file, code);
    for (const [, path] of code.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const base = join(dirname(file), path!).replace(/\\/g, '/');
      const found = [base, `${base}.ts`, `${base}.js`, `${base}/index.ts`].find(candidate => /\.(ts|js)$/.test(candidate) && existsSync(candidate));
      if (found) queue.push(found);
    }
  }
  return modules;
}

/** The modules of the game without the members nobody reads; `kept`: names read elsewhere (libraries). */
export function withoutLabMembers(sources: ReadonlyMap<string, string>, kept: Iterable<string> = []) {
  const modules = [...sources].map(([file, code]) => readModule(file, code, file.endsWith('.ts')));
  const read = new Set(kept);
  for (const { reads } of modules) for (const name of reads) read.add(name);
  let waiting = modules.flatMap(({ members }) => members);
  for (let found = true; found;) {
    found = false;
    waiting = waiting.filter(member => {
      if (!read.has(member.name)) return true;
      for (const name of member.reads) read.add(name);
      found = true;
      return false;
    });
  }
  const out = new Map<string, string>();
  for (const { file, code } of modules) {
    const cuts = waiting.filter(member => member.file === file).sort((a, b) => b.start - a.start);
    const editor = EDITOR.some(([end]) => file.endsWith(end));
    if (!cuts.length && !editor) continue;
    let text = code;
    for (const { start, end } of cuts) text = text.slice(0, start) + text.slice(end).replace(/^\s*,/, '');
    out.set(file, text);
  }
  return { code: out, left: waiting.map(({ file, name, start, end }) => ({ file, name, size: end - start })) };
}

/** Names Three.js reads on the objects it is given. */
function libraryReads(root: string) {
  const three = join(createRequire(join(root, 'package.json')).resolve('three'), '..');
  return ['three.core.js', 'three.module.js'].flatMap(file => [...readFileSync(join(three, file), 'utf8').matchAll(/\.([a-zA-Z_$][\w$]*)/g)].map(match => match[1]!));
}

/** Vite plugin of the game's build. */
export function labOnlyPlugin(root: string): Plugin {
  let code: ReadonlyMap<string, string> | undefined;
  return {
    name: 'agi-r-without-lab-members',
    apply: 'build',
    enforce: 'pre',
    transform(_source, id) {
      code ??= withoutLabMembers(gameScripts(root), libraryReads(root)).code;
      const found = code.get(id.replace(/\\/g, '/'));
      return found === undefined ? undefined : { code: found, map: null, moduleType: 'js' };
    },
  };
}

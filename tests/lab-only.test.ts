import { expect, it } from 'vitest';
import { gameScripts, scriptOf, withoutLabMembers } from '../tools/lab-only';

/** Lot OPTIM-10 (docs/153): the game's build leaves out the members of our classes that only the Lab calls. */
const build = (sources: Record<string, string>, kept: string[] = []) => {
  const { code, left } = withoutLabMembers(new Map(Object.entries(sources)), kept);
  return { left: left.map(({ name }) => name).sort(), text: (file: string) => code.get(file) ?? sources[file]! };
};

it('leaves out a method nobody reads, then what only it read', () => {
  const { left, text } = build({
    '/a.ts': 'export class View { constructor() {} draw() { this.lines(); } lines() {} setGizmo() { this.arrows(); } arrows() {} get size() { return 1; } }',
    '/b.ts': "import { View } from './a'; new View().draw();",
  });
  expect(left).toEqual(['arrows', 'setGizmo', 'size']);
  expect(text('/a.ts')).toMatch(/draw\(\).*lines\(\) \{\}/);
  expect(text('/a.ts')).not.toMatch(/setGizmo|arrows|size/);
});

it('keeps in doubt: a name in a string, a pattern, another library, a class that inherits', () => {
  const { left } = build({
    '/a.ts': 'export class A { byString() {} byPattern() {} byThree() {} gone() {} } export class B extends A { inherited() {} toJSON() {} }',
    '/b.ts': "const { byPattern } = a; a['byString']();",
  }, ['byThree']);
  expect(left).toEqual(['gone']);
});

it('empties the group of functions a session gives the editor, never data', () => {
  const { left, text } = build({
    '/s.ts': 'export function session() { const view = {}; return { step() {}, data: { x: 1 }, view, get live() { return 1; }, edit: { view, pick: () => 1, get at() { return 2; } }, last: 3 }; }',
    '/b.ts': 'session().step();',
  });
  expect(left).toEqual(['edit']);
  expect(text('/s.ts').replace(/\s+/g, ' ')).toContain('get live() { return 1; }, last: 3');
});

it('leaves out what an edit view alone would run, and keeps the rest of the line', () => {
  const { left, text } = build({
    '/src/rendering/view.ts': scriptOf('/src/rendering/view.ts', `import { Aids } from './marks'; export class View { constructor(readonly editable = false) { if (this.editable) { this.aids.show(); } else { this.play(); } }
      get aids() { return new Aids(); } play() {} both() { return !this.editable && this.play(); } pick() { return this.editable ? this.aids : 2; } }`),
    '/b.ts': "const view = new View(); view.both(); view.pick();",
  });
  expect(left).toEqual(['aids']);
  const view = text('/src/rendering/view.ts');
  expect(view).not.toMatch(/show|new Aids/);
  expect(view.match(/this\.play\(\)/g)).toHaveLength(2);
  expect(view).toMatch(/return \(2\);/);
});

it('takes the editor out of the real view and session, not what the game calls', () => {
  const sources = gameScripts(process.cwd());
  const view = [...sources.keys()].find(file => file.endsWith('/src/rendering/view.ts'))!;
  expect(sources.get(view)).not.toMatch(/this\.editable\b(?!\s*=[^=])/);
  const { left } = withoutLabMembers(sources);
  const names = left.filter(({ file }) => file === view).map(({ name }) => name);
  expect(names).toEqual(expect.arrayContaining(['setGizmo', 'setSelection', 'upsertEntity']));
  expect(names).toContain('aids');
  expect(names).not.toContain('draw');
  expect(left.some(({ file, name }) => file.endsWith('/src/apps/session.ts') && name === 'edit')).toBe(true);
}, 60_000);

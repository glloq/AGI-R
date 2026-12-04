import { expect, test } from 'vitest';
import { logicMechanisms } from '../src/content/asset-kit';
import { roomSchema } from '../src/content/room';
import { palette, placeBlock, placement } from '../src/content/wiring-palette';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, ticks, toggle } from './animation-helpers';

// A switch that lights a lamp, a second switch, a block that emits a number.
const room = () => roomSchema.parse(animatedRoom({
  entities: [{ ...toggle('a'), label: 'Interrupteur' }, { ...toggle('b', [3, 0.5, 2]), label: 'Second' }, { ...light('lampe'), label: 'Lampe' }, { ...logic('somme', { type: 'sum' }), label: 'Somme' }],
  links: [{ from: 'a', to: 'lampe' }],
  animations: { clips: [], cameras: [] },
}));
const wire = { from: 'a', to: 'lampe', input: 'in' };
const links = (current: { links: readonly { from: string; to: string; input?: string }[] }) => current.links.map(link => `${link.from}>${link.to}/${link.input ?? 'in'}`).sort();

test('la palette range chaque bloc logique une fois ; ceux d’une animation viennent de la phrase', () => {
  const kinds = palette.flatMap(family => family.entries.map(entry => entry.kind));
  expect([...kinds].sort()).toEqual(logicMechanisms.filter(kind => !kind.startsWith('animation')).sort());
  expect(new Set(kinds).size).toBe(kinds.length);
  expect(palette.map(family => [family.label, family.entries.length])).toEqual([['Conditions', 4], ['Mémoire', 2], ['Temps', 2], ['Nombres', 5]]);
  for (const entry of palette.flatMap(family => family.entries)) expect(entry.hint.length).toBeGreaterThan(10);
});

test('sur un fil, le bloc s’insère quand il accepte la source et donne ce que l’entrée attend', () => {
  const current = room();
  expect(placement(current, 'not', { edge: wire })).toEqual({ how: 'insert', from: 'a', input: 'in' });
  const placed = placeBlock(current, 'not', { edge: wire }, [1, 0, 1]);
  const id = placed.block.id;
  expect(placed.how).toBe('insert');
  expect(placed.block.backstage).toBe(true);
  expect(links(placed.room)).toEqual([`${id}>lampe/in`, `a>${id}/in`].sort());
  expect(placed.text).toBe(`« ${placed.block.label} » inséré entre « Interrupteur » et « Lampe », en coulisses.`);
  // The room is valid and plays: the lamp is now lit while the switch is off.
  const world = new World(roomSchema.parse(placed.room));
  ticks(world, 2);
  expect(world.active('lampe')).toBe(true);
  world.force('a', true); ticks(world, 2);
  expect(world.active('lampe')).toBe(false);

  // Two inputs: the wire takes the first, the message asks for the other.
  const gate = placeBlock(current, 'and', { edge: wire });
  expect(links(gate.room)).toEqual([`${gate.block.id}>lampe/in`, `a>${gate.block.id}/a`].sort());
  expect(gate.text).toContain('Reliez son autre entrée (b).');
  expect(placeBlock(current, 'latch', { edge: wire }).text).toContain('Reliez son autre entrée (reset).');
});

test('un bloc qui ne rend pas ce que l’entrée attend est branché à la source, et le fil reste', () => {
  const current = room();
  expect(placement(current, 'to-number', { edge: wire })).toEqual({ how: 'append', from: 'a', input: 'in' });
  const placed = placeBlock(current, 'to-number', { edge: wire });
  expect(links(placed.room)).toEqual(['a>lampe/in', `a>${placed.block.id}/in`].sort());
  expect(placed.text).toContain('branché à la sortie de « Interrupteur »');
  // A comparator reads a number: nothing to take from a yes/no wire.
  const alone = placeBlock(current, 'compare', { edge: wire });
  expect(alone.how).toBe('free');
  expect(links(alone.room)).toEqual(['a>lampe/in']);
  expect(alone.text).toContain('Ce bloc ne se branche pas sur ce qui est sélectionné.');
});

test('sur un nœud qui émet, le bloc est branché à sa sortie ; sinon il attend dans « Non reliés »', () => {
  const current = room();
  const fed = placeBlock(current, 'or', { node: 'b' });
  expect(fed.how).toBe('append');
  expect(links(fed.room)).toContain(`b>${fed.block.id}/a`);
  expect(placeBlock(current, 'compare', { node: 'somme' }).how).toBe('append');
  expect(placeBlock(current, 'not', { node: 'somme' }).how).toBe('free');
  // A lamp emits nothing.
  expect(placeBlock(current, 'not', { node: 'lampe' }).how).toBe('free');
  const free = placeBlock(current, 'signal-timer', {});
  expect(free.how).toBe('free');
  expect(free.text).toBe(`« ${free.block.label} » ajouté en coulisses, dans « Non reliés ». Tirez un fil vers ses entrées, puis de sa sortie.`);
  expect(roomSchema.safeParse(free.room).success).toBe(true);
});

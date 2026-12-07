import { expect, test } from 'vitest';
import { logicMechanisms } from '../src/content/asset-kit';
import { roomSchema } from '../src/content/room-migrations';
import { isLogicBlock, palette, paletteBlocks, placeBlock, placement, removeBlock, switchGate } from '../src/content/wiring-palette';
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

test('la palette : onze entrées en cinq familles, une à part ; chaque bloc logique y figure, sauf ceux d’une animation', () => {
  const entries = palette.flatMap(family => family.entries);
  const kinds = new Set(entries.flatMap(entry => entry.blocks.map(block => block.kind)));
  expect([...kinds].sort()).toEqual(logicMechanisms.filter(kind => !kind.startsWith('animation')).sort());
  expect(palette.map(family => [family.label, family.entries.map(entry => entry.name)])).toEqual([
    ['Conditions', ['Combiner', 'Inverser (NON)']],
    ['Mémoire', ['Retenir', 'Ordre', 'Compter']],
    ['Temps', ['Temps', 'Délai d’un pas']],
    ['Nombres', ['Comparer', 'Calculer', 'Valeur', 'Choisir']],
    ['Jeu', ['État du jeu']],
  ]);
  expect(entries.filter(entry => !entry.advanced)).toHaveLength(11);
  expect(entries.filter(entry => entry.advanced).map(entry => entry.name)).toEqual(['Délai d’un pas']);
  // Ids are what the menu and the tests name; one per block.
  expect(paletteBlocks.size).toBe(entries.flatMap(entry => entry.blocks).length);
  for (const entry of entries) expect(entry.hint.length).toBeGreaterThan(10);
});

test('une variante pose le bloc avec ses réglages et son nom ; chaque variante donne une salle valide', () => {
  const current = room();
  const pulse = placeBlock(current, paletteBlocks.get('pulse')!, { edge: wire });
  expect(pulse.block.mechanism).toEqual({ type: 'signal-timer', seconds: 3, mode: 'pulse' });
  expect(pulse.block.label).toBe('Impulsion');
  expect(pulse.how).toBe('insert');
  expect(placeBlock(current, paletteBlocks.get('times')!, {}).block.mechanism).toEqual({ type: 'sequence', steps: ['a', 'a', 'a'] });
  expect(placeBlock(current, paletteBlocks.get('complete')!, {}).block.mechanism).toEqual({ type: 'game-state', read: 'complete' });
  for (const block of paletteBlocks.values()) expect(roomSchema.safeParse(placeBlock(current, block, {}).room).success, block.id).toBe(true);
  // A counter reads a yes/no and gives a number: fed by the switch, the wire stays.
  expect(placeBlock(current, 'count', { edge: wire }).how).toBe('append');
});

test('un bloc « Combiner » change de règle sur place : mêmes fils, nom mis à jour', () => {
  const gate = placeBlock(room(), 'and', { edge: wire });
  const id = gate.block.id;
  const either = switchGate(gate.room, id, 'or');
  expect(either.links).toEqual(gate.room.links);
  expect(either.entities.find(entity => entity.id === id)).toMatchObject({ label: 'Porte OU', mechanism: { type: 'or' } });
  expect(switchGate(either, id, 'xor').entities.find(entity => entity.id === id)!.label).toBe('Porte OU exclusif');
  const named = { ...gate.room, entities: gate.room.entities.map(entity => (entity.id === id ? { ...entity, label: 'Plaque ET Levier' } : entity)) };
  expect(switchGate(named, id, 'or').entities.find(entity => entity.id === id)!.label).toBe('Plaque OU Levier');
  // Not a gate: untouched.
  expect(switchGate(gate.room, 'lampe', 'or')).toEqual(gate.room);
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
  expect(placeBlock(current, 'latch', { edge: wire }).text).toContain('Reliez ses autres entrées (reset, toggle).');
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

test('retirer un bloc recoud le fil quand une seule source le commandait ; un objet de la salle ne se retire pas ici', () => {
  const current = room();
  // Inserted on the wire, then removed: the room is back as it was.
  const placed = placeBlock(current, paletteBlocks.get('not')!, { edge: wire });
  expect(links(placed.room)).toEqual([`a>${placed.block.id}/in`, `${placed.block.id}>lampe/in`]);
  const back = removeBlock(placed.room, placed.block.id);
  if ('refusal' in back) throw new Error(back.refusal);
  expect(links(back.room)).toEqual(['a>lampe/in']);
  expect(back.room.entities.map(entity => entity.id)).toEqual(current.entities.map(entity => entity.id));
  expect(back.healed).toBe(1);
  expect(back.text).toBe(`« ${placed.block.label} » retiré : « Interrupteur » commande de nouveau « Lampe » directement.`);
  roomSchema.parse(back.room);

  // A gate with two sources: nothing says which one should command the lamp, the wires go with it.
  const gate = placeBlock(current, paletteBlocks.get('and')!, { edge: wire });
  const both = roomSchema.parse({ ...gate.room, links: [...gate.room.links, { from: 'b', to: gate.block.id, input: 'b' }] });
  const gone = removeBlock(both, gate.block.id);
  if ('refusal' in gone) throw new Error(gone.refusal);
  expect(gone.room.links).toEqual([]);
  expect(gone.healed).toBe(0);
  expect(gone.text).toBe(`« ${gate.block.label} » retiré, avec 3 fils.`);

  // A number does not command a lamp: the wire is not sewn back across signal types.
  const typed = roomSchema.parse({ ...current, entities: [...current.entities, { ...logic('seuil', { type: 'compare', mode: 'at-least', value: 1 }), label: 'Seuil' }], links: [{ from: 'somme', to: 'seuil', input: 'in' }, { from: 'seuil', to: 'lampe', input: 'in' }] });
  const cut = removeBlock(typed, 'seuil');
  if ('refusal' in cut) throw new Error(cut.refusal);
  expect([cut.room.links, cut.healed]).toEqual([[], 0]);

  expect(removeBlock(current, 'lampe')).toEqual({ refusal: 'Seul un bloc logique se retire ici ; un objet de la salle se supprime depuis « Construire ».' });
  expect(removeBlock(current, 'rien')).toHaveProperty('refusal');
  expect(isLogicBlock(current.entities.find(entity => entity.id === 'somme')!)).toBe(true);
  expect(isLogicBlock(current.entities.find(entity => entity.id === 'a')!)).toBe(false);
});

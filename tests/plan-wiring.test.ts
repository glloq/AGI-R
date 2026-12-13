import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { wiringGraph } from '../src/content/wiring-graph';
import { markAt, planMarks, planWires, reactionWires, storeyAt } from '../src/content/plan-wiring';
import { animatedRoom, light, logic, toggle } from './animation-helpers';

// Lot PV-1 (docs/91): (a, b) → et → mémoire → lampe ; c → lampe2 ; d and lampe3 alone.
const room = () => roomSchema.parse(animatedRoom({
  entities: [
    toggle('a', [1, 0.5, 1], false), toggle('b', [1, 0.5, 2], false), toggle('c', [1, 0.5, 3], false), toggle('d', [1, 0.5, 4], false),
    logic('et', { type: 'and' }), { ...logic('memoire', { type: 'latch', initial: false }), backstage: true },
    light('lampe'), light('lampe2'), light('lampe3'),
  ],
  links: [
    { from: 'a', to: 'et', input: 'a' }, { from: 'b', to: 'et', input: 'b' }, { from: 'et', to: 'memoire', input: 'set' },
    { from: 'memoire', to: 'lampe' }, { from: 'c', to: 'lampe2' },
  ],
}));

test('les fils du plan vont d’objet à objet, à travers les blocs logiques', () => {
  const graph = wiringGraph(room());
  const wires = planWires(graph).map(wire => `${wire.from}>${wire.to}:${wire.through}`).sort();
  expect(wires).toEqual(['a>lampe:2', 'b>lampe:2', 'c>lampe2:0']);
});

test('les objets du plan : ni bloc logique, un rôle selon les fils', () => {
  const current = room();
  const marks = planMarks(current, wiringGraph(current));
  const role = (id: string) => marks.find(mark => mark.id === id)?.role;
  expect(marks.some(mark => mark.id === 'et' || mark.id === 'memoire')).toBe(false);
  expect([role('a'), role('c'), role('lampe'), role('d'), role('lampe3')]).toEqual(['sensor', 'sensor', 'actuator', 'other', 'other']);
  // Small objects keep a footprint that can be clicked.
  expect(Math.min(...marks.map(mark => mark.width))).toBeGreaterThanOrEqual(0.3);
});

test('un clic sur le plan trouve l’objet dessous, sinon le plus proche à 40 cm', () => {
  const marks = [
    { id: 'bureau', label: 'Bureau', x: 0, z: 0, width: 2, depth: 1, angle: 0, storey: 0, color: '#888', role: 'other' as const },
    { id: 'bouton', label: 'Bouton', x: 0.5, z: 0, width: 0.3, depth: 0.3, angle: 0, storey: 0, color: '#888', role: 'sensor' as const },
    { id: 'haut', label: 'Haut', x: 5, z: 5, width: 1, depth: 1, angle: 0, storey: 1, color: '#888', role: 'actuator' as const },
  ];
  expect(markAt(marks, 0, 0.5, 0.05)?.id).toBe('bouton');
  expect(markAt(marks, 0, -0.8, 0.2)?.id).toBe('bureau');
  expect(markAt(marks, 0, 1.3, 0)?.id).toBe('bureau');
  expect(markAt(marks, 0, 3, 3)).toBeUndefined();
  expect(markAt(marks, 0, 5, 5)).toBeUndefined();
  expect(markAt(marks, 1, 5.2, 5.6)?.id).toBe('haut');
  // Turned by 90°: 2 m along z.
  expect(markAt([{ ...marks[0]!, angle: 90 }], 0, 0, 0.9)?.id).toBe('bureau');
});

test('l’étage d’un objet se lit à sa hauteur', () => {
  const plan = { height: 3, rooms: [{ id: 'r', name: 'R', rect: [0, 0, 4, 4] }, { id: 's', name: 'S', rect: [0, 0, 4, 4], storey: 1 }], storeys: [{}, {}] } as never;
  expect(storeyAt(plan, 0)).toBe(0);
  expect(storeyAt(plan, 2.9)).toBe(0);
  expect(storeyAt(plan, 3.2)).toBe(1);
});

test('une réaction sur le plan : de ce qui la lance à ce qu’elle lit ou commande', () => {
  const wires = reactionWires({
    when: [{ on: 'turns-on', entity: 'detecteur' }, { on: 'level-starts' }],
    do: [{ do: 'set', entity: 'porte', input: 'in', value: true }, { do: 'say', text: 'Ouvert', seconds: 2 }],
  } as never);
  expect(wires.from).toEqual(['detecteur']);
  expect(wires.to).toEqual(['porte']);
  expect(wires.wires).toEqual([{ from: 'detecteur', to: 'porte', through: 0 }]);
});

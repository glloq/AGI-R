import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { graphConnection } from '../src/content/graph-connect';
import { roomSchema } from '../src/content/room-migrations';

const room = roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/reactions.json', 'utf8')));

test('fil tiré dans le graphe (AUTO-4c) : « tant que » sur les entrées permises, « quand » toujours proposé', () => {
  const made = graphConnection(room, 'free-switch', 'free-door');
  expect(made.wires.map(item => item.input)).toContain('in');
  expect(made.refused).toBeUndefined();
  expect(made.when?.make()).toEqual({ on: 'activated', entity: 'free-switch' });
  expect(made.does?.make()).toMatchObject({ entity: 'free-door' });
  // Une lampe n'émet rien : pas de fil, la raison est dite ; la réaction reste possible si la cible se commande.
  const lamp = graphConnection(room, 'free-lamp', 'free-door');
  expect(lamp.wires).toEqual([]);
  expect(lamp.refused).toBeTruthy();
  expect(graphConnection(room, 'free-door', 'free-door').wires).toEqual([]);
  // La porte du sas est commandée par des réactions : pas de fil, la réaction reste proposée.
  const held = graphConnection(room, 'hall-switch', 'hall-door');
  expect(held.wires).toEqual([]);
  expect(held.refused).toContain('déjà commandé par une réaction');
  expect(held.when).toBeDefined();
});

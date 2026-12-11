import { expect, test } from 'vitest';
import { commandColumns, type CommandPresence } from '../src/apps/player-settings';
import type { CapabilityId } from '../src/content/level-settings';

const labels = (columns: ReturnType<typeof commandColumns>) => columns.map(column => column.rows.map(row => `${row.label} ${row.keys.join('')}`.trim()));

test('aide du robot (HJ-2, HJ-3) : trois colonnes, seulement ce que le niveau donne à R-01 maintenant', () => {
  const states: Partial<Record<CapabilityId, CommandPresence>> = { lamp: 'ready', jump: 'ready', gripper: 'locked', camera: 'hidden', notebook: 'ready' };
  const columns = commandColumns({ presence: id => states[id] ?? 'hidden', modes: ['tall'], neck: true, turn: true, lean: false });
  expect(columns.map(column => column.title)).toEqual(['Se déplacer', 'Agir', 'Tête et vue']);
  expect(labels(columns)).toEqual([
    ['Avancer, pivoter ZQSD', 'Petit saut Espace', 'Regarder autour', 'Distance de la vue'],
    ['Interagir, ouvrir E', 'Cible suivante Tab', 'Lampe F', 'Boost 8 m (10 s) F', 'Carnet M'],
    ['Vue du robot A', 'Monter, baisser la tête HB', 'Tourner la tête de 45° VN'],
  ]);
  // No lamp in the level: no lamp line; two modes: their keys only.
  const other = labels(commandColumns({ presence: () => 'hidden', modes: ['compact', 'humanoid'], neck: false, turn: false, lean: true }));
  expect(other[1]).toEqual(['Interagir, ouvrir E', 'Cible suivante Tab']);
  expect(other[0]).toContain('Forme compacte 1');
  expect(other[0]).toContain('Forme humanoïde 3');
  expect(other[0]).not.toContain('Forme tank 2');
  expect(other[2]).toEqual(['Vue du robot A', 'Pencher la tête XC']);
});

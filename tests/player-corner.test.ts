import { expect, test } from 'vitest';
import { commandColumns, type CommandPresence } from '../src/apps/player-settings';
import type { CapabilityId } from '../src/content/level-settings';

const labels = (columns: ReturnType<typeof commandColumns>) => columns.map(column => column.rows.map(row => `${row.label}${row.locked ? ' (grisé)' : ''}`));

test('aide du robot (HJ-2) : trois colonnes, seulement ce que R-01 a dans la salle, grisé ce qui n’est pas encore là', () => {
  const states: Partial<Record<CapabilityId, CommandPresence>> = { lamp: 'ready', jump: 'ready', gripper: 'locked', camera: 'hidden', zoom: 'hidden', projector: 'hidden', notebook: 'hidden' };
  const columns = commandColumns({ presence: id => states[id] ?? 'hidden', modes: false, neck: true });
  expect(columns.map(column => column.title)).toEqual(['Se déplacer', 'Agir', 'Tête et vue']);
  expect(labels(columns)).toEqual([
    ['Avancer, pivoter', 'Petit saut', 'Regarder autour', 'Distance de la vue'],
    ['Interagir, ouvrir', 'Cible suivante', 'Saisir, poser (grisé)', 'Tourner l’objet (grisé)', 'Lampe', 'Boost de la lampe (10 s)'],
    ['Vue du robot', 'Monter, baisser la tête', 'Tourner la tête', 'Pencher la tête'],
  ]);
  // Compact folded (no neck) with several modes: no head rows, « Changer de forme » listed.
  const folded = labels(commandColumns({ presence: () => 'ready', modes: true, neck: false }));
  expect(folded[0]).toContain('Changer de forme');
  expect(folded[2]).toEqual(['Vue du robot', 'Zoom, jumelles', 'Photo (vue du robot)', 'Projeter la photo']);
});

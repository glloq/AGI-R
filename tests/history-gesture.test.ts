import { expect, test } from 'vitest';
import { History } from '../src/core/history';

test('un geste reste un seul pas d’historique même si le pointeur s’arrête, pas une saisie', () => {
  let now = 0;
  const history = new History(0, { now: () => now, gesture: key => key.startsWith('drag-') });
  history.commit(1, 'Déplacer', 'drag-1');
  now += 5000;
  history.commit(2, 'Déplacer', 'drag-1');
  history.undo();
  expect(history.document).toBe(0);
  history.commit(3, 'Déplacer', 'drag-2');
  history.seal();
  history.commit(4, 'Déplacer', 'drag-2');
  expect(history.steps).toBe(2);
  history.commit(5, 'Nom', 'name');
  now += 5000;
  history.commit(6, 'Nom', 'name');
  expect(history.steps).toBe(4);
});

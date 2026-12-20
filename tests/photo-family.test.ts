// Famille « photo et optique » à la demande (lot OPTIM-2d, docs/119) : une salle qui trace la
// lumière ou lit une projection l'attend avant de démarrer ; les autres la reçoivent en parallèle.
import { expect, it } from 'vitest';
import { familiesOf } from '../src/runtime/families';

const room = (type: string) => ({ entities: [{ id: 'a', mechanism: { type } }] });

it('une salle à miroir, projecteur fixe, matrice, lecteur photo ou capteur de lumière attend la famille photo', () => {
  for (const type of ['mirror', 'lens', 'projector', 'receiver', 'photo-projector', 'photo-matrix', 'photo-reader', 'light-sensor']) {
    expect(familiesOf(room(type)), type).toContain('photo');
  }
});

it('une salle sans mécanisme optique ne l’attend pas', () => {
  expect(familiesOf(room('door'))).not.toContain('photo');
  expect(familiesOf({ entities: [] })).not.toContain('photo');
});

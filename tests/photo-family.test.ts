// Famille « photo et optique » à la demande (lots OPTIM-2d et OPTIM-5, docs/119 et 153) : une salle
// qui trace la lumière, garde une photo ou laisse à R-01 son appareil ou son projecteur l'attend.
import { expect, it } from 'vitest';
import { familiesOf } from '../src/runtime/families';
import { visuals } from '../src/rendering/visuals';

const settings = { capabilities: { camera: 'off', projector: 'off' } };
const room = (type: string) => ({ settings, entities: [{ id: 'a', mechanism: { type } }] });

it('une salle à miroir, projecteur fixe, matrice, lecteur photo ou capteur de lumière attend la famille photo', () => {
  for (const type of ['mirror', 'lens', 'projector', 'receiver', 'photo-projector', 'photo-matrix', 'photo-reader', 'light-sensor']) {
    expect(familiesOf(room(type)), type).toContain('photo');
  }
});

it('sans mécanisme optique, elle ne l’attend que si R-01 a son appareil ou son projecteur', () => {
  expect(familiesOf(room('door'))).toEqual([]);
  expect(visuals.usedBy(room('door'))).toEqual([]);
  // Une capacité dont le niveau ne dit rien est là.
  for (const capabilities of [undefined, {}, { camera: 'off' }, { projector: 'off' }, { camera: 'disk', projector: 'off' }]) {
    expect(familiesOf({ settings: { capabilities } }), JSON.stringify(capabilities)).toEqual(['photo']);
    expect(visuals.usedBy({ settings: { capabilities } })).toEqual(['photo']);
  }
});

import { expect, it } from 'vitest';
import { levelNeeds } from '../src/content/level-needs';
import { presentationRoom } from './fixtures/scenes/presentation-maps';
import { buildTemplate } from '../src/content/room-templates';
import { roomSchema } from '../src/content/room-migrations';
import { hangarRoom } from './fixtures/scenes/demos/hangar';
import { optiqueRoom } from './fixtures/scenes/demos/optique';

const none = { photo: false, opticImages: false, lasers: false, consoles: false, floorPlan: false, shadowClue: false };

it('une salle vide ne demande rien de facultatif', () => {
  expect(levelNeeds(buildTemplate('empty', { width: 4, depth: 4, height: 2.5 }))).toEqual(none);
});

it('les portes et commandes ne demandent ni photo, ni optique, ni console', async () => {
  const room = roomSchema.parse(await presentationRoom('doors'));
  expect(levelNeeds(room)).toMatchObject({ photo: false, opticImages: false, consoles: false });
});

it('la salle photo demande la photo ; les miroirs photo demandent aussi les images optiques', async () => {
  expect(levelNeeds(roomSchema.parse(await presentationRoom('photo')))).toMatchObject({ photo: true });
  expect(levelNeeds(roomSchema.parse(await presentationRoom('photoMirrors')))).toMatchObject({ photo: true, opticImages: true });
});

it('les rayons demandent les lasers et les images optiques, sans photo', async () => {
  expect(levelNeeds(roomSchema.parse(await presentationRoom('optics')))).toMatchObject({ lasers: true, opticImages: true, photo: false });
});

it('les démos : le laboratoire demande photo et lasers, le hangar la console', () => {
  expect(levelNeeds(optiqueRoom())).toMatchObject({ photo: true, lasers: true, consoles: false });
  expect(levelNeeds(hangarRoom())).toMatchObject({ photo: false, lasers: false, consoles: true });
});

it('seul un spot à ombre est un indice d’ombre ; une lampe ponctuelle à ombre est décorative', () => {
  const room = buildTemplate('empty', { width: 4, depth: 4, height: 2.5 });
  const light = (kind: 'spot' | 'point', shadows: boolean) => roomSchema.parse({
    ...room,
    entities: [...room.entities, {
      id: 'lamp', label: 'Lampe', position: [0, 2, 0], size: [0.2, 0.1, 0.2], color: '#ffffff', solid: false,
      mechanism: { type: 'light', kind, shadows },
    }],
  });
  expect(levelNeeds(light('spot', true)).shadowClue).toBe(true);
  expect(levelNeeds(light('point', true)).shadowClue).toBe(false);
  expect(levelNeeds(light('spot', false)).shadowClue).toBe(false);
});

it('en économique, ni le soleil ni la lampe du robot ne projettent d’ombre ; les ombres demandées restent', async () => {
  const { planLights } = await import('../src/content/light-budget');
  expect(planLights([], 'eco', true)).toMatchObject({ sun: false, robotLamp: false });
  expect(planLights([], 'normal', true)).toMatchObject({ sun: true, robotLamp: true });
  const asked = planLights([{ clue: false, wantsShadow: true }], 'eco', true);
  expect(asked.casting).toEqual([true]);
  expect(asked).toMatchObject({ sun: false, robotLamp: false });
});

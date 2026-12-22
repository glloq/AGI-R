import { expect, it } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { inspectorProfile } from '../src/content/inspector-profile';
import { createPiece } from '../src/content/pieces';
import { missingForModel, reactionModels } from '../src/content/reaction-models';
import { objectTerms, objectTriggers, reactionShortcuts, startsReactions, termText, triggerText } from '../src/content/reaction-words';
import type { Entity } from '../src/content/room';

const empty = floorPlanRoom(singleRoomPlan(8, 8), 'r', 'R');
const piece = (value: string) => ({ ...createPiece(empty, value as never, 0, 0), id: 'x', label: 'X' }) as Entity;
const labels = (entity: Entity) => objectTriggers(entity).map(item => item.label);

it('LIENS-21 : une affiche toujours visible n’est pas un capteur ; une affiche cachée « apparaît »', () => {
  const poster = piece('poster-title');
  expect(startsReactions(poster)).toBe(false);
  expect([labels(poster), objectTerms(poster)]).toEqual([[], []]);
  const lamp = { ...piece('lamp'), id: 'lamp' };
  const alarm = reactionModels.find(item => item.id === 'alarm')!;
  expect(missingForModel({ ...empty, entities: [...empty.entities, poster, lamp] }, alarm)).toEqual([alarm.slots.find(slot => slot.need === 'sensor')!.label]);
  const secret = { ...poster, mechanism: { ...poster.mechanism, reveal: 'robot-lamp' } } as Entity;
  expect(reactionShortcuts({ ...empty, entities: [secret] }, secret).starts?.label).toBe('apparaît');
});

it('LIENS-21 : une clé est ramassée, un bloc poussé, et ils ont leur volet « Liens »', () => {
  for (const [value, done, by] of [['kit:access-card', 'est ramassé', 'on ramasse « X »'], ['push-block', 'est poussé', 'on pousse « X »'], ['switch', 'est actionné', 'on actionne « X »']] as const) {
    const entity = piece(value);
    expect(labels(entity)[0]).toBe(done);
    expect(triggerText({ ...empty, entities: [entity] }, { on: 'activated', entity: 'x' })).toBe(by);
    expect(inspectorProfile(entity).signals).toBe(true);
  }
});

it('LIENS-21 : l’état d’un objet se dit comme le joueur le voit', () => {
  const door = { ...piece('lamp'), mechanism: { type: 'door', travel: [0, 1, 0] } } as unknown as Entity;
  expect(labels(door)).toEqual(['s’ouvre', 'se ferme', 'est ouverte depuis…']);
  const room = { ...empty, entities: [door] };
  expect(triggerText(room, { on: 'turns-off', entity: 'x' })).toBe('« X » se ferme');
  expect(termText(room, { entity: 'x', is: false })).toBe('« X » est fermée');
  expect(labels(piece('lamp'))[0]).toBe('s’allume');
  expect(labels(piece('conveyor'))[0]).toBe('se met à tourner');
});

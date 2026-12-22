import { expect, it } from 'vitest';
import { createPiece } from '../src/content/pieces';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { missingForModel, reactionModels } from '../src/content/reaction-models';
import { detects, objectTriggers } from '../src/content/reaction-words';

it('LIENS-17 : une caméra est un capteur, comme une plaque ou une zone', () => {
  const room = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
  const camera = createPiece(room, 'security-camera', 0, 0);
  expect(detects(camera)).toBe(true);
  expect(objectTriggers(camera).map(item => item.label)).toEqual(['détecte', 'ne détecte plus', 'détecte depuis…']);
  const alarm = reactionModels.find(item => item.id === 'alarm')!;
  const lamp = createPiece(room, 'lamp', 1, 1);
  expect(missingForModel({ ...room, entities: [...room.entities, camera, lamp] }, alarm)).toEqual([]);
  // What only repeats its input is still no sensor.
  expect(detects(createPiece(room, 'not', 0, 0))).toBe(false);
  expect(detects(lamp)).toBe(false);
});

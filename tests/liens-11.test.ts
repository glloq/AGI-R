import { expect, test } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { insertPrefab, leadOf, prefabLibrary } from '../src/content/prefabs';
import { cutsView } from '../src/rendering/cutaway';
import { ports } from '../src/content/room';

const placed = (key: string) => {
  const room = floorPlanRoom(singleRoomPlan(), 'essai', 'Essai');
  const next = insertPrefab(room, key, [0, 0, 0]);
  const added = next.entities.filter(entity => !room.entities.some(item => item.id === entity.id));
  return { added, lead: leadOf(added, next.links) };
};

test('LIENS-11 : un assemblage posé a toujours une pièce à régler ; celle que le joueur actionne passe d’abord', () => {
  for (const key of Object.keys(prefabLibrary)) {
    const { added, lead } = placed(key);
    expect(lead, key).toBeDefined();
    if (added.some(item => item.mechanism && ports[item.mechanism.type].interactive && ports[item.mechanism.type].output))
      expect(ports[lead!.mechanism!.type].interactive, key).toBe(true);
  }
});

test('LIENS-11 : la borne d’arcade, pas son voyant', () => {
  expect(placed('arcade-cabinet').lead?.mechanism?.type).not.toBe('lamp');
});

test('LIENS-11 : la vue ne cache que les murs, les portes et les grandes cloisons, pas une borne posée au centre', () => {
  const box = (size: [number, number, number], more = {}) => cutsView({ solid: true, size, ...more } as Parameters<typeof cutsView>[0]);
  expect(box([0.62, 1.5, 0.6])).toBe(false);
  expect(box([0.12, 2.5, 6], { structure: 'wall' })).toBe(true);
  expect(box([0.4, 2.5, 0.12], { structure: 'wall' })).toBe(true);
  expect(box([0.9, 2.1, 0.06], { mechanism: { type: 'door', travel: [0, 2, 0] } })).toBe(true);
  expect(box([2, 2, 0.1])).toBe(true);
  expect(cutsView({ solid: false, size: [4, 3, 0.1] } as Parameters<typeof cutsView>[0])).toBe(false);
});

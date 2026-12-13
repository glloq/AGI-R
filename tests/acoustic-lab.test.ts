import { expect, it } from 'vitest';
import { acousticLabPlan, acousticLabRoom, ACOUSTIC_LAB_COUNTS } from '../src/content/maps/acoustic-lab';
import { checkFloorPlan } from '../src/content/floor-plan';

it('Acoustic Lab (audio v2) : plan sans problème, toutes les sources du banc', () => {
  expect(checkFloorPlan(acousticLabPlan())).toEqual([]);
  const room = acousticLabRoom();
  const count = (prefix: string) => room.entities.filter(entity => entity.id.startsWith(prefix)).length;
  expect(count('convoyeur-')).toBe(ACOUSTIC_LAB_COUNTS.conveyors);
  expect(count('moteur-')).toBe(ACOUSTIC_LAB_COUNTS.motors);
  expect(count('ventilateur-')).toBe(ACOUSTIC_LAB_COUNTS.fans);
  expect(count('verin-')).toBe(ACOUSTIC_LAB_COUNTS.pistons);
  expect(room.entities.filter(entity => entity.mechanism?.type === 'door').length).toBeGreaterThanOrEqual(ACOUSTIC_LAB_COUNTS.doors);
  expect(room.entities.filter(entity => entity.soundLoop).length).toBe(40);
  expect(room.entities.length).toBeLessThan(250);
});

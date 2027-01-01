import { expect, test } from 'vitest';
import { cueForSignal } from '../src/audio/cues';
import { roomOwners, sourceGroups } from '../src/apps/sound-editor/source-tree';
import { complexeRoom } from '../src/content/maps/complexe';
import { storeyElevation } from '../src/content/floor-plan-storeys';

const room = complexeRoom();
const noisy = room.entities.filter(entity => cueForSignal(entity, true) || cueForSignal(entity, false));
const storeyOf = (entity: (typeof noisy)[number]) => entity.position[1] >= storeyElevation(room.floorPlan!, 1) ? 1 : 0;

test('Sons : les sources de Complexe sont rangées par étage puis par pièce du plan', () => {
  const groups = sourceGroups(room, roomOwners(room), noisy, storeyOf);
  // Every source is in one group and one only.
  expect(groups.flatMap(group => group.sources.map(entity => entity.id)).sort()).toEqual(noisy.map(entity => entity.id).sort());
  // Storeys in order, the ground floor first; the rooms of a storey in the order of the plan.
  expect(groups.map(group => group.storey)).toEqual([...groups.map(group => group.storey)].sort());
  const ground = groups.filter(group => group.storey === 0).map(group => group.label);
  const planOrder = room.floorPlan!.rooms.filter(item => (item.storey ?? 0) === 0).map(item => item.label).filter(label => ground.includes(label));
  expect(ground.slice(0, planOrder.length)).toEqual(planOrder);
  // The doors in a wall between two rooms belong to neither: their own group, after the rooms.
  const between = groups.find(group => group.key === 'between:0')!;
  expect(between.label).toBe('Entre deux pièces');
  expect(between.sources.every(entity => entity.mechanism?.type === 'door')).toBe(true);
  expect(ground.at(-1)).toBe('Entre deux pièces');
  // Upstairs: ZIA's room, with her speaker (no door between two rooms since the lift left, docs/178).
  const upstairs = groups.filter(group => group.storey === 1);
  expect(upstairs.map(group => group.label)).toEqual(['Étage de ZIA', 'Hors des pièces']);
  // The landing gate of the platform stands on the edge of the balcony, outside every room.
  expect(upstairs[1]!.sources.map(entity => entity.id)).toEqual(['porteur-barriere']);
  expect(upstairs[0]!.sources.some(entity => entity.mechanism?.type === 'speaker')).toBe(true);
  expect(new Set(groups.map(group => group.key)).size).toBe(groups.length);
});

test('Sons : sans plan d’étage, les sources forment un seul groupe au nom du niveau ; aucun groupe vide', () => {
  const plain = { title: 'Salle seule', floorPlan: undefined };
  expect(sourceGroups(plain, undefined, noisy, () => 0)).toEqual([{ key: 'room', label: 'Salle seule', storey: 0, sources: noisy }]);
  expect(sourceGroups(plain, undefined, [], () => 0)).toEqual([]);
  expect(sourceGroups(room, roomOwners(room), noisy.filter(entity => entity.mechanism?.type === 'speaker'), storeyOf).map(group => group.label)).toEqual(['Accueil', 'Salle rouge', 'Étage de ZIA']);
});

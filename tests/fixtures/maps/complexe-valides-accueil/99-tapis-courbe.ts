// Complexe, a belt that turns (docs/223, greg 2026-12-28): on the floor of the tall hall, a fast line
// (3 m/s) with one curve that leans. R-01 gets on at its east end, is carried round and let off to
// the north. Lab: tree, « Tapis 1 », « Virages »: « Courbe » without the lean, and R-01 slips outwards.
// Its pieces are written as conveyor-line.ts lays them (checked by tests/complexe-tapis-courbe.test.ts):
// the game does not load the drawing of lines.
import type { Entity, Room } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

const LINE: NonNullable<Room['conveyorLines']>[number] = {
  id: 'convoyeur-1', points: [[5.6, 0.06, 11.1], [2.1, 0.06, 11.1], [2.1, 0.06, 8.7]],
  width: 0.7, speed: 3, look: 'arrows', curve: { radius: 1.2, bank: 26 },
};
const belt = { type: 'conveyor', axis: 'x', speed: -3, acceleration: 2, on: true, look: 'arrows' } as const;
const lead = 'convoyeur-1-1';
const piece = { model: 'conveyor', color: '#3d4a52' } as const;
// A line is one machine: its first piece sounds for all.
const silent = { ...piece, soundGain: 0 } as const;
const PIECES = [
  { ...piece, id: lead, label: 'Tapis 1 · toute la ligne', position: [4.45, 0.03, 11.1], size: [2.3, 0.06, 0.7], solid: true, mechanism: belt },
  { ...silent, id: 'convoyeur-1-v1', label: 'Tapis 1 · virage 1', position: [2.525, 0.201, 10.675], size: [1.55, 0.401, 1.55], solid: false, shape: 'curve', mechanism: { ...belt, lead, curve: { centre: [1, -1], inner: 0.85, bank: 0.341 } } },
  { ...silent, id: 'convoyeur-1-2', label: 'Tapis 1 · tronçon 2', position: [2.1, 0.03, 9.3], size: [0.7, 0.06, 1.2], solid: true, mechanism: { ...belt, axis: 'z', lead } },
] as Entity[];

export default {
  finish: room => ({ ...room, conveyorLines: [LINE], entities: [...room.entities, ...PIECES] }),
} satisfies ComplexePart;

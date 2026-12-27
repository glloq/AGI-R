// Complexe, laser of R-01 (docs/165): the capability is given from the start. A target
// on the east wall of the hall, straight ahead of the capsule, lights up when shot; the slime of the
// dark room falls asleep for a while. Both are reactions, shown and changed in Orchestrer.
import { createPiece } from '../../../../src/content/pieces';
import type { Entity } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { SLIME } from './99-slime';

export const LASER_TARGET = 'cible-laser';
const group = 'Tir laser';

export default {
  finish: room => ({ ...room, settings: { ...room.settings, capabilities: { ...room.settings?.capabilities, laser: 'start' as const } } }),
  entities: ({ add }) => {
    add({ ...createPiece({ entities: [] }, 'receiver', 8.83, 3.9), id: LASER_TARGET, label: 'Cible laser', position: [8.83, 1.35, 3.9], size: [0.18, 0.21, 0.17], yaw: 1 } as Entity);
  },
  reactions: [
    { id: 'laser-cible', label: 'La cible laser est touchée', group, when: [{ on: 'turns-on', entity: LASER_TARGET }],
      do: [{ do: 'sound', cue: 'success' }, { do: 'say', text: 'Cible touchée.', seconds: 2 }] },
    { id: 'laser-slime', label: 'Le slime reçoit un tir : il s’endort 5 s', group, rerun: 'ignore', when: [{ on: 'shot', entity: SLIME }],
      do: [{ do: 'slime', entity: SLIME, order: 'sleep' }, { do: 'wait', seconds: 5 }, { do: 'slime', entity: SLIME, order: 'wake' }] },
  ],
} satisfies ComplexePart;

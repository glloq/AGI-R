import { fixtureRoom } from './helpers';

/** The saved MJ-12 cabinet, before new cabinets started in G1. */
export function legacyCabinetRoom() {
  const room = fixtureRoom('salles/parcours');
  (room.entities as unknown[]).push({
    id: 'cabinet', label: 'Borne d’arcade', position: [1, 0.75, 1], size: [0.62, 1.5, 0.6],
    color: '#ffad38', solid: true, model: 'arcade-cabinet',
    mechanism: { type: 'terminal', prompt: 'Raquettes', answers: ['raquettes'],
      grid: { game: 'paddle', size: 4, seed: 3001, window: { frame: 'arcade' } } },
  });
  return room;
}

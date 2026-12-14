import { expect, it } from 'vitest';
import { audioCost } from '../src/content/resources/audio-cost';
import { soundsForPlay } from '../src/content/sound-export';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { roomSchema } from '../src/content/room-migrations';

it('A1 : le coût audio compte les bruits de fond et leurs réglages', () => {
  const room = acousticLabRoom();
  const cost = audioCost(room);
  expect(cost.loops).toBe(40);
  const without = audioCost({ ...room, entities: room.entities.map(entity => ({ ...entity, soundLoop: undefined })) });
  expect(cost.kib).toBeGreaterThan(without.kib);
});

it('A2 : l’export pour le jeu garde le drapeau d’indice d’un objet qui sonne, et l’ôte d’un objet muet', () => {
  const room = acousticLabRoom();
  const mute = room.entities.find(entity => !entity.mechanism && !entity.soundLoop)!;
  const marked = roomSchema.parse({ ...room, entities: room.entities.map(entity =>
    entity.id === 'alarme' || entity === mute ? { ...entity, soundClue: true } : entity) });
  const played = soundsForPlay(marked).room;
  expect(played.entities.find(entity => entity.id === 'alarme')?.soundClue).toBe(true);
  // An object without a mechanism nor a background noise never sounds: its flag changes nothing in play.
  expect(played.entities.find(entity => entity.id === mute.id)?.soundClue).toBeUndefined();
});

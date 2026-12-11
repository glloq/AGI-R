import { expect, it } from 'vitest';
import { roomJsonSchema } from '../src/apps/room-json-schema';
import { resolvedActionSound } from '../src/audio/action-sounds';
import { DEFAULT_SOUND_TRANSMISSION, spatialSoundGain, soundBarriers } from '../src/audio/occlusion';
import { gameLevel } from '../src/content/game-export';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';

const base = () => createClosedRoom('audit-son', 'Audit sonore', { width: 6, depth: 6, height: 2.4 });

it('préserve les recettes affectées et le silence dans un export autonome', () => {
  const room = roomSchema.parse({ ...base(), settings: {
    actionSounds: { jump: 'son-saut', photo: 'silent' },
    soundLibrary: {
      'son-saut': { label: 'Saut', base: 'hop', recipe: { pitch: 0.7, gain: 1 } },
      'son-libre': { label: 'Inutilisé', base: 'click', recipe: { pitch: 1, gain: 1 } },
    },
  } });
  const result = roomSchema.parse(gameLevel(room).room);
  expect(Object.keys(result.settings?.soundLibrary ?? {})).toEqual(['son-saut']);
  expect(resolvedActionSound(result, 'jump')).toBe('son-saut');
  expect(resolvedActionSound(result, 'photo')).toBeUndefined();
  expect(() => roomSchema.parse({ ...room, settings: { ...room.settings, soundLibrary: {} } })).toThrow(/Variante sonore introuvable/);
});

it('coupe un mur réglé à 0 % et applique la transmission des portes ouvertes', () => {
  const room = roomSchema.parse({ ...base(), entities: [...base().entities, {
    id: 'source', label: 'Source', position: [0, 1, 0], size: [0.2, 0.3, 0.2], color: '#ffffff', solid: false,
    soundReach: 4, soundTransmission: { wall: 0, openDoor: 0.5 },
  }, {
    id: 'porte', label: 'Porte', position: [1, 1, 0], size: [0.2, 2, 2], color: '#ffffff', solid: true,
    mechanism: { type: 'door', travel: [0, 2, 0] },
  }] });
  const source = room.entities.find(entity => entity.id === 'source')!;
  const barriers = soundBarriers(room.entities);
  expect(spatialSoundGain(source, [2, 1, 0], barriers, () => false)).toBe(0);
  expect(spatialSoundGain(source, [2, 1, 0], barriers, () => true)).toBeCloseTo(0.25);
  expect(spatialSoundGain(source, [5, 1, 0], barriers, () => true)).toBe(0);
});

it('un mur laisse passer 20 % par défaut ; un objet encastré dans un mur n’est pas caché par lui (docs/76, réponse 151)', () => {
  const room = roomSchema.parse({ ...base(), entities: [...base().entities, {
    id: 'source', label: 'Source', position: [0, 1, 0], size: [0.2, 0.3, 0.2], color: '#ffffff', solid: false,
  }, {
    id: 'mur-est', label: 'Mur', position: [1, 1, 0], size: [0.2, 2, 4], color: '#ffffff', solid: true, structure: 'wall',
  }, {
    id: 'bouton', label: 'Bouton encastré', position: [1, 1, 1], size: [0.1, 0.1, 0.1], color: '#ffffff', solid: false,
  }] });
  const barriers = soundBarriers(room.entities);
  expect(barriers.map(entity => entity.id)).toContain('mur-est');
  const source = room.entities.find(entity => entity.id === 'source')!;
  expect(spatialSoundGain(source, [2, 1, 0], barriers, () => false)).toBeCloseTo(DEFAULT_SOUND_TRANSMISSION.wall);
  expect(spatialSoundGain(source, [-2, 1, 0], barriers, () => false)).toBe(1);
  // Set into the wall: heard on both sides at full loudness.
  const button = room.entities.find(entity => entity.id === 'bouton')!;
  expect(spatialSoundGain(button, [2, 1, 1], barriers, () => false)).toBe(1);
  expect(spatialSoundGain(button, [-2, 1, 1], barriers, () => false)).toBe(1);
});

it('les anciens niveaux sans structure gardent leurs murs nommés ; un objet structuré n’est jamais jugé sur son nom', () => {
  const wall = { label: 'Mur', position: [1, 1, 0], size: [0.2, 2, 4], color: '#ffffff', solid: true } as const;
  const ids = soundBarriers([{ ...wall, id: 'north' }, { ...wall, id: 'wall-2' }, { ...wall, id: 'west', structure: 'floor' }] as never).map(entity => entity.id);
  expect(ids).toEqual(['north', 'wall-2']);
});

it('expose dans le JSON Schema le format des identifiants de variantes', () => {
  expect(JSON.stringify(roomJsonSchema())).toContain('^son-[a-z0-9][a-z0-9-]{0,47}$');
});

import { expect, test } from 'vitest';
import { ambienceReaction, ambienceRoute, cuesOf, soundKindOf, soundKinds, soundTuned, usageOf, type SoundKind } from '../src/apps/sound-editor/source-kind';
import { complexeRoom } from '../src/content/maps/complexe';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const count = (room: Room, kind: SoundKind) =>
  room.entities.filter(entity => entity.mechanism?.type === 'speaker' && soundKindOf(room, entity) === kind).map(entity => entity.id);

test('Sons : Complexe montre les quatre types de points (interaction, continu, ZIA, ambiance)', () => {
  const room = complexeRoom();
  expect(soundKinds.map(kind => kind.id)).toEqual(['interaction', 'continuous', 'zia', 'ambience']);
  // The hum repeats every 10 s: « continu ». The jingle plays once at the start: « ambiance ».
  expect(count(room, 'continuous')).toEqual(['zia-ventilation', 'musique-couches']);
  expect(count(room, 'ambience')).toEqual(['accueil-jingle']);
  expect(count(room, 'zia')).toEqual(['zia-haut-parleur', 'zia-haut-parleur-accueil', 'zia-haut-parleur-rouge']);
  const door = room.entities.find(entity => entity.mechanism?.type === 'door')!;
  expect(soundKindOf(room, door)).toBe('interaction');
});

test('Sons : un haut-parleur d’ambiance devient « continu » dès que sa réaction le répète, et le reste dans une zone', () => {
  const room = complexeRoom();
  const jingle = room.entities.find(entity => entity.id === 'accueil-jingle')!;
  const others = (room.reactions ?? []).filter(reaction => reaction.id !== 'ambiance-accueil');
  const withRoute = (route?: ReturnType<typeof ambienceReaction>) => roomSchema.parse({ ...room, reactions: route ? [...others, route] : others });

  // Without any reaction: on command, an ambience.
  expect(soundKindOf(withRoute(), jingle)).toBe('ambience');
  const looped = withRoute(ambienceReaction('ambiance-accueil', jingle, { on: 'level-starts' }, 12));
  expect(soundKindOf(looped, jingle)).toBe('continuous');
  expect(ambienceRoute(looped, jingle.id)?.when).toEqual([{ on: 'level-starts' }, { on: 'every', seconds: 12 }]);

  const zone: Entity = { id: 'zone-test', label: 'Zone de test', position: [-4, 1, 0], size: [3, 2, 3], color: '#4cd9ff', solid: false, mechanism: { type: 'zone' } };
  const inZone = (seconds?: number) => roomSchema.parse({ ...room, entities: [...room.entities, zone],
    reactions: [...others, ambienceReaction('ambiance-accueil', jingle, { on: 'turns-on', entity: zone.id }, seconds)] });
  expect(soundKindOf(inZone(), jingle)).toBe('ambience');
  expect(soundKindOf(inZone(8), jingle)).toBe('continuous');
  // Repeated while the zone holds: the reaction carries its condition, as the trigger editor writes it.
  expect(ambienceRoute(inZone(8), jingle.id)?.if).toEqual({ mode: 'all', terms: [{ entity: zone.id, is: true }] });

  // A reaction the author rewrote in Orchestrer (once) is no longer the atelier's: back to « ambiance ».
  const rewritten = withRoute({ ...ambienceReaction('ambiance-accueil', jingle, { on: 'level-starts' }, 12), once: true });
  expect(ambienceRoute(rewritten, jingle.id)).toBeUndefined();
  expect(soundKindOf(rewritten, jingle)).toBe('ambience');
  // Its usage back to an announcement: a voice of ZIA, whatever the reaction.
  expect(soundKindOf(looped, { ...jingle, soundPurpose: undefined })).toBe('zia');
});

test('Sons : une source est « réglée » dès qu’un son, un volume, une portée ou une transmission est posé', () => {
  const room = complexeValidesRoom();
  const plain = room.entities.find(entity => entity.id === 'bouton-sombre')!;
  expect(soundTuned(plain)).toBe(false);
  expect(soundTuned({ ...plain, soundGain: 0.5 })).toBe(true);
  expect(soundTuned({ ...plain, soundReach: 4 })).toBe(true);
  expect(soundTuned({ ...plain, soundCues: { click: 'silent' } })).toBe(true);
  expect(soundTuned({ ...plain, soundTransmission: { wall: 0, openDoor: 1 } })).toBe(true);
  expect(room.entities.filter(soundTuned).map(entity => entity.id).sort()).toEqual(['accueil-jingle', 'bouton-rouge', 'convoyeur-hall-2', 'convoyeur-hall-3', 'convoyeur-hall-4', 'convoyeur-hall-5', 'musique-accueil', 'musique-couches', 'plan-stairs-cage-volee-1', 'plan-stairs-cage-volee-2', 'plan-stairs-cage-volee-3', 'slime-sombre', 'zia-haut-parleur', 'zia-haut-parleur-accueil', 'zia-haut-parleur-rouge', 'zia-ventilation']);
});

test('Sons : chaque son d’une source a son usage, dit par le moment où il joue (SO-U3)', () => {
  const room = complexeValidesRoom();
  const usages = (id: string) => {
    const entity = room.entities.find(item => item.id === id)!;
    return cuesOf(entity).map(cue => usageOf(entity, cue));
  };
  expect(usages('plan-door-porte-rouge')).toEqual(['À l’ouverture', 'À la fermeture']);
  expect(usages('bouton-rouge')).toEqual(['À chaque manœuvre']);
  expect(usages('plaque-rouge')).toEqual(['À l’appui (choc)']);
  expect(usages('terminal')).toEqual(['À la validation']);
  // A speaker: before ZIA's announcement, or at each play of an ambience.
  expect(usages('zia-haut-parleur')).toEqual(['Avant l’annonce']);
  expect(usages('zia-ventilation')).toEqual(['À chaque lecture de l’ambiance']);
});

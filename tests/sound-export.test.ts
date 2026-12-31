import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { resolvedActionSound } from '../src/audio/action-sounds';
import { ACTION_SOUNDS, cueForSignal, resolveCue, type ActionSound } from '../src/audio/cues';
import { DEFAULT_SOUND_TRANSMISSION, soundBarriers, soundPath } from '../src/audio/occlusion';
import { describeGameLevel, gameLevel } from '../src/content/game-export';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { soundsForPlay, USUAL_SOUND_TRANSMISSION } from '../src/content/sound-export';
import { complexeRoom as complexeV1 } from './fixtures/maps/complexe-v1';

type Point = [number, number, number];

/**
 * Everything the game hears of a level, as `apps/session.ts` works it out: for each object and each
 * signal it can send, the sound played (after its assignment), how loud and how muffled at each
 * listening point, doors closed then open; whether a speaker carries ZIA's voice; the sound of each
 * robot action; the recipe behind each sound played.
 */
function heard(room: Room, listeners: readonly Point[]) {
  const barriers = soundBarriers(room.entities);
  const recipe = (key: string | undefined) => key === undefined ? undefined
    : key.startsWith('son-') ? { ...room.settings?.soundLibrary?.[key as `son-${string}`], label: undefined } : room.settings?.audio?.[key as keyof NonNullable<NonNullable<Room['settings']>['audio']>];
  const objects = room.entities.map(entity => {
    const speaker = entity.mechanism?.type === 'speaker' ? entity.mechanism : undefined;
    return {
      id: entity.id,
      voice: speaker ? !entity.soundDecor : undefined,
      signals: ([true, false, 1, 0] as const).map(value => {
        const cue = cueForSignal(entity, value);
        const assigned = cue && resolveCue(cue, entity.soundCues?.[cue]);
        const sounding = Boolean(assigned || (speaker && value === true && speaker.tones));
        // A sound is played only where it is heard (`gain > 0 && sounds.play(…)`): elsewhere, which one it was does not matter.
        return sounding ? listeners.flatMap(listener => [false, true].map(open => {
          const path = soundPath(entity, listener, barriers, () => open);
          return path.gain > 0 ? { ...path, played: assigned, recipe: recipe(assigned) } : 'silence';
        })) : [];
      }),
    };
  });
  const actions = (Object.keys(ACTION_SOUNDS) as ActionSound[]).map(event => {
    const key = resolvedActionSound(room, event);
    return { event, key, recipe: recipe(key) };
  });
  return { objects, actions, recipes: room.settings?.audio };
}

/** Listening points over the level: a grid on each of two heights, inside and around the rooms. */
function listenersOf(room: Room): Point[] {
  const xs = room.entities.map(entity => entity.position[0]);
  const zs = room.entities.map(entity => entity.position[2]);
  const [x0, x1, z0, z1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1];
  const points: Point[] = [];
  for (const height of [0.4, 3.6]) for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) points.push([x0 + (x1 - x0) * i / 6 + 0.013, height, z0 + (z1 - z0) * j / 6 + 0.017]);
  return points;
}

/** A level where every kind of sound setting that changes nothing is written, beside settings that count. */
function cluttered(): Room {
  const base = createClosedRoom('sons-export', 'Sons à l’export', { width: 8, depth: 6, height: 2.4 });
  const box = { size: [0.2, 0.3, 0.2], color: '#ffffff', solid: false };
  return roomSchema.parse({
    ...base,
    settings: {
      actionSounds: { jump: 'hop', photo: 'silent', push: 'son-a' },
      soundLibrary: {
        'son-a': { label: 'Fermeture lourde', base: 'door-close', recipe: { pitch: 0.6, gain: 0.9 } },
        'son-b': { label: 'Pour le décor', base: 'click', recipe: { pitch: 1.2, gain: 1 } },
        'son-c': { label: 'Pour le haut-parleur muet', base: 'chime', recipe: { pitch: 0.8, gain: 1 } },
        'son-d': { label: 'Jamais affectée', base: 'thud', recipe: { pitch: 1, gain: 0.5 } },
      },
    },
    entities: [...base.entities,
      { id: 'cloison', label: 'Cloison', position: [0, 1.2, 0], size: [0.2, 2.4, 4], color: '#ffffff', solid: true, structure: 'wall' },
      // No mechanism: it never sounds, whatever is written on it.
      { ...box, id: 'decor', label: 'Décor', position: [-2, 1, 1], soundGain: 0.5, soundReach: 4, soundTransmission: { wall: 0, openDoor: 0.5 }, soundPurpose: 'ambience', soundCues: { click: 'son-b' } },
      // A door: its volume of 1, its usual transmission and an opening assigned to itself say nothing.
      { id: 'porte', label: 'Porte', position: [0, 1, 2.6], size: [0.2, 2, 1.2], color: '#ffffff', solid: true, mechanism: { type: 'door', travel: [0, 2, 0] },
        soundGain: 1, soundReach: 6, soundTransmission: { wall: 0.2, openDoor: 1, floor: 0.2 }, soundCues: { 'door-open': 'door-open', 'door-close': 'son-a' } },
      // A muted decor speaker: never heard, but still not a voice of ZIA.
      { ...box, id: 'muet', label: 'Haut-parleur muet', position: [2, 2, -2], mechanism: { type: 'speaker', message: 'Muet.', tones: '13', seconds: 1 },
        soundGain: 0, soundReach: 5, soundTransmission: { wall: 0.5, openDoor: 1 }, soundPurpose: 'ambience', soundDecor: true, soundCues: { chime: 'son-c' } },
      // A speaker whose walls are its own: only the usual floor share goes.
      { ...box, id: 'annonce', label: 'Haut-parleur', position: [-3, 2, -2], mechanism: { type: 'speaker', message: 'Annonce.', tones: '24', seconds: 1 },
        soundGain: 0.6, soundReach: 5, soundTransmission: { wall: 0.5, openDoor: 1, floor: 0.2 } },
      // A lamp tuned for good: nothing to take off.
      { ...box, id: 'lampe', label: 'Lampe', position: [3, 2, 2], mechanism: { type: 'light', kind: 'point' }, soundGain: 0.4, soundReach: 3, soundTransmission: { wall: 0, openDoor: 0.5, floor: 0.6 }, soundCues: { lamp: 'silent' } },
    ],
  });
}

test('la transmission habituelle de l’export est celle du jeu', () => {
  expect(USUAL_SOUND_TRANSMISSION).toEqual(DEFAULT_SOUND_TRANSMISSION);
});

test('l’export retire des sons ce qui ne change rien en jeu, et rien d’autre (SO-U12)', () => {
  const room = cluttered();
  const before = JSON.stringify(room);
  const { room: played, removed } = soundsForPlay(room);
  // Pure: the level given is left as it was.
  expect(JSON.stringify(room)).toBe(before);
  const sound = (id: string) => {
    const { soundCues, soundGain, soundReach, soundTransmission, soundPurpose, soundDecor } = played.entities.find(entity => entity.id === id)!;
    return JSON.parse(JSON.stringify({ soundCues, soundGain, soundReach, soundTransmission, soundPurpose, soundDecor })) as Record<string, unknown>;
  };
  expect(sound('decor')).toEqual({});
  expect(sound('porte')).toEqual({ soundReach: 6, soundCues: { 'door-close': 'son-a' } });
  expect(sound('muet')).toEqual({ soundGain: 0, soundDecor: true });
  expect(sound('annonce')).toEqual({ soundGain: 0.6, soundReach: 5, soundTransmission: { wall: 0.5, openDoor: 1 } });
  expect(sound('lampe')).toEqual({ soundGain: 0.4, soundReach: 3, soundTransmission: { wall: 0, openDoor: 0.5, floor: 0.6 }, soundCues: { lamp: 'silent' } });
  // The level: a jump assigned to its own sound goes; « aucun son » and a variant stay.
  expect(played.settings?.actionSounds).toEqual({ photo: 'silent', push: 'son-a' });
  // Variants: the one still assigned stays, without its name; those of the decor, of the muted speaker and of nothing go.
  expect(played.settings?.soundLibrary).toEqual({ 'son-a': { label: '-', base: 'door-close', recipe: { pitch: 0.6, gain: 0.9 } } });
  // decor 5, door 3, muted speaker 4, the floor share of the speaker 1, the jump 1.
  expect(removed).toEqual({ merged: 0, variants: 3, settings: 14, files: 0 });
  // The other objects are the same objects, not copies.
  expect(played.entities.find(entity => entity.id === 'lampe')).toBe(room.entities.find(entity => entity.id === 'lampe'));
  // The result is a valid level, and a second pass finds nothing more.
  expect(() => roomSchema.parse(played)).not.toThrow();
  const again = soundsForPlay(played);
  expect(again.removed).toEqual({ merged: 0, variants: 0, settings: 0, files: 0 });
  expect(again.room).toBe(played);
});

test('le niveau exporté s’entend comme l’original : mêmes sons, mêmes volumes, mêmes murs', () => {
  const rooms: [string, Room][] = [
    ['encombré', cluttered()],
    ['complexe', complexeRoom()],
    ['complexe-v1', roomSchema.parse(complexeV1())],
    ['haut-parleurs', roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/haut-parleurs.json', 'utf8')))],
  ];
  for (const [name, room] of rooms) {
    const listeners = listenersOf(room);
    const level = gameLevel(room);
    const exported = roomSchema.parse(level.room);
    // What stays out behind closed walls (docs/157) says nothing.
    const [original, whole] = [heard({ ...room, entities: room.entities.filter(entity => !level.reach.entities.has(entity.id)) }, listeners), heard(room, listeners)];
    expect(whole.objects.filter(object => level.reach.entities.has(object.id)).flatMap(object => object.signals.flat()), name).toEqual([]);
    expect(original.objects, name).toEqual(whole.objects.filter(object => !level.reach.entities.has(object.id)));
    expect(heard(exported, listeners), name).toEqual(original);
    // The comparison is not empty: sounds are played, some heard, some through a wall.
    const paths = original.objects.flatMap(object => object.signals.flat());
    expect(paths.some(path => path !== 'silence'), name).toBe(true);
    // The fixture of the speakers has no reach and no wall: heard everywhere, never muffled.
    if (name === 'haut-parleurs') continue;
    expect(paths.some(path => path === 'silence'), name).toBe(true);
    expect(paths.some(path => path !== 'silence' && path.muffled), name).toBe(true);
  }
// Four whole levels heard from every room: 1 to 2 s here, just over the default 5 s on a loaded CI runner.
}, 30_000);

test('Complexe à l’export : le type des points du Plan sonore reste au Lab, le compte rendu dit ce qui est retiré', () => {
  const room = complexeRoom();
  expect(room.entities.filter(entity => entity.soundPurpose).map(entity => entity.id)).toEqual(['accueil-jingle', 'zia-ventilation', 'musique-couches']);
  const level = gameLevel(room);
  expect(level.room.entities.some(entity => entity.soundPurpose)).toBe(false);
  expect(level.room.entities.filter(entity => entity.soundDecor).map(entity => entity.id)).toEqual(['accueil-jingle', 'zia-ventilation', 'musique-couches']);
  expect(level.room.entities.find(entity => entity.id === 'accueil-jingle')!.soundReach).toBe(8);
  expect(level.room.settings?.soundLibrary?.['son-carton']).toEqual({ label: '-', base: 'thud', recipe: { pitch: 0.7, gain: 0.8 } });
  // Audio v2: the belt's phases and the button's composed click are heard: kept.
  expect(Object.keys(level.room.settings?.soundLibrary ?? {})).toHaveLength(5);
  expect(level.removed).toMatchObject({ soundVariants: 0, soundSettings: 3 });
  expect(describeGameLevel(level)).toContain('3 réglage(s) de son sans effet');

  const cluttering = gameLevel(cluttered());
  expect(cluttering.removed).toMatchObject({ soundVariants: 3, soundSettings: 14 });
  expect(describeGameLevel(cluttering)).toMatch(/3 variante\(s\) sonore\(s\), 14 réglage\(s\) de son sans effet$/);
});

test('un objet sans mécanisme qui a un bruit de fond garde sa portée et son volume à l’export (SO-U6)', () => {
  const base = createClosedRoom('bruit-export', 'Bruit à l’export', { width: 8, depth: 6, height: 2.4 });
  const noise = { id: 'souffle', label: 'Souffle', position: [1, 1, 1] as [number, number, number], size: [0.4, 0.4, 0.4] as [number, number, number],
    color: '#888888', solid: false, soundLoop: { kind: 'vent' as const }, soundReach: 4, soundGain: 0.5 };
  const room = roomSchema.parse({ ...base, entities: [...base.entities, noise] }) as Room;
  const kept = soundsForPlay(room).room.entities.find(entity => entity.id === 'souffle')!;
  expect(kept).toMatchObject({ soundLoop: { kind: 'vent' }, soundReach: 4, soundGain: 0.5 });
});

test('un point sonore (haut-parleur avec bruit de fond) peut être en coulisses, pas un haut-parleur muet (SO-U6)', () => {
  const room = complexeRoom();
  const ventilation = room.entities.find(entity => entity.id === 'zia-ventilation')!;
  // Complexe's floor ventilation is one: nothing to see, only its hum.
  expect(ventilation).toMatchObject({ backstage: true, solid: false, soundLoop: { kind: 'ventilation' } });
  const point = { ...ventilation, id: 'point-sonore' };
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, point] }).success).toBe(true);
  const silent: Record<string, unknown> = { ...point };
  delete silent.soundLoop;
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, silent] }).success).toBe(false);
});

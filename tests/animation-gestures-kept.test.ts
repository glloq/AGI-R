import { describe, expect, test } from 'vitest';
import { setAmbiance, ambiancePresets, ambianceRefusal } from '../src/content/ambiance';
import { addCamera, exportLibrary, importLibrary, reassignEntity, removeCamera, removeClip, removeEntityReferences, retargetClip } from '../src/content/animation/edit';
import { GESTURE_LIMITS, type RobotGesture } from '../src/content/animation/gesture';
import { animationLibrarySchema, type AnimationClip, type Animations } from '../src/content/animation/schema';
import { roomSchema } from '../src/content/room-migrations';
import { animatedRoom, light, prop } from './animation-helpers';

/**
 * Les gestes de R-01 (`animations.gestures`, docs/36 § 12) ne sont ni des clips ni des caméras :
 * aucune modification des animations ou de la salle ne doit les perdre en passant.
 */
const nod: RobotGesture = { id: 'nod', label: 'Hoche', keys: [{ t: 0 }, { t: 0.5, headPitch: -30 }, { t: 1 }] };
const clip = (id: string, target: string): AnimationClip => ({
  id, label: id, duration: 2, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0,
  tracks: [
    { id: 'k', type: 'keys', enabled: true, targets: [target], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [1, 0, 0] }] },
    { id: 'r', type: 'robot', enabled: true, actions: [{ t: 0.5, do: 'gesture', gesture: 'nod' }] },
  ],
});
const base = (): Animations => {
  const withCamera = addCamera({ clips: [clip('a', 'box'), clip('b', 'other')], cameras: [], gestures: [nod] }, { label: 'Vue', position: [0, 2, 0], target: [0, 0, 0], fov: 50 } as never);
  return withCamera.animations;
};

describe('Gestes gardés par toutes les modifications des animations', () => {
  test('objet supprimé, pistes réattribuées, copie retargetée, caméra supprimée', () => {
    const animations = base();
    expect(animations.gestures).toEqual([nod]);
    expect(removeEntityReferences(animations, new Set(['box'])).gestures).toEqual([nod]);
    expect(reassignEntity(animations, 'box', 'other').gestures).toEqual([nod]);
    expect(retargetClip(animations, 'a', new Map([['box', 'other']]))!.animations.gestures).toEqual([nod]);
    expect(removeCamera(animations, animations.cameras[0]!.id).gestures).toEqual([nod]);
  });

  test('clip supprimé (avec ses objets lecteurs) : la salle garde ses gestes et reste valide', () => {
    const room = animatedRoom({ entities: [prop('box', [1, 0.2, 1]), prop('other', [2, 0.2, 2])], animations: base() });
    const { room: next } = removeClip(room, 'a');
    expect(next.animations?.gestures).toEqual([nod]);
    expect(roomSchema.safeParse(next).success).toBe(true);
  });

  test('ambiance posée puis retirée : les gestes de la salle restent', () => {
    const room = animatedRoom({ entities: [light('lamp')], animations: { clips: [], cameras: [], gestures: [nod] } });
    const lamp = room.entities.find(item => item.id === 'lamp')!;
    const preset = ambiancePresets.find(item => !ambianceRefusal(room, lamp, item))!;
    const set = setAmbiance(room, 'lamp', preset, 'always');
    expect(set.animations?.gestures).toEqual([nod]);
    expect(setAmbiance(set, 'lamp', undefined, 'always').animations?.gestures).toEqual([nod]);
  });

  test('import d’une bibliothèque : les gestes déjà dans la salle restent', () => {
    const animations = base();
    const library = exportLibrary({ clips: [clip('c', 'box')], cameras: [] });
    const { animations: next } = importLibrary(animations, library, new Set(['box', 'other']));
    expect(next.gestures).toEqual([nod]);
    expect(next.clips.map(item => item.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('Fichier d’échange des animations v2 : les gestes voyagent avec les clips', () => {
  const wave: RobotGesture = { id: 'wave', label: 'Salut', keys: [{ t: 0 }, { t: 0.6, yaw: 40 }] };
  const source = (): Animations => ({ clips: [clip('a', 'box'), { ...clip('b', 'box'), tracks: [] }], cameras: [], gestures: [nod, wave] });

  test('un clip exporté emporte les gestes qu’il joue ; un geste s’exporte seul ; la salle entière les emporte tous', () => {
    const one = animationLibrarySchema.parse(exportLibrary(source(), ['a']));
    expect(one.version).toBe(2);
    expect(one.gestures.map(gesture => gesture.id)).toEqual(['nod']);
    expect(exportLibrary(source(), ['b']).gestures).toEqual([]);
    const alone = exportLibrary(source(), [], ['wave']);
    expect(alone.clips).toEqual([]);
    expect(alone.gestures.map(gesture => gesture.id)).toEqual(['wave']);
    expect(exportLibrary(source()).gestures.map(gesture => gesture.id)).toEqual(['nod', 'wave']);
  });

  test('importés : renommés si l’identifiant est pris, l’action « Geste » suit ; la salle reste valide', () => {
    const library = animationLibrarySchema.parse(JSON.parse(JSON.stringify(exportLibrary(source(), ['a']))));
    // The room already has its own « nod », different.
    const own: RobotGesture = { id: 'nod', label: 'Autre', keys: [{ t: 0 }, { t: 1, roll: 5 }] };
    const room = animatedRoom({ entities: [prop('box', [1, 0.2, 1])], animations: { clips: [], cameras: [], gestures: [own] } });
    const { animations, report } = importLibrary(room.animations, library, new Set(['box']));
    expect(report.gestures).toEqual(['nod-2']);
    expect(animations.gestures?.map(gesture => gesture.id)).toEqual(['nod', 'nod-2']);
    const robot = animations.clips[0]!.tracks.find(track => track.type === 'robot');
    expect(robot && robot.type === 'robot' && robot.actions[0]).toMatchObject({ do: 'gesture', gesture: 'nod-2' });
    expect(roomSchema.safeParse({ ...room, animations }).success).toBe(true);
  });

  test('un fichier v1 (sans gestes) est toujours lu ; une action vers un geste absent est retirée et signalée', () => {
    const v1 = { kind: 'agi-r-animations', version: 1, clips: [clip('a', 'box')], cameras: [] };
    const library = animationLibrarySchema.parse(v1);
    expect(library.gestures).toEqual([]);
    const room = animatedRoom({ entities: [prop('box', [1, 0.2, 1])], animations: undefined });
    const { animations, report } = importLibrary(room.animations, library, new Set(['box']));
    expect(animations.clips[0]!.tracks.map(track => track.type)).toEqual(['keys']);
    expect(report.dropped.join(' ')).toContain('sans geste');
    expect(roomSchema.safeParse({ ...room, animations }).success).toBe(true);
    // Same id already in the room and absent from the file: the room's gesture is played.
    const there = animatedRoom({ entities: [prop('box', [1, 0.2, 1])], animations: { clips: [], cameras: [], gestures: [nod] } });
    const kept = importLibrary(there.animations, library, new Set(['box'])).animations;
    expect(kept.clips[0]!.tracks.map(track => track.type)).toEqual(['keys', 'robot']);
  });

  test('jamais plus de gestes que la limite dans la salle : le surplus est signalé, pas importé', () => {
    const many = Array.from({ length: GESTURE_LIMITS.gestures - 1 }, (_, index): RobotGesture => ({ id: `g${index}`, label: `G${index}`, keys: [{ t: 0 }, { t: 1, yaw: index }] }));
    const library = exportLibrary({ clips: [], cameras: [], gestures: [nod, wave] }, [], ['nod', 'wave']);
    const { animations, report } = importLibrary({ clips: [], cameras: [], gestures: many }, library, new Set());
    expect(animations.gestures).toHaveLength(GESTURE_LIMITS.gestures);
    expect(report.gestures).toEqual(['nod']);
    expect(report.dropped.join(' ')).toContain('« Salut »');
  });
});

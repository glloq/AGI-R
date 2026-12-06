import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { animationLibrarySchema, type AnimationClip, type Animations, type TrackOf } from '../src/content/animation/schema';
import {
  addCamera, addClip, addTrack, appendTracks, clipReferences, copyItems, deleteItems, duplicateClip, duplicateItems, duplicateTrack, entityUsage, exportLibrary, freshId, importLibrary,
  addItem, keyPose, moveItems, moveTrack, neighbourTime, newClip, pasteItems, poseTrack, replaceItem, reassignEntity, removeCamera, removeClip, removeEntityReferences, renameClip, resizeClip, retargetClip,
  reverseItems, scaleItems, setKey, setStagger, timedItems,
} from '../src/content/animation/edit';
import { animationPresets, presetRefusal } from '../src/content/animation/presets';
import { trackConflicts } from '../src/apps/animation-editor/conflicts';
import { animatedRoom, light, logic, prop } from './animation-helpers';

const keysTrack = (id: string, target: string, times: number[]): TrackOf<'keys'> =>
  ({ id, type: 'keys', enabled: true, targets: [target], property: 'motion.offset', keys: times.map(t => ({ t, v: [t, 0, 0] })) });
const clipOf = (tracks: AnimationClip['tracks'], more: Partial<AnimationClip> = {}): AnimationClip =>
  ({ id: 'c', label: 'C', duration: 4, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0, tracks, ...more });
const pick = (track: string, ...indexes: number[]) => new Map([[track, new Set(indexes)]]);
const times = (clip: AnimationClip, track = 'k') => timedItems(clip.tracks.find(item => item.id === track)!).map(item => item.t);

test('un identifiant stable se déduit du nom et reste unique', () => {
  expect(freshId('Porte du sas n°2', [])).toBe('porte-du-sas-n-2');
  expect(freshId('Éclairage', ['eclairage', 'eclairage-2'])).toBe('eclairage-3');
  expect(freshId('123', [])).toBe('animation');
});

test('une clé se pose, se remplace et reste triée', () => {
  let track = keysTrack('k', 'a', [0, 2]);
  track = setKey(track, 1, [5, 0, 0], 'ease-in');
  expect(track.keys.map(key => key.t)).toEqual([0, 1, 2]);
  expect(track.keys[1]).toEqual({ t: 1, v: [5, 0, 0], ease: 'ease-in' });
  // Same time: the value is replaced, the interpolation of the key is kept.
  track = setKey(track, 1.00004, [6, 0, 0]);
  expect(track.keys).toHaveLength(3);
  expect(track.keys[1]).toEqual({ t: 1, v: [6, 0, 0], ease: 'ease-in' });
});

test('déplacer, dupliquer, inverser, étirer et supprimer des clés', () => {
  const clip = clipOf([keysTrack('k', 'a', [0, 1, 2, 3])]);
  const moved = moveItems(clip, pick('k', 1, 2), 0.5);
  expect(times(moved.clip)).toEqual([0, 1.5, 2.5, 3]);
  expect([...moved.selection.get('k')!]).toEqual([1, 2]);
  // The block stops at the end of the clip instead of squeezing.
  expect(times(moveItems(clip, pick('k', 2, 3), 5).clip)).toEqual([0, 1, 3, 4]);
  // A moved key replaces the one it lands on.
  expect(times(moveItems(clip, pick('k', 1), 1).clip)).toEqual([0, 2, 3]);
  const copied = duplicateItems(clip, pick('k', 0, 1), 0.5);
  expect(times(copied.clip)).toEqual([0, 0.5, 1, 1.5, 2, 3]);
  const reversed = reverseItems(clip, pick('k', 1, 2, 3));
  expect((reversed.tracks[0] as TrackOf<'keys'>).keys.map(key => (key.v as number[])[0])).toEqual([0, 3, 2, 1]);
  expect(times(scaleItems(clip, pick('k', 1, 2, 3), 0.5))).toEqual([0, 1, 1.5, 2]);
  expect(times(deleteItems(clip, pick('k', 0, 3)))).toEqual([1, 2]);
  // Deleting every key deletes the track; a locked track is left alone.
  expect(deleteItems(clip, pick('k', 0, 1, 2, 3)).tracks).toHaveLength(0);
  const locked = clipOf([{ ...keysTrack('k', 'a', [0, 1]), locked: true }]);
  expect(deleteItems(locked, pick('k', 0, 1))).toEqual(locked);
  expect(moveItems(locked, pick('k', 0), 1).clip).toEqual(locked);
});

test('copier puis coller des clés à la tête de lecture', () => {
  const clip = clipOf([keysTrack('k', 'a', [0, 1]), keysTrack('other', 'b', [0])]);
  const clipboard = copyItems(clip, pick('k', 0, 1))!;
  const pasted = pasteItems(clip, clipboard, 2);
  expect(times(pasted.clip)).toEqual([0, 1, 2, 3]);
  expect(times(pasted.clip, 'other')).toEqual([0]);
  // What would fall after the end is not pasted.
  expect(times(pasteItems(clip, clipboard, 3.5).clip)).toEqual([0, 1, 3.5]);
});

test('changer la durée d’une animation étire ou coupe son contenu', () => {
  const clip = clipOf([keysTrack('k', 'a', [0, 2, 4]), { id: 'b', type: 'behaviour', enabled: true, targets: ['a'], property: 'transform.rotation', behaviour: 'spin', params: {}, start: 1, end: 3 }], { markers: [{ t: 3, label: 'fin' }] });
  const stretched = resizeClip(clip, 2, true);
  expect(times(stretched)).toEqual([0, 1, 2]);
  expect(stretched.tracks[1]).toMatchObject({ start: 0.5, end: 1.5 });
  expect(stretched.markers).toEqual([{ t: 1.5, label: 'fin' }]);
  const cut = resizeClip(clip, 2, false);
  expect(times(cut)).toEqual([0, 2]);
  expect(cut.tracks[1]).toMatchObject({ start: 1, end: 2 });
  expect(cut.markers).toBeUndefined();
});

test('clé précédente et suivante, marqueurs compris', () => {
  const clip = clipOf([keysTrack('k', 'a', [0.5, 2])], { markers: [{ t: 1, label: 'm' }] });
  expect(neighbourTime(clip, 0.5, 1)).toBe(1);
  expect(neighbourTime(clip, 2, 1)).toBe(4);
  expect(neighbourTime(clip, 0.5, -1)).toBe(0);
  expect(neighbourTime(clip, 4, 1)).toBe(4);
});

test('pistes : dupliquer, ordonner, décaler les cibles', () => {
  let clip = clipOf([keysTrack('k', 'a', [0, 1]), { id: 's', type: 'signal', enabled: true, channel: 'pret', kind: 'boolean', keys: [{ t: 0, v: false }] }]);
  const copy = duplicateTrack(clip, 's')!;
  expect(copy.clip.tracks.map(track => track.id)).toEqual(['k', 's', 's-2']);
  expect((copy.clip.tracks[2] as TrackOf<'signal'>).channel).toBe('pret-2');
  clip = moveTrack(copy.clip, 's-2', -2);
  expect(clip.tracks.map(track => track.id)).toEqual(['s-2', 'k', 's']);
  clip = setStagger(clip, new Set(['k', 's']), { mode: 'fixed', step: 0.2 });
  expect((clip.tracks[1] as TrackOf<'keys'>).stagger).toEqual({ mode: 'fixed', step: 0.2 });
  expect('stagger' in clip.tracks[2]!).toBe(false);
  clip = setStagger(clip, new Set(['k']), undefined);
  expect('stagger' in clip.tracks[1]!).toBe(false);
});

const door = () => animatedRoom({
  entities: [prop('door', [2, 0.5, -2], [1, 1, 0.2], true), prop('lamp', [0, 1, 0]), light('spot'),
    logic('ctrl', { type: 'animation', clip: 'open' }), logic('state', { type: 'animation-state', clip: 'open', read: 'done' }), logic('gate', { type: 'or' })],
  links: [{ from: 'state', to: 'gate', input: 'a' }],
  animations: {
    clips: [
      { id: 'open', label: 'Ouverture', duration: 2, tracks: [{ id: 'k', type: 'keys', targets: ['door'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [1, 0, 0] }] }] },
      { id: 'show', label: 'Spectacle', duration: 6, tracks: [
        { id: 'e', type: 'events', events: [{ t: 0, do: 'play', clip: 'open' }, { t: 1, do: 'sound', cue: 'click' }, { t: 2, do: 'wait', signal: 'gate' }] },
        { id: 'sub', type: 'sub', clip: 'open', at: 3 },
        { id: 'glow', type: 'keys', targets: ['lamp', 'door'], property: 'material.emission', keys: [{ t: 0, v: 0 }, { t: 6, v: 1 }] },
        { id: 'cam', type: 'camera', shots: [{ t: 0, camera: 'wide' }] },
      ] },
    ],
    cameras: [{ id: 'wide', label: 'Plan large', position: [0, 2, 3], target: [0, 0.5, 0], follow: 'door' }],
  },
});

test('supprimer une animation retire ce qui la nommait : événements, sous-séquences, blocs logiques et leurs liens', () => {
  const room = roomSchema.parse(door());
  expect(clipReferences(room.animations!, 'open')).toEqual(['show']);
  const { room: next, removed } = removeClip(room, 'open');
  expect(removed.sort()).toEqual(['ctrl', 'state']);
  const parsed = roomSchema.parse(next);
  expect(parsed.animations!.clips.map(clip => clip.id)).toEqual(['show']);
  expect(parsed.animations!.clips[0]!.tracks.map(track => track.id)).toEqual(['e', 'glow', 'cam']);
  expect((parsed.animations!.clips[0]!.tracks[0] as TrackOf<'events'>).events.map(event => event.do)).toEqual(['sound', 'wait']);
  expect(parsed.links).toEqual([]);
});

test('renommer une animation suit dans les pistes et les blocs logiques', () => {
  const room = roomSchema.parse(renameClip(roomSchema.parse(door()), 'open', 'ouverture'));
  expect(room.entities.find(entity => entity.id === 'ctrl')!.mechanism).toMatchObject({ clip: 'ouverture' });
  const show = room.animations!.clips[1]!;
  expect((show.tracks[0] as TrackOf<'events'>).events[0]).toMatchObject({ clip: 'ouverture' });
  expect(show.tracks[1]).toMatchObject({ clip: 'ouverture' });
});

test('supprimer ou remplacer un objet : usages listés, pistes nettoyées ou réattribuées', () => {
  const room = roomSchema.parse(door());
  expect(entityUsage(room.animations, 'door').map(use => use.label)).toEqual(['Ouverture › Déplacement', 'Spectacle › Émission', 'Caméra « Plan large »']);
  const cleaned = removeEntityReferences(room.animations!, new Set(['door', 'gate']));
  expect(cleaned.clips[0]!.tracks).toHaveLength(0);
  expect((cleaned.clips[1]!.tracks[2] as TrackOf<'keys'>).targets).toEqual(['lamp']);
  expect((cleaned.clips[1]!.tracks[0] as TrackOf<'events'>).events.map(event => event.do)).toEqual(['play', 'sound']);
  expect(cleaned.cameras[0]!.follow).toBeUndefined();
  const moved = reassignEntity(room.animations!, 'door', 'lamp');
  expect((moved.clips[0]!.tracks[0] as TrackOf<'keys'>).targets).toEqual(['lamp']);
  // Both targets become the same entity: it is named once.
  expect((moved.clips[1]!.tracks[2] as TrackOf<'keys'>).targets).toEqual(['lamp']);
  expect(moved.cameras[0]!.follow).toBe('lamp');
});

test('dupliquer une animation, ou la copier pour d’autres objets', () => {
  const animations = roomSchema.parse(door()).animations!;
  const copy = duplicateClip(animations, 'open')!;
  expect(copy.id).toBe('ouverture-copie');
  expect(copy.animations.clips[2]).toMatchObject({ label: 'Ouverture copie', autoplay: false });
  const other = retargetClip(animations, 'open', new Map([['door', 'lamp']]), 'Ouverture lampe')!;
  expect((other.animations.clips[2]!.tracks[0] as TrackOf<'keys'>).targets).toEqual(['lamp']);
  expect((other.animations.clips[0]!.tracks[0] as TrackOf<'keys'>).targets).toEqual(['door']);
});

test('bibliothèque : l’export emporte les animations et caméras nécessaires, l’import renomme et signale', () => {
  const animations = roomSchema.parse(door()).animations!;
  const library = animationLibrarySchema.parse(JSON.parse(JSON.stringify(exportLibrary(animations, ['show']))));
  // « show » plays « open » and films with « wide »: both travel with it.
  expect(library.clips.map(clip => clip.id).sort()).toEqual(['open', 'show']);
  expect(library.cameras.map(camera => camera.id)).toEqual(['wide']);
  // Imported into the same room: every id is renamed, references follow.
  const again = importLibrary(animations, library, new Set(['door', 'lamp', 'gate']));
  expect(again.report.clips).toEqual(['open-2', 'show-2']);
  expect(again.report.cameras).toEqual(['wide-2']);
  const show = again.animations.clips.find(clip => clip.id === 'show-2')!;
  expect((show.tracks[0] as TrackOf<'events'>).events[0]).toMatchObject({ clip: 'open-2' });
  expect(show.tracks.find(track => track.type === 'camera')).toMatchObject({ shots: [{ t: 0, camera: 'wide-2' }] });
  roomSchema.parse({ ...door(), animations: again.animations });
  // Into a room without these objects: tracks are dropped and reported, or given to the selection.
  const elsewhere = importLibrary(undefined, library, new Set(['crate']));
  expect(elsewhere.report.dropped).toEqual(['Ouverture › Déplacement (cible absente de la salle)', 'Spectacle › Émission (cible absente de la salle)']);
  expect(elsewhere.animations.cameras[0]!.follow).toBeUndefined();
  const given = importLibrary(undefined, library, new Set(['crate']), ['crate']);
  expect(given.report).toMatchObject({ dropped: [], retargeted: 2 });
  expect((given.animations.clips[0]!.tracks[0] as TrackOf<'keys'>).targets).toEqual(['crate']);
});

test('caméras : ajouter, puis supprimer avec les plans qui s’en servaient', () => {
  const animations = roomSchema.parse(door()).animations!;
  const added = addCamera(animations, { label: 'Gros plan', position: [1, 1, 1], target: [0, 0, 0], fov: 40, roll: 0, orbit: 0 });
  expect(added.id).toBe('gros-plan');
  const removed = removeCamera(added.animations, 'wide');
  expect(removed.cameras.map(camera => camera.id)).toEqual(['gros-plan']);
  expect(removed.clips[1]!.tracks.some(track => track.type === 'camera')).toBe(false);
});

test('chaque modèle de comportement donne une animation valide sur un objet qui l’accepte', () => {
  const entities = [prop('deco', [1, 1, 1]), prop('solid', [-1, 0.5, 1], [1, 1, 0.2], true), light('lamp', [0, 2.6, 0], true)];
  const room = roomSchema.parse(animatedRoom({ entities }));
  const targets = room.entities.filter(entity => ['deco', 'solid', 'lamp'].includes(entity.id));
  for (const preset of animationPresets) {
    const accepted = targets.filter(entity => presetRefusal(preset, entity, false) === undefined);
    expect(accepted.length, preset.id).toBeGreaterThan(0);
    let animations: Animations | undefined;
    for (const subset of [accepted, accepted.slice(0, 1)]) {
      const built = preset.build(subset);
      // Tracks only name entities that accept their property (a light has no material to fade).
      const tracks = built.tracks.filter(track => track.type !== 'keys' && track.type !== 'behaviour' ? true : track.targets.length > 0);
      animations = addClip(undefined, newClip(undefined, preset.label, { ...built, tracks }));
      const parsed = roomSchema.safeParse({ ...room, animations });
      expect(parsed.success ? '' : `${preset.id} : ${JSON.stringify(parsed.error.issues[0])}`).toBe('');
    }
  }
  const lamp = targets.find(entity => entity.id === 'lamp')!;
  expect(presetRefusal(animationPresets.find(preset => preset.id === 'scroll')!, lamp, false)).toBeUndefined();
  const wall = { ...targets[0]!, id: 'wall', structure: 'wall' };
  expect(presetRefusal(animationPresets.find(preset => preset.id === 'fan')!, wall, false)).toMatch(/murs/);
});

test('une piste ajoutée garde l’ordre demandé', () => {
  const clip = addTrack(clipOf([keysTrack('a', 'x', [0]), keysTrack('b', 'x', [0])]), keysTrack('c', 'x', [0]), 1);
  expect(clip.tracks.map(track => track.id)).toEqual(['a', 'c', 'b']);
});

test('une pose devient des clés : piste créée depuis le repos, clé ajoutée ou remplacée ensuite', () => {
  const empty = clipOf([]);
  // First pose at 1 s: the new track starts from the resting value, so the object moves from its place to the pose.
  const first = keyPose(empty, new Map([['a', new Map([['motion.offset', [0.5, 0, 0]]])]]), 1)!;
  const track = first.tracks[0] as TrackOf<'keys'>;
  expect(track).toMatchObject({ type: 'keys', targets: ['a'], property: 'motion.offset' });
  expect(track.keys).toEqual([{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0.5, 0, 0] }]);
  // A second pose goes to the same track; one at an existing time replaces its value.
  const second = keyPose(first, new Map([['a', new Map([['motion.offset', [1, 0, 0]]])]]), 2)!;
  const third = keyPose(second, new Map([['a', new Map([['motion.offset', [0.25, 0, 0]]])]]), 1)!;
  expect(third.tracks).toHaveLength(1);
  expect((third.tracks[0] as TrackOf<'keys'>).keys.map(key => [key.t, (key.v as number[])[0]])).toEqual([[0, 0], [1, 0.25], [2, 1]]);
  // A pose at the very start is one key; several properties give several tracks.
  const both = keyPose(empty, new Map([['a', new Map<'motion.offset' | 'transform.rotation', number[]>([['motion.offset', [0, 0.2, 0]], ['transform.rotation', [0, 90, 0]]])]]), 0)!;
  expect(both.tracks.map(item => (item as TrackOf<'keys'>).keys.length)).toEqual([1, 1]);
  expect(new Set(both.tracks.map(item => item.id)).size).toBe(2);
});

test('la piste d’une pose : celle de l’objet seul d’abord, jamais une piste verrouillée, et la limite de pistes est respectée', () => {
  const shared = { ...keysTrack('shared', 'a', [0]), targets: ['a', 'b'] };
  const own = keysTrack('own', 'a', [0]);
  expect(poseTrack(clipOf([shared, own]), 'a', 'motion.offset')?.id).toBe('own');
  expect(poseTrack(clipOf([shared]), 'a', 'motion.offset')?.id).toBe('shared');
  expect(poseTrack(clipOf([{ ...own, locked: true }]), 'a', 'motion.offset')).toBeUndefined();
  expect(poseTrack(clipOf([own]), 'a', 'transform.rotation')).toBeUndefined();
  const full = clipOf(Array.from({ length: 32 }, (_, index) => keysTrack(`k${index}`, 'z', [0])));
  expect(keyPose(full, new Map([['a', new Map([['motion.offset', [1, 0, 0]]])]]), 1)).toBeUndefined();
});

test('remplacer ou ajouter un élément garde la piste triée', () => {
  const track = keysTrack('k', 'a', [0, 1, 2]);
  const moved = replaceItem(track, 0, { ...track.keys[0]!, t: 1.5 }) as TrackOf<'keys'>;
  expect(moved.keys.map(key => key.t)).toEqual([1, 1.5, 2]);
  const events: AnimationClip['tracks'][number] = { id: 'e', type: 'events', enabled: true, events: [{ t: 1, do: 'sound', cue: 'click' }] };
  const added = addItem(events, { t: 0.5, do: 'react', mood: 'yes' } as never);
  expect(timedItems(added).map(item => item.t)).toEqual([0.5, 1]);
  // An item added at a taken time replaces the one there.
  expect(timedItems(addItem(added, { t: 1, do: 'sound', cue: 'thud' } as never))).toHaveLength(2);
});

test('un comportement prêt à l’emploi s’ajoute à une animation existante : identifiants uniques, durée allongée au besoin, limite de pistes tenue', () => {
  const room = roomSchema.parse(animatedRoom({ entities: [prop('pales', [0, 1, 0])] }));
  const target = room.entities.filter(entity => entity.id === 'pales');
  const fan = animationPresets.find(preset => preset.id === 'fan')!.build(target);
  const swing = animationPresets.find(preset => preset.id === 'pendulum')!.build(target);
  const open = clipOf(fan.tracks, { duration: 1, loop: 'loop' });
  const merged = appendTracks(open, swing.tracks, swing.duration)!;
  expect(merged.tracks).toHaveLength(fan.tracks.length + swing.tracks.length);
  expect(new Set(merged.tracks.map(track => track.id)).size).toBe(merged.tracks.length);
  // The clip keeps its own playback and only grows when the added tracks need more time.
  expect(merged.loop).toBe('loop');
  expect(merged.duration).toBe(Math.max(1, swing.duration));
  expect(appendTracks(clipOf(fan.tracks, { duration: 60 }), swing.tracks, swing.duration)!.duration).toBe(60);
  expect(roomSchema.safeParse({ ...room, animations: { clips: [merged], cameras: [] } }).success).toBe(true);
  // Beyond the limit nothing is added.
  let full = open;
  while (full.tracks.length + swing.tracks.length <= 32) full = appendTracks(full, swing.tracks)!;
  expect(appendTracks(full, swing.tracks)).toBeUndefined();

  // Both behaviours turn the same object: each track of the open clip is told who else writes, and the rule.
  const lines = trackConflicts({ ...room, animations: { clips: [merged], cameras: [] } }, merged.id, id => `« ${id} »`);
  expect([...lines.keys()].sort()).toEqual(merged.tracks.map(track => track.id).sort());
  expect(lines.get(merged.tracks[0]!.id)![0]).toMatch(/« pales » · Rotation : écrit aussi par la piste « .+ » — dans une même animation, la piste la plus basse l’emporte\./);
  expect(trackConflicts({ ...room, animations: { clips: [open], cameras: [] } }, open.id, id => id).size).toBe(0);
});

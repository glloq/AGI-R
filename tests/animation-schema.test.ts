import { expect, test } from 'vitest';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { animationConflicts, animatedEntities } from '../src/content/animation/validate';
import { propertyIds, properties } from '../src/content/animation/properties';
import { animationCues, animationMoods } from '../src/content/animation/schema';
import { CUES } from '../src/audio/cues';
import { MOOD_DURATIONS } from '../src/runtime/robot-mood';
import { animatedRoom, light, logic, prop, toggle } from './animation-helpers';

const clip = (id: string, tracks: unknown[], more: Record<string, unknown> = {}) => ({ id, label: id, duration: 2, tracks, ...more });
const keys = (id: string, target: string, property: string, values: [number, unknown][], more: Record<string, unknown> = {}) =>
  ({ id, type: 'keys', targets: [target], property, keys: values.map(([t, v]) => ({ t, v })), ...more });
const messages = (input: unknown) => {
  const result = roomSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map(issue => issue.message);
};

test('une salle v24 sans animation migre jusqu’à la version courante sans autre changement', () => {
  const room = animatedRoom({ entities: [prop('crate', [1, 0.2, 1])] });
  const old = { ...room, schemaVersion: 24 };
  delete (old as { animations?: unknown }).animations;
  const migrated = roomSchema.parse(old);
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(25);
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.animations).toBeUndefined();
  expect(migrated.entities).toEqual(room.entities);
});

test('un bloc d’animations valide est accepté et reçoit ses valeurs par défaut', () => {
  const room = roomSchema.parse(animatedRoom({
    entities: [prop('fan', [1, 1, 1]), light('lamp')],
    animations: { clips: [clip('spin', [
      { id: 'turn', type: 'behaviour', targets: ['fan'], property: 'transform.rotation', behaviour: 'spin', params: { speed: 180 } },
      keys('glow', 'lamp', 'light.intensity', [[0, 0], [2, 1]]),
    ], { loop: 'loop', autoplay: true })] },
  }));
  const spin = room.animations!.clips[0]!;
  expect(spin.speed).toBe(1);
  expect(spin.end).toBe('hold');
  expect(spin.tracks[0]!.enabled).toBe(true);
  expect(room.animations!.cameras).toEqual([]);
});

test('les références et les valeurs invalides sont refusées avec un message lisible', () => {
  const base = { entities: [prop('crate', [1, 0.2, 1]), light('lamp'), toggle('button'), light('wired', [1, 2.6, 1])], links: [{ from: 'button', to: 'wired' }] };
  const reject = (tracks: unknown[], more: Record<string, unknown> = {}) => messages(animatedRoom({ ...base, animations: { clips: [clip('a', tracks, more)] } }));
  expect(reject([keys('k', 'ghost', 'motion.offset', [[0, [0, 0, 0]]])])).toContain('Cible absente du niveau.');
  expect(reject([keys('k', 'crate', 'light.intensity', [[0, 1]])]).join()).toMatch(/Réservé aux lumières/);
  expect(reject([keys('k', 'lamp', 'light.intensity', [[0, 9]])]).join()).toMatch(/hors du domaine/);
  expect(reject([keys('k', 'lamp', 'light.intensity', [[0, '#ffffff']])]).join()).toMatch(/hors du domaine/);
  expect(reject([keys('k', 'lamp', 'light.intensity', [[1, 0], [0.5, 1]])])).toContain('Les temps d’une piste se suivent dans l’ordre.');
  expect(reject([keys('k', 'lamp', 'light.intensity', [[5, 1]])])).toContain('Après la fin de l’animation.');
  expect(reject([keys('k', 'wired', 'light.on', [[0, true]])]).join()).toMatch(/déjà commandée par un signal/);
  expect(reject([keys('k', 'lamp', 'light.on', [[0, false], [1, true]].map(([t, v]) => [t, v] as [number, unknown]), {}), keys('k', 'lamp', 'light.intensity', [[0, 1]])])).toContain('Deux pistes de cette animation portent le même identifiant.');
  expect(reject([{ id: 'b', type: 'behaviour', targets: ['crate'], property: 'transform.rotation', behaviour: 'nope' }])).toContain('Comportement inconnu.');
  expect(reject([{ id: 'b', type: 'behaviour', targets: ['lamp'], property: 'light.intensity', behaviour: 'spin' }]).join()).toMatch(/ne s’applique pas/);
  expect(reject([{ id: 'b', type: 'behaviour', targets: ['lamp'], property: 'light.intensity', behaviour: 'blink', params: { period: 9999 } }]).join()).toMatch(/hors limites/);
  expect(reject([{ id: 'e', type: 'events', events: [{ t: 0, do: 'play', clip: 'missing' }] }])).toContain('Animation inconnue.');
  expect(reject([{ id: 'e', type: 'events', events: [{ t: 0, do: 'wait', signal: 'crate' }] }]).join()).toMatch(/signal oui\/non/);
  expect(reject([{ id: 'c', type: 'camera', shots: [{ t: 0, camera: 'nowhere' }] }])).toContain('Caméra inconnue.');
  expect(reject([{ id: 's', type: 'sub', clip: 'a' }]).join()).toMatch(/se contenir elle-même/);
  expect(reject([{ id: 'e', type: 'events', events: [{ t: 0, do: 'wait', signal: 'button' }] }], { cinematic: { skippable: true } }).join()).toMatch(/ne peut pas être passée/);
  expect(reject([], { repeat: 3 }).join()).toMatch(/en boucle/);
  // No script path, no unknown property: the registry is closed.
  expect(messages(animatedRoom({ ...base, animations: { clips: [clip('a', [keys('k', 'crate', 'position.x', [[0, 1]])])] } })).length).toBeGreaterThan(0);
});

test('un contrôleur et les blocs de lecture désignent une animation et un signal existants', () => {
  const animations = { clips: [clip('door', [{ id: 's', type: 'signal', channel: 'open', kind: 'boolean', keys: [{ t: 0, v: false }, { t: 1, v: true }] }])] };
  const ok = animatedRoom({ entities: [logic('ctrl', { type: 'animation', clip: 'door' }), logic('state', { type: 'animation-state', clip: 'door', read: 'channel', channel: 'open' })], animations });
  expect(messages(ok)).toEqual([]);
  expect(messages(animatedRoom({ entities: [logic('ctrl', { type: 'animation', clip: 'none' })], animations }))).toContain('Animation inconnue.');
  expect(messages(animatedRoom({ entities: [logic('a', { type: 'animation', clip: 'door' }), logic('b', { type: 'animation', clip: 'door' })], animations })).join()).toMatch(/qu’un contrôleur/);
  expect(messages(animatedRoom({ entities: [logic('v', { type: 'animation-value', clip: 'door', read: 'channel', channel: 'open' })], animations })).join()).toMatch(/oui\/non/);
  expect(messages(animatedRoom({ entities: [logic('v', { type: 'animation-state', clip: 'door', read: 'channel', channel: 'shut' })], animations })).join()).toMatch(/pas de piste de signal/);
});

test('les conflits d’écriture sont listés, sauf entre clips d’un même groupe exclusif', () => {
  const tracks = (id: string) => [keys(id, 'lamp', 'light.intensity', [[0, 1]])];
  const room = (first: Record<string, unknown>, second: Record<string, unknown>) => roomSchema.parse(animatedRoom({
    entities: [light('lamp')], animations: { clips: [clip('a', tracks('k'), first), clip('b', tracks('k'), second)] },
  }));
  expect(animationConflicts(room({}, {}))).toMatchObject([{ target: 'lamp', property: 'light.intensity', kind: 'order' }]);
  expect(animationConflicts(room({ priority: 2 }, {}))[0]!.kind).toBe('priority');
  expect(animationConflicts(room({ exclusive: { group: 'g' } }, { exclusive: { group: 'g' } }))).toEqual([]);
  const same = roomSchema.parse(animatedRoom({ entities: [light('lamp')], animations: { clips: [clip('a', [...tracks('k1'), ...tracks('k2')])] } }));
  expect(animationConflicts(same)[0]!.kind).toBe('same-clip');
});

test('les enfants d’un objet animé comptent parmi les objets animés', () => {
  const room = roomSchema.parse(animatedRoom({
    entities: [prop('arm', [1, 1, 1]), prop('hand', [1.5, 1, 1], [0.2, 0.2, 0.2], false, { parent: 'arm' }), prop('other', [2, 1, 2])],
    animations: { clips: [clip('wave', [keys('k', 'arm', 'transform.rotation', [[0, [0, 0, 0]], [2, [0, 90, 0]]])])] },
  }));
  expect([...animatedEntities(room)].sort()).toEqual(['arm', 'hand']);
});

test('ce qu’une réaction anime, même au fond d’une branche, est animé aussi : la vue ne le fond pas dans le décor fixe', () => {
  const animate = { do: 'animate', entity: 'arm', tracks: [{ property: 'material.emission', keys: [{ t: 0, v: 3 }, { t: 0.5, v: 0 }] }] };
  const room = roomSchema.parse({
    ...animatedRoom({ entities: [prop('arm', [1, 1, 1]), prop('other', [2, 1, 2])] }),
    memories: [{ id: 'on', label: 'on', kind: 'flag', initial: false }],
    reactions: [{ id: 'flash', label: 'flash', when: [], do: [{ do: 'if', if: { mode: 'all', terms: [{ memory: 'on', is: false }] }, then: [animate] }] }],
  });
  expect([...animatedEntities(room)]).toEqual(['arm']);
});

test('le registre est fermé et cohérent ; sons et humeurs existent dans le moteur', () => {
  expect(new Set(propertyIds).size).toBe(propertyIds.length);
  for (const id of propertyIds) {
    const property = properties[id];
    expect(property.label.length).toBeGreaterThan(2);
    expect(property.description.length).toBeGreaterThan(10);
    if (property.type === 'boolean') expect(property.easings).toBe('step');
    if (property.additive) expect(['number', 'vec2', 'vec3']).toContain(property.type);
  }
  for (const cue of animationCues) expect(CUES).toContain(cue);
  for (const mood of animationMoods) expect(MOOD_DURATIONS).toHaveProperty(mood);
});

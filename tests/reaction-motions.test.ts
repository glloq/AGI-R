import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { reactionClips } from '../src/content/reaction-clips';
import { motionSummary, stepText } from '../src/content/reaction-words';
import { World } from '../src/runtime/world';
import { animatedRoom, at, prop, ticks, toggle } from './animation-helpers';

/** Reactions v35 (docs/46, ADR 0081): actions that go together, mouvements, shots, the lock. */

const memories = [
  { id: 'a', label: 'A', kind: 'flag' }, { id: 'b', label: 'B', kind: 'flag' }, { id: 'c', label: 'C', kind: 'flag' },
];
const crate = prop('crate', [1.5, 0.2, -1.5], [0.4, 0.4, 0.4], true);
const room = (more: Record<string, unknown>, entities: unknown[] = [toggle('s'), crate]): Room =>
  roomSchema.parse({ ...animatedRoom({ entities }), memories, ...more });
const valid = (more: Record<string, unknown>, entities: unknown[] = [toggle('s'), crate]) =>
  roomSchema.safeParse({ ...animatedRoom({ entities }), memories, ...more });
const start = [{ on: 'level-starts' }];
/** The step (1-based) at which a flag became true, or 0. */
const when = (world: World, id: string, count: number) => {
  for (let step = 1; step <= count; step++) {
    ticks(world, 1);
    if (world.signalValue(id) === true) return step;
  }
  return 0;
};
const rise = { do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 1, 0] }] }] };

test('schéma v35 : une salle v33 se relit à l’identique ; une liste sans départ se joue comme avant', () => {
  const current = room({ reactions: [{ id: 'r', label: 'R', when: start, do: [{ do: 'set-memory', memory: 'a', value: true }] }] });
  expect(roomSchema.parse(migrateRoom({ ...current, schemaVersion: 33 }))).toEqual(current);
  // Without timing, the reactions make no clip and no animation engine.
  expect(new World(current).animation).toBeUndefined();
});

test('« avec la précédente » : deux actions partent ensemble, la suivante attend tout le groupe', () => {
  const world = new World(room({ reactions: [{ id: 'r', label: 'R', when: start, do: [
    { do: 'wait', seconds: 0.5 },
    { do: 'set-memory', memory: 'a', value: true, start: 'with', delay: 0.2 },
    { do: 'set-memory', memory: 'b', value: true },
  ] }] }));
  const probe = new World(world.room);
  // A starts 0.2 s after the group (six steps later than the first), B when the 0.5 s wait ends.
  const a = when(world, 'a', 40);
  const b = when(probe, 'b', 40);
  expect(a).toBeGreaterThan(0);
  expect(b - a).toBe(9);
  expect(b).toBe(16);
});

test('un délai seul attend avant l’action, comme une attente', () => {
  const delayed = new World(room({ reactions: [{ id: 'r', label: 'R', when: start, do: [{ do: 'set-memory', memory: 'a', value: true, delay: 0.3 }] }] }));
  const waited = new World(room({ reactions: [{ id: 'r', label: 'R', when: start, do: [{ do: 'wait', seconds: 0.3 }, { do: 'set-memory', memory: 'a', value: true }] }] }));
  expect(when(delayed, 'a', 30)).toBe(when(waited, 'a', 30));
});

test('« Animer » : la caisse monte de 1 m en 1 s, la réaction attend la fin ; une action partie avec elle n’attend pas', () => {
  const world = new World(room({ reactions: [{ id: 'r', label: 'R', when: start, do: [
    rise,
    { do: 'set-memory', memory: 'a', value: true, start: 'with' },
    { do: 'set-memory', memory: 'b', value: true },
  ] }] }));
  expect(world.animation).toBeDefined();
  const y0 = at(world, 'crate')[1];
  ticks(world, 2);
  expect(world.signalValue('a')).toBe(true);
  expect(world.signalValue('b')).toBe(false);
  ticks(world, 14);
  const half = at(world, 'crate')[1] - y0;
  expect(half).toBeGreaterThan(0.3);
  expect(half).toBeLessThan(0.7);
  ticks(world, 20);
  expect(at(world, 'crate')[1] - y0).toBeCloseTo(1, 5);
  expect(world.signalValue('b')).toBe(true);
});

test('sauvegarde au milieu d’un mouvement et d’un groupe : la partie reprend à l’identique', () => {
  const more = { reactions: [{ id: 'r', label: 'R', when: start, do: [
    rise,
    { do: 'wait', seconds: 0.4, start: 'with' },
    { do: 'set-memory', memory: 'a', value: true, start: 'with', delay: 0.6 },
    { do: 'set-memory', memory: 'b', value: true },
  ] }] };
  const straight = new World(room(more));
  ticks(straight, 10);
  const saved = straight.snapshot();
  const restored = World.restore(room(more), JSON.parse(JSON.stringify(saved)))!;
  expect(restored).toBeDefined();
  for (let step = 0; step < 30; step++) {
    ticks(straight, 1);
    ticks(restored, 1);
    expect(at(restored, 'crate')).toEqual(at(straight, 'crate'));
    expect(restored.signalValue('a')).toBe(straight.signalValue('a'));
    expect(restored.signalValue('b')).toBe(straight.signalValue('b'));
  }
  expect(straight.signalValue('b')).toBe(true);
});

test('mouvement continu « jusqu’à la fin de la réaction », puis « Arrêter le mouvement »', () => {
  const world = new World(room({ reactions: [
    { id: 'r', label: 'R', when: start, do: [
      { do: 'behave', entity: 'crate', behaviour: 'slide', property: 'motion.offset', params: { travel: [0, 0.5, 0], period: 1 }, for: 'reaction' },
      { do: 'wait', seconds: 0.5 },
    ] },
    { id: 'always', label: 'Toujours', when: [{ on: 'activated', entity: 's' }], do: [
      { do: 'behave', entity: 'crate', behaviour: 'slide', property: 'motion.offset', params: { travel: [0, 0.5, 0], period: 1 }, for: 'always' },
    ] },
    { id: 'halt', label: 'Arrêt', when: [{ on: 'memory-changes', memory: 'c' }], do: [{ do: 'stop-motion', entity: 'crate' }] },
  ] }));
  const made = world.reactionClips!;
  const [owned, always] = made.byEntity.get('crate')!;
  ticks(world, 3);
  expect(world.animation!.status(owned!)).toBe('playing');
  ticks(world, 20);
  // The reaction ended: what it owned stopped with it.
  expect(world.reactions!.running).toEqual([]);
  expect(world.animation!.status(owned!)).toBe('idle');
  world.reactions!.launch('always');
  ticks(world, 5);
  expect(world.animation!.status(always!)).toBe('playing');
  world.reactions!.launch('halt');
  ticks(world, 3);
  expect(world.animation!.status(always!)).toBe('idle');
});

test('« Montrer » : la caméra filme l’objet pendant la durée, les commandes sont prises, puis rendues', () => {
  const world = new World(room({ reactions: [{ id: 'r', label: 'R', when: start, lock: 'all', do: [
    { do: 'shot', of: 'crate', framing: 'close', seconds: 0.5 },
    { do: 'set-memory', memory: 'a', value: true },
  ] }] }));
  ticks(world, 2);
  expect(world.animation!.cinematic?.camera).toBe(true);
  expect(world.controlLock).toBe('all');
  expect(world.apply({ type: 'lamp' })).toBe(false);
  ticks(world, 20);
  expect(world.signalValue('a')).toBe(true);
  expect(world.animation!.cinematic).toBeUndefined();
  expect(world.controlLock).toBe('none');
  // The camera of a close shot looks at the crate from the player's side, close to it.
  const camera = world.reactionClips!.cameras[0]!;
  expect(camera.target).toEqual([1.5, 0.2, -1.5]);
  expect(Math.hypot(camera.position[0] - 1.5, camera.position[2] + 1.5)).toBeLessThan(2);
});

test('des clips faits de la salle seule : mêmes identifiants à chaque ouverture, jamais ceux de la salle', () => {
  const data = room({ reactions: [{ id: 'r', label: 'R', when: start, do: [rise, { do: 'shot', of: 'robot', seconds: 1 }, { do: 'robot', action: { do: 'react', mood: 'yes' } }] }] });
  const first = reactionClips(data);
  const second = reactionClips(data);
  expect(first.clips.map(clip => clip.id)).toEqual(second.clips.map(clip => clip.id));
  expect(first.clips.every(clip => clip.id.startsWith('~'))).toBe(true);
  expect(first.shots).toHaveLength(1);
});

test('validation : objet, valeurs, groupes, plans et mouvements enregistrés', () => {
  const ok = (step: unknown) => valid({ reactions: [{ id: 'r', label: 'R', when: start, do: [step] }] }).success;
  expect(ok(rise)).toBe(true);
  expect(ok({ ...rise, entity: 'nope' })).toBe(false);
  // A value out of the range of its property, keys out of order: the rules of « Animer ».
  expect(ok({ do: 'animate', entity: 'crate', tracks: [{ property: 'material.opacity', keys: [{ t: 0, v: 1 }, { t: 1, v: 5 }] }] })).toBe(false);
  expect(ok({ do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 1, v: [0, 0, 0] }, { t: 0, v: [0, 1, 0] }] }] })).toBe(false);
  expect(ok({ do: 'animate', entity: 'crate', tracks: [rise.tracks[0], rise.tracks[0]] })).toBe(false);
  expect(ok({ do: 'shot', of: 'crate', camera: 'cam', seconds: 1 })).toBe(false);
  expect(ok({ do: 'shot', seconds: 1 })).toBe(false);
  expect(ok({ do: 'behave', entity: 'crate', behaviour: 'blink', property: 'motion.offset', for: 2 })).toBe(false);
  const many = Array.from({ length: 17 }, (_, index) => ({ do: 'set-memory', memory: 'a', value: true, ...(index ? { start: 'with' } : {}) }));
  expect(valid({ reactions: [{ id: 'r', label: 'R', when: start, do: many }] }).success).toBe(false);
  const motions = [{ id: 'up', label: 'Monter', tracks: rise.tracks }];
  expect(valid({ motions, reactions: [{ id: 'r', label: 'R', when: start, do: [{ do: 'motion', motion: 'up', entity: 'crate' }] }] }).success).toBe(true);
  expect(valid({ motions, reactions: [{ id: 'r', label: 'R', when: start, do: [{ do: 'motion', motion: 'down', entity: 'crate' }] }] }).success).toBe(false);
  expect(valid({ motions: [...motions, ...motions] }).success).toBe(false);
});

test('mouvement enregistré : rejoué sur un autre objet, depuis sa propre place', () => {
  const other = prop('other', [2, 0.2, 2], [0.4, 0.4, 0.4], true);
  const world = new World(room({
    motions: [{ id: 'up', label: 'Monter', tracks: rise.tracks }],
    reactions: [{ id: 'r', label: 'R', when: start, do: [{ do: 'motion', motion: 'up', entity: 'other' }] }],
  }, [toggle('s'), crate, other]));
  ticks(world, 40);
  expect(at(world, 'other')[1]).toBeCloseTo(1.2, 5);
  expect(at(world, 'crate')[1]).toBeCloseTo(0.2, 5);
});

test('mots : la ligne d’un mouvement dit ce qu’il fait, en clair', () => {
  expect(motionSummary(rise.tracks as never)).toBe('monte de 1 m (2 clés, 1 s)');
  const data = room({});
  expect(stepText(data, { do: 'animate', entity: 'crate', tracks: [
    { property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [0, 80, 0] }] },
    { property: 'transform.scale', keys: [{ t: 0, v: [1, 1, 1] }, { t: 2, v: [1.1, 1.1, 1.1] }] },
  ] } as never)).toBe('Animer « crate » : tourne de 80°, × 1,1 (2 clés, 2 s)');
  expect(stepText(data, { do: 'shot', of: 'crate', framing: 'wide', seconds: 3 } as never)).toBe('Montrer « crate » (plan large) pendant 3 s');
});

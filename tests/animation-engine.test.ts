import { expect, test } from 'vitest';
import { World } from '../src/runtime/world';
import { animatedRoom, at, clipState, light, logic, prop, ticks, toggle, TICK } from './animation-helpers';

const clip = (id: string, tracks: unknown[], more: Record<string, unknown> = {}) => ({ id, label: id, duration: 2, tracks, ...more });
const keys = (id: string, targets: string | string[], property: string, values: [number, unknown, string?][], more: Record<string, unknown> = {}) =>
  ({ id, type: 'keys', targets: [targets].flat(), property, keys: values.map(([t, v, ease]) => ({ t, v, ...(ease ? { ease } : {}) })), ...more });
const slide = (id: string, target: string, to: [number, number, number], end = 2) => keys(id, target, 'motion.offset', [[0, [0, 0, 0]], [end, to]]);
const press = (world: World, id: string) => {
  const entity = world.room.entities.find(item => item.id === id)!;
  const player = [...world.player];
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  const done = world.apply({ type: 'interact', entity: id });
  world.player.splice(0, 3, ...player);
  return done;
};

test('une salle sans animation ne crée pas de moteur ; une boucle décorative ne coûte rien à la simulation', () => {
  expect(new World(animatedRoom({})).animation).toBeUndefined();
  const world = new World(animatedRoom({
    entities: [prop('fan', [1, 1, 1])],
    animations: { clips: [clip('spin', [{ id: 't', type: 'behaviour', targets: ['fan'], property: 'transform.rotation', behaviour: 'spin' }], { loop: 'loop', autoplay: true })] },
  }));
  expect(world.animation!.idle).toBe(true);
  const revision = world.revision;
  ticks(world, 30);
  // Nothing to step, nothing saved, no visible change asked of the world: the view asks when it draws.
  expect(world.animation!.stats.ticks).toBe(0);
  expect(world.snapshot().animations).toBeUndefined();
  expect(world.revision).toBe(revision);
  const group = world.animation!.compiled.visual[0]!;
  const value = world.animation!.evaluate(group, []) as number[];
  expect(value[1]).toBeCloseTo((90 * world.seconds) % 360, 6);
});

test('un solide animé avance tick par tick, garde sa position finale ou revient selon le réglage', () => {
  const build = (end: string) => new World(animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true)],
    animations: { clips: [clip('open', [slide('k', 'gate', [0, 0, -1])], { autoplay: true, end })] },
  }));
  const world = build('hold');
  expect(at(world, 'gate')).toEqual([2, 0.5, -2]);
  ticks(world, 30);
  expect(at(world, 'gate')[2]).toBeCloseTo(-2.5, 6);
  ticks(world, 40);
  expect(at(world, 'gate')[2]).toBeCloseTo(-3, 9);
  expect(clipState(world, 'open').status).toBe('done');
  const idle = world.animation!.stats.idleTicks;
  ticks(world, 10);
  // Once done, the clip costs nothing more.
  expect(world.animation!.stats.idleTicks).toBe(idle + 10);
  const back = build('reset');
  ticks(back, 70);
  expect(clipState(back, 'open').status).toBe('idle');
  expect(at(back, 'gate')).toEqual([2, 0.5, -2]);
});

test('un solide animé s’arrête devant le robot et reprend quand la voie est libre', () => {
  const world = new World(animatedRoom({
    entities: [prop('ram', [-2, 0.3, 0], [0.6, 0.6, 0.6], true)],
    animations: { clips: [clip('push', [slide('k', 'ram', [3, 0, 0])], { autoplay: true })] },
  }));
  ticks(world, 90);
  const stopped = at(world, 'ram')[0];
  // The robot (radius 0.19 at the origin) is in the way: the solid stops against it, never inside.
  expect(stopped).toBeLessThan(-0.45);
  expect(stopped).toBeGreaterThan(-0.6);
  expect(clipState(world, 'push').blocked).toBe(true);
  expect(clipState(world, 'push').status).toBe('playing');
  expect(world.player[0]).toBe(0);
  world.player.splice(0, 3, 0, 0, 3);
  ticks(world, 90);
  expect(at(world, 'ram')[0]).toBeCloseTo(1, 6);
  expect(clipState(world, 'push').status).toBe('done');
});

test('le robot posé sur un solide animé est porté avec lui', () => {
  const world = new World(animatedRoom({
    entities: [prop('shuttle', [0, 0.03, 0], [1.2, 0.06, 1.2], true)],
    animations: { clips: [clip('ride', [slide('k', 'shuttle', [2, 0, 0])], { autoplay: true })] },
  }));
  world.player[1] = 0.06;
  ticks(world, 70);
  expect(at(world, 'shuttle')[0]).toBeCloseTo(2, 6);
  expect(world.player[0]).toBeCloseTo(2, 2);
  expect(world.player[1]).toBeCloseTo(0.06, 6);
});

test('boucle, ping-pong, nombre de lectures, vitesse, délai et phase', () => {
  const world = new World(animatedRoom({
    entities: [prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true), prop('b', [2, 0.2, 1], [0.4, 0.4, 0.4], true), prop('c', [3, 0.2, 1], [0.4, 0.4, 0.4], true), prop('d', [1, 0.2, 3], [0.4, 0.4, 0.4], true)],
    animations: { clips: [
      clip('loop', [slide('k', 'a', [0, 1, 0], 1)], { autoplay: true, loop: 'loop', duration: 1, repeat: 2 }),
      clip('pong', [slide('k', 'b', [0, 1, 0], 1)], { autoplay: true, loop: 'ping-pong', duration: 1, repeat: 3 }),
      clip('fast', [slide('k', 'c', [0, 1, 0], 2)], { autoplay: true, speed: 2, delay: 0.5 }),
      clip('late', [slide('k', 'd', [0, 1, 0], 2)], { autoplay: true, phase: 1 }),
    ] },
  }));
  const y = (id: string) => at(world, id)[1] - 0.2;
  expect(y('d')).toBeCloseTo(0, 9);
  ticks(world, 15);
  expect(y('a')).toBeCloseTo(0.5, 6);
  expect(y('b')).toBeCloseTo(0.5, 6);
  expect(y('c')).toBeCloseTo(0, 6);
  expect(clipState(world, 'fast').waiting).toBe('délai');
  expect(y('d')).toBeCloseTo(0.75, 6);
  ticks(world, 30);
  // 1.5 s: second play of the loop; the ping-pong comes back; the fast clip started at 0.5 s and is done at 1.5 s.
  expect(y('a')).toBeCloseTo(0.5, 6);
  expect(y('b')).toBeCloseTo(0.5, 6);
  expect(y('c')).toBeCloseTo(1, 6);
  expect(clipState(world, 'late').status).toBe('done');
  ticks(world, 60);
  expect(clipState(world, 'loop').status).toBe('done');
  expect(y('a')).toBeCloseTo(1, 9);
  // Three plays of a ping-pong end at its far end.
  expect(clipState(world, 'pong').status).toBe('done');
  expect(y('b')).toBeCloseTo(1, 9);
});

test('chaque événement se déclenche une seule fois, même si plusieurs sont franchis dans un tick', () => {
  const world = new World(animatedRoom({
    animations: { clips: [clip('burst', [{ id: 'e', type: 'events', events: [
      { t: 0, do: 'sound', cue: 'click' }, { t: 0.501, do: 'sound', cue: 'thud' }, { t: 0.502, do: 'sound', cue: 'lamp' }, { t: 0.503, do: 'react', mood: 'yes' }, { t: 1, do: 'sound', cue: 'success' },
    ] }], { autoplay: true, duration: 1, loop: 'loop', repeat: 3 })] },
  }));
  const heard: string[] = [];
  for (let i = 0; i < 120; i++) {
    ticks(world, 1);
    heard.push(...world.animation!.cues.map(cue => (cue.type === 'sound' ? cue.cue : cue.type === 'react' ? cue.mood : cue.type === 'voice' ? cue.says : cue.gesture)));
  }
  // Three plays: each event three times, in order within a play.
  expect(heard.filter(cue => cue === 'click')).toHaveLength(3);
  expect(heard.filter(cue => cue === 'thud')).toHaveLength(3);
  expect(heard.filter(cue => cue === 'lamp')).toHaveLength(3);
  expect(heard.filter(cue => cue === 'yes')).toHaveLength(3);
  expect(heard.filter(cue => cue === 'success')).toHaveLength(3);
  expect(heard.slice(0, 4)).toEqual(['click', 'thud', 'lamp', 'yes']);
  expect(world.animation!.stats.events).toBe(15);
});

test('le contrôleur démarre, met en pause, remet à zéro et arrête par signaux', () => {
  const world = new World(animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('start'), toggle('pause', [3, 0.5, 2]), toggle('stop', [3, 0.5, 1]),
      logic('ctrl', { type: 'animation', clip: 'open' }), logic('running', { type: 'animation-state', clip: 'open', read: 'running' }, [3.5, 0.1, -3]),
      logic('done', { type: 'animation-state', clip: 'open', read: 'done' }, [3.5, 0.1, -2.5]), logic('progress', { type: 'animation-value', clip: 'open', read: 'progress' }, [3.5, 0.1, -2])],
    links: [{ from: 'start', to: 'ctrl', input: 'start' }, { from: 'pause', to: 'ctrl', input: 'pause' }, { from: 'stop', to: 'ctrl', input: 'stop' }],
    animations: { clips: [clip('open', [slide('k', 'gate', [0, 0, -1])])] },
  }));
  ticks(world, 10);
  expect(clipState(world, 'open').status).toBe('idle');
  expect(world.active('ctrl')).toBe(false);
  expect(press(world, 'start')).toBe(true);
  // The controller reads the press at the next tick and the clip advances in that same tick.
  ticks(world, 30);
  expect(world.active('ctrl')).toBe(true);
  expect(world.active('running')).toBe(true);
  expect(world.signalValue('progress')).toBeCloseTo(0.5, 2);
  press(world, 'pause');
  ticks(world, 2);
  const held = at(world, 'gate')[2];
  ticks(world, 30);
  expect(at(world, 'gate')[2]).toBe(held);
  expect(clipState(world, 'open').status).toBe('paused');
  press(world, 'pause');
  ticks(world, 40);
  expect(world.active('done')).toBe(true);
  expect(world.active('running')).toBe(false);
  expect(at(world, 'gate')[2]).toBeCloseTo(-3, 9);
  // A level that stays true does not restart the clip; a new rising edge does.
  ticks(world, 30);
  expect(clipState(world, 'open').status).toBe('done');
  press(world, 'start');
  ticks(world, 2);
  press(world, 'start');
  ticks(world, 10);
  expect(clipState(world, 'open').status).toBe('playing');
  press(world, 'stop');
  ticks(world, 2);
  expect(clipState(world, 'open').status).toBe('idle');
  expect(at(world, 'gate')).toEqual([2, 0.5, -2]);
});

test('un contrôleur « suit le signal » : aller tant que vrai, retour sinon (porte)', () => {
  const world = new World(animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('open'), logic('ctrl', { type: 'animation', clip: 'slide', mode: 'follow' })],
    links: [{ from: 'open', to: 'ctrl', input: 'start' }],
    animations: { clips: [clip('slide', [slide('k', 'gate', [0, 0, -1])], { end: 'reset' })] },
  }));
  press(world, 'open');
  ticks(world, 30);
  expect(at(world, 'gate')[2]).toBeCloseTo(-2.5, 6);
  press(world, 'open');
  ticks(world, 16);
  // Half-way back.
  expect(at(world, 'gate')[2]).toBeCloseTo(-2.25, 1);
  ticks(world, 40);
  expect(at(world, 'gate')[2]).toBeCloseTo(-2, 9);
  press(world, 'open');
  ticks(world, 80);
  expect(at(world, 'gate')[2]).toBeCloseTo(-3, 9);
  expect(clipState(world, 'slide').status).toBe('done');
});

test('vitesse et avancement commandés par des nombres', () => {
  const world = new World(animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('start'),
      { id: 'dial', label: 'dial', position: [3, 0.5, 0], size: [0.3, 0.3, 0.1], color: '#888888', solid: false, mechanism: { type: 'step-button', count: 5 } },
      logic('gear', { type: 'gear', axis: 'z', ratio: 0.25, offset: -0.25 }, [3.5, 0.1, 0]), logic('ctrl', { type: 'animation', clip: 'slide' })],
    links: [{ from: 'dial', to: 'gear' }, { from: 'gear', to: 'ctrl', input: 'progress' }],
    animations: { clips: [clip('slide', [slide('k', 'gate', [0, 0, -1])])] },
  }));
  ticks(world, 3);
  expect(at(world, 'gate')[2]).toBeCloseTo(-2, 9);
  world.player.splice(0, 3, 3, 0, 0.45);
  expect(world.apply({ type: 'set-step', entity: 'dial', index: 2 })).toBe(true);
  ticks(world, 3);
  // Step 3 of 5 → progress 0.5: the clip shows that instant, time does not run.
  expect(at(world, 'gate')[2]).toBeCloseTo(-2.5, 9);
  ticks(world, 60);
  expect(at(world, 'gate')[2]).toBeCloseTo(-2.5, 9);
  expect(world.apply({ type: 'set-step', entity: 'dial', index: 4 })).toBe(true);
  ticks(world, 3);
  expect(at(world, 'gate')[2]).toBeCloseTo(-3, 9);
});

test('une lumière allumée par une animation est fonctionnelle : le signal suit, puis une autre animation s’enchaîne', () => {
  const world = new World(animatedRoom({
    entities: [light('lamp'), prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), logic('lit', { type: 'animation-state', clip: 'power', read: 'channel', channel: 'ready' }),
      logic('ctrl', { type: 'animation', clip: 'open' })],
    links: [{ from: 'lit', to: 'ctrl', input: 'start' }],
    animations: { clips: [
      clip('power', [keys('k', 'lamp', 'light.on', [[0, false], [1, true]]), { id: 's', type: 'signal', channel: 'ready', kind: 'boolean', keys: [{ t: 0, v: false }, { t: 1.5, v: true }] }], { autoplay: true }),
      clip('open', [slide('k', 'gate', [0, 0, -1])]),
    ] },
  }));
  ticks(world, 20);
  expect(world.active('lamp')).toBe(false);
  ticks(world, 15);
  expect(world.active('lamp')).toBe(true);
  expect(world.active('lit')).toBe(false);
  expect(clipState(world, 'open').status).toBe('idle');
  ticks(world, 15);
  expect(world.active('lit')).toBe(true);
  ticks(world, 70);
  expect(at(world, 'gate')[2]).toBeCloseTo(-3, 9);
});

test('une attente retient le clip jusqu’au signal ; passé le délai il continue ou s’arrête', () => {
  const build = (otherwise: string, timeout?: number) => new World(animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('go')],
    animations: { clips: [clip('seq', [slide('k', 'gate', [0, 0, -1]), { id: 'e', type: 'events', events: [{ t: 1, do: 'wait', signal: 'go', otherwise, ...(timeout ? { timeout } : {}) }] }], { autoplay: true })] },
  }));
  const world = build('continue');
  ticks(world, 90);
  expect(at(world, 'gate')[2]).toBeCloseTo(-2.5, 6);
  expect(clipState(world, 'seq').waiting).toBe('signal go');
  press(world, 'go');
  ticks(world, 40);
  expect(clipState(world, 'seq').status).toBe('done');
  const late = build('continue', 1);
  ticks(late, 100);
  expect(clipState(late, 'seq')).toMatchObject({ status: 'done', error: true });
  const stopped = build('stop', 1);
  ticks(stopped, 100);
  expect(clipState(stopped, 'seq')).toMatchObject({ status: 'idle', error: true });
  expect(at(stopped, 'gate')[2]).toBeCloseTo(-2, 9);
});

test('étapes successives et parallèles : lancer, attendre la fin d’une autre animation', () => {
  const world = new World(animatedRoom({
    entities: [prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true), prop('b', [2, 0.2, 1], [0.4, 0.4, 0.4], true)],
    animations: { clips: [
      clip('main', [{ id: 'e', type: 'events', events: [{ t: 0.5, do: 'play', clip: 'side' }, { t: 0.6, do: 'wait-clip', clip: 'side' }] }, slide('k', 'a', [0, 1, 0], 1)], { autoplay: true, duration: 1 }),
      clip('side', [slide('k', 'b', [0, 1, 0], 3)], { duration: 3 }),
    ] },
  }));
  ticks(world, 60);
  expect(clipState(world, 'side').status).toBe('playing');
  expect(clipState(world, 'main').waiting).toBe('fin d’une animation');
  expect(at(world, 'a')[1]).toBeCloseTo(0.8, 6);
  ticks(world, 60);
  expect(clipState(world, 'side').status).toBe('done');
  expect(clipState(world, 'main').status).toBe('done');
});

test('groupe exclusif : interrompre, refuser ou mettre en file', () => {
  const build = (policy: string) => new World(animatedRoom({
    entities: [prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true)],
    animations: { clips: [
      clip('first', [slide('k', 'a', [0, 1, 0])], { autoplay: true, exclusive: { group: 'arm' } }),
      clip('second', [slide('k', 'a', [1, 0, 0], 1)], { duration: 1, exclusive: { group: 'arm', policy } }),
    ] },
  }));
  const interrupt = build('interrupt');
  ticks(interrupt, 15);
  expect(interrupt.animation!.play('second')).toBe(true);
  ticks(interrupt, 2);
  expect(clipState(interrupt, 'first').status).toBe('idle');
  expect(clipState(interrupt, 'second').status).toBe('playing');
  const refuse = build('refuse');
  ticks(refuse, 15);
  expect(refuse.animation!.play('second')).toBe(false);
  ticks(refuse, 2);
  expect(clipState(refuse, 'second')).toMatchObject({ status: 'idle', error: true });
  const queue = build('queue');
  ticks(queue, 15);
  expect(queue.animation!.play('second')).toBe(false);
  expect(clipState(queue, 'second').waiting).toBe('file');
  ticks(queue, 60);
  expect(clipState(queue, 'first').status).toBe('done');
  expect(clipState(queue, 'second').status).toBe('playing');
});

test('conflit : la priorité l’emporte, puis le dernier lancé ; une piste additive s’ajoute', () => {
  const world = new World(animatedRoom({
    entities: [prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true)],
    animations: { clips: [
      clip('low', [keys('k', 'a', 'motion.offset', [[0, [0, 1, 0]]])]),
      clip('high', [keys('k', 'a', 'motion.offset', [[0, [0, 2, 0]]])], { priority: 5 }),
      clip('same', [keys('k', 'a', 'motion.offset', [[0, [0, 0.5, 0]]])]),
      clip('plus', [keys('k', 'a', 'motion.offset', [[0, [0.25, 0, 0]]], { blend: 'add' })]),
    ] },
  }));
  const offset = () => at(world, 'a').map((value, axis) => value - [1, 0.2, 1][axis]!);
  world.animation!.play('low');
  ticks(world, 2);
  expect(offset()[1]).toBeCloseTo(1, 9);
  world.animation!.play('same');
  ticks(world, 2);
  expect(offset()[1]).toBeCloseTo(0.5, 9);
  world.animation!.play('high');
  ticks(world, 2);
  expect(offset()[1]).toBeCloseTo(2, 9);
  world.animation!.play('low');
  ticks(world, 2);
  expect(offset()[1]).toBeCloseTo(2, 9);
  world.animation!.play('plus');
  ticks(world, 2);
  expect(offset()).toEqual([0.25, 2, 0].map(value => expect.closeTo(value, 9)));
  world.animation!.stop('high');
  ticks(world, 2);
  expect(offset()[1]).toBeCloseTo(1, 9);
});

test('une sous-séquence est jouée dans sa séquence, décalée, accélérée et répétée', () => {
  const world = new World(animatedRoom({
    entities: [prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true)],
    animations: { clips: [
      clip('hop', [slide('k', 'a', [0, 1, 0], 1)], { duration: 1 }),
      clip('main', [{ id: 's', type: 'sub', clip: 'hop', at: 1, speed: 2, repeat: 2 }], { autoplay: true, duration: 3 }),
    ] },
  }));
  const y = () => at(world, 'a')[1] - 0.2;
  ticks(world, 15);
  expect(y()).toBeCloseTo(0, 9);
  ticks(world, 22);
  // 1.233 s: 0.233 s into the sub-sequence at double speed.
  expect(y()).toBeCloseTo(0.4667, 3);
  ticks(world, 15);
  // 1.733 s: second repeat.
  expect(y()).toBeCloseTo(0.4667, 3);
  ticks(world, 30);
  expect(y()).toBeCloseTo(1, 9);
  expect(clipState(world, 'hop').status).toBe('idle');
});

test('un instantané pris en cours de lecture reprend à l’identique', () => {
  const room = animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('go'), light('lamp'), logic('ctrl', { type: 'animation', clip: 'second' }),
      logic('first-done', { type: 'animation-state', clip: 'seq', read: 'done' }, [3.5, 0.1, -3])],
    links: [{ from: 'first-done', to: 'ctrl', input: 'start' }],
    animations: { clips: [
      clip('seq', [slide('k', 'gate', [0, 0, -1]), { id: 'e', type: 'events', events: [{ t: 1, do: 'wait', signal: 'go' }] }], { autoplay: true }),
      clip('second', [keys('k', 'lamp', 'light.on', [[0, true], [1, false], [1.5, true]])], { loop: 'ping-pong', repeat: 4 }),
    ] },
  });
  const world = new World(room);
  ticks(world, 45);
  press(world, 'go');
  ticks(world, 20);
  const saved = JSON.parse(JSON.stringify(world.snapshot()));
  expect(saved.animations.clips.seq.s).toBe('playing');
  const copy = World.restore(room, saved)!;
  expect(copy).toBeDefined();
  expect(at(copy, 'gate')).toEqual(at(world, 'gate'));
  for (let i = 0; i < 400; i++) {
    ticks(world, 1);
    ticks(copy, 1);
    if (i % 50 === 0) expect(copy.snapshot()).toEqual(world.snapshot());
  }
  expect(copy.snapshot()).toEqual(world.snapshot());
  expect(clipState(world, 'second').status).toBe('done');
  // A snapshot of another room, or naming an unknown clip, is refused whole.
  expect(World.restore(room, { ...saved, animations: { ...saved.animations, clips: { ...saved.animations.clips, ghost: saved.animations.clips.seq } } })).toBeUndefined();
  // An older snapshot without animation state restores the starting state of the clips.
  const { animations: _dropped, ...older } = saved;
  void _dropped;
  expect(World.restore(room, older)).toBeDefined();
});

test('une cinématique verrouille les commandes, conduit le robot par ses chenilles et peut être passée', () => {
  const room = animatedRoom({
    entities: [prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), toggle('button', [1, 0.5, 1])],
    animations: {
      cameras: [{ id: 'wide', label: 'Large', position: [0, 2.5, 3.5], target: [0, 0.5, 0] }, { id: 'close', label: 'Près', position: [2, 1, 0], target: [2, 0.5, -2], follow: 'robot', fov: 40 }],
      clips: [
        clip('intro', [{ id: 'c', type: 'camera', shots: [{ t: 0, camera: 'wide' }, { t: 2, camera: 'close' }] },
          { id: 'r', type: 'robot', actions: [{ t: 0.2, do: 'goto', to: [0, -1.5] }, { t: 0.3, do: 'lamp', on: true }, { t: 0.4, do: 'react', mood: 'yes' }] }], { autoplay: true, cinematic: { lock: 'move' } }),
        clip('cut', [{ id: 'c', type: 'camera', shots: [{ t: 0, camera: 'wide' }] }, slide('k', 'gate', [0, 0, -1]), { id: 'e', type: 'events', events: [{ t: 1, do: 'sound', cue: 'unlock' }, { t: 1.5, do: 'react', mood: 'victory' }] }],
          { cinematic: { lock: 'all', skippable: true } }),
      ],
    },
  });
  const world = new World(room);
  ticks(world, 3);
  expect(world.animation!.cinematic).toMatchObject({ clip: 'intro', lock: 'move', camera: true });
  // Locked: the player's throttle is ignored, their actions refused (the head may still follow the camera).
  expect(world.apply({ type: 'lamp' })).toBe(false);
  expect(world.apply({ type: 'aim', yaw: 0.1, pitch: 0, roll: 0 })).toBe(true);
  const pose = { position: [0, 0, 0] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 0, roll: 0 };
  expect(world.animation!.cameraPose(pose)).toBe(true);
  expect(pose.position[1]).toBeCloseTo(2.5, 1);
  ticks(world, 100, -1, 1);
  // Driven by the clip through the tracks, against the player's reverse throttle: it reached its goal.
  expect(Math.hypot(world.player[0], world.player[2] + 1.5)).toBeLessThan(0.12);
  expect(world.body.lamp).toBe(true);
  expect(clipState(world, 'intro').status).toBe('playing');
  ticks(world, 80);
  expect(clipState(world, 'intro').status).toBe('done');
  expect(world.animation!.cinematic).toBeUndefined();
  expect(world.apply({ type: 'lamp' })).toBe(true);
  // A skippable cinematic jumps to its end: functional state applied, moods kept, sounds dropped, once.
  world.animation!.play('cut');
  ticks(world, 5);
  expect(world.apply({ type: 'interact', entity: 'button' })).toBe(false);
  expect(world.apply({ type: 'cinematic-skip' })).toBe(true);
  expect(clipState(world, 'cut').status).toBe('done');
  expect(at(world, 'gate')[2]).toBeCloseTo(-3, 9);
  expect(world.animation!.cues).toEqual([{ type: 'react', mood: 'victory', clip: 'cut' }]);
  expect(world.apply({ type: 'cinematic-skip' })).toBe(false);
  expect(world.animation!.stats.events).toBe(2);
});

test('le convoyeur transporte le robot et les blocs, s’inverse, et signale sa charge', () => {
  const belt = (more: Record<string, unknown> = {}) => ({ id: 'belt', label: 'belt', position: [0, 0.03, 0], size: [4, 0.06, 1], color: '#333333', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 1, acceleration: 10, ...more } });
  const crate = { id: 'crate', label: 'crate', position: [-1, 0.31, 0], size: [0.5, 0.5, 0.5], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 } };
  const world = new World(animatedRoom({ entities: [belt(), crate, toggle('reverse')], links: [{ from: 'reverse', to: 'belt', input: 'reverse' }] }));
  world.player.splice(0, 3, 0.5, 0.06, 0);
  ticks(world, 30);
  expect(world.active('belt')).toBe(true);
  expect(world.player[0]).toBeGreaterThan(1.3);
  expect(at(world, 'crate')[0]).toBeGreaterThan(-0.2);
  expect(world.beltTravel('belt')).toBeGreaterThan(0.9);
  press(world, 'reverse');
  const x = world.player[0];
  ticks(world, 30);
  expect(world.player[0]).toBeLessThan(x);
  // Off the belt the robot is no longer carried; the crate falls from the end and rests on the floor.
  world.player.splice(0, 3, 0, 0, 3);
  ticks(world, 150);
  expect(at(world, 'crate')[1]).toBeCloseTo(0.25, 6);
  expect(at(world, 'crate')[0]).toBeLessThan(-2);
  expect(world.active('belt')).toBe(false);
  const snapshot = world.snapshot();
  expect(snapshot.conveyors!.belt!.speed).toBe(-1);
  expect(World.restore(world.room, JSON.parse(JSON.stringify(snapshot)))!.snapshot()).toEqual(snapshot);
  // Stopped by its command: it slows down with its acceleration, then nothing moves.
  const stopped = new World(animatedRoom({ entities: [belt({ on: false })] }));
  stopped.player.splice(0, 3, 0.5, 0.06, 0);
  ticks(stopped, 30);
  expect(stopped.player[0]).toBe(0.5);
  expect(stopped.active('belt')).toBe(true);
});

test('un signal forcé par l’outil de test tient contre ses entrées, puis se relâche', () => {
  const world = new World(animatedRoom({
    entities: [toggle('button'), logic('not', { type: 'not' }), prop('gate', [2, 0.5, -2], [1, 1, 0.2], true), logic('ctrl', { type: 'animation', clip: 'open' })],
    links: [{ from: 'button', to: 'not' }, { from: 'not', to: 'ctrl', input: 'pause' }],
    animations: { clips: [clip('open', [slide('k', 'gate', [0, 0, -1])], { autoplay: true })] },
  }));
  ticks(world, 10);
  expect(clipState(world, 'open').status).toBe('paused');
  expect(world.force('not', false)).toBe(true);
  expect(world.forcedSignals.get('not')).toBe(false);
  ticks(world, 10);
  expect(clipState(world, 'open').status).toBe('playing');
  expect(world.snapshot()).not.toHaveProperty('forced');
  world.force('not', undefined);
  ticks(world, 3);
  expect(clipState(world, 'open').status).toBe('paused');
  expect(world.force('nowhere', true)).toBe(false);
});

test('le journal borné ne retient que des transitions, et seulement s’il est demandé', () => {
  const world = new World(animatedRoom({
    entities: [prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true)],
    animations: { clips: [clip('loop', [slide('k', 'a', [0, 1, 0], 0.1)], { autoplay: true, duration: 0.1 })] },
  }));
  ticks(world, 30);
  expect(world.animation!.log).toHaveLength(0);
  world.animation!.tracing = true;
  for (let i = 0; i < 300; i++) {
    world.animation!.play('loop');
    ticks(world, 1);
  }
  expect(world.animation!.log.length).toBeLessThanOrEqual(200);
  expect(world.animation!.log.at(-1)!.what).toBe('départ');
  expect(TICK).toBeCloseTo(1 / 30, 12);
});

test('deux actions de R-01 au même instant jouent toutes les deux, dans leur ordre, même au départ et à la fin (SORTIE-4)', () => {
  const at0 = (t: number) => [{ t, do: 'react', mood: 'yes' }, { t, do: 'react', mood: 'no' }];
  const world = new World(animatedRoom({
    animations: { clips: [clip('a', [{ id: 'r', type: 'robot', actions: [...at0(0), ...at0(1), ...at0(2)] }], { autoplay: true })] },
  }));
  const moods: string[] = [];
  for (let k = 0; k < 2.5 / TICK; k++) {
    ticks(world, 1);
    for (const cue of world.animation!.cues) if (cue.type === 'react') moods.push(cue.mood);
  }
  expect(moods).toEqual(['yes', 'no', 'yes', 'no', 'yes', 'no']);
});

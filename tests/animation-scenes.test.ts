import { expect, test } from 'vitest';
import { findLabScene } from './fixtures/scenes/catalog';
import { animationStressRoom, stressCapacity, stressKinds, stressLevels } from './fixtures/scenes/animation-stress';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { levelIssues } from '../src/content/level-checks';
import { World } from '../src/runtime/world';
import { at, clipState, ticks } from './animation-helpers';
import { act, use } from './hands-kit';

/** The scene as the Lab opens it: through the catalogue, with its objectives. */
const open = async (key: string) => new World(roomSchema.parse(await findLabScene(key)!.load()));

/** Puts the robot in front of a control (south of it) and presses E. */
const press = (world: World, id: string) => {
  const entity = world.room.entities.find(item => item.id === id)!;
  const player = [...world.player];
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  const done = act(world, { type: 'interact', entity: id });
  world.player.splice(0, 3, ...player);
  return done;
};
const until = (world: World, done: () => boolean, limit = 1800) => {
  let count = 0;
  while (!done() && count < limit) { ticks(world, 1); count++; }
  expect(count, 'attente trop longue').toBeLessThan(limit);
  return count;
};
const done = (world: World) => world.objectiveProgress!.complete;
const visual = (world: World, target: string, property: string) => {
  const engine = world.animation!;
  const group = engine.compiled.groups.find(item => item.target === target && item.property === property)!;
  const value = engine.evaluate(group, []);
  return typeof value === 'object' ? [...value] : value;
};

test('ANIM-01 : séquence d’allumage, lumière fonctionnelle qui révèle la consigne, alarme', async () => {
  const world = await open('anim-eclairage');
  ticks(world, 30);
  // Decorative loops run on their own and write nothing in the simulation.
  expect(clipState(world, 'chenillard').status).toBe('playing');
  expect(world.active('work-light')).toBe(false);
  expect(world.active('consigne')).toBe(false);
  expect(world.active('cell')).toBe(false);
  // One lamp of the chaser at a time.
  const lit = () => Array.from({ length: 8 }, (_, index) => visual(world, `chase-${index + 1}`, 'material.emission')).filter(value => (value as number) > 1).length;
  expect(lit()).toBeLessThanOrEqual(1);
  expect(press(world, 'power-switch')).toBe(true);
  ticks(world, 30);
  expect(world.active('neon-a')).toBe(true);
  expect(world.active('neon-b')).toBe(false);
  expect(world.active('ready')).toBe(false);
  ticks(world, 90);
  // The functional light is on: the marking it reveals and the sensor follow, the decorative tubes change nothing.
  expect(world.active('neon-b')).toBe(true);
  expect(world.active('work-light')).toBe(true);
  expect(world.active('consigne')).toBe(true);
  expect(world.active('cell')).toBe(true);
  expect(world.active('ready-lamp')).toBe(true);
  expect(visual(world, 'tube-3', 'material.emission')).toBeCloseTo(1.6, 6);
  press(world, 'alarm-switch');
  ticks(world, 10);
  expect(world.active('alarm')).toBe(true);
  expect(world.active('emergency-light')).toBe(true);
  expect(done(world)).toBe(true);
  // Alarm off: its clip stops and the emergency light goes back to the room value.
  press(world, 'alarm-switch');
  ticks(world, 3);
  expect(clipState(world, 'alarme').status).toBe('idle');
  expect(world.active('emergency-light')).toBe(false);
  // Power off: the sequence is disabled, the lights are off, the clue is hidden again.
  press(world, 'power-switch');
  ticks(world, 3);
  expect(world.active('work-light')).toBe(false);
  expect(world.active('consigne')).toBe(false);
});

test('ANIM-02 : le convoyeur accélère, transporte, s’arrête seul ; vitesse, inversion, barrière', async () => {
  const world = await open('anim-convoyeur');
  ticks(world, 30);
  // The decorative belt carries nothing: its boxes are pictures, the simulation has no solid to move for them.
  expect(clipState(world, 'tapis-decor').status).toBe('playing');
  expect(world.animation!.compiled.functional.map(group => group.target)).toEqual(['barrier']);
  const start = at(world, 'crate')[0]!;
  press(world, 'run-switch');
  ticks(world, 15);
  // Acceleration: after half a second at 0.8 m/s² the belt is still below its speed.
  const early = at(world, 'crate')[0]! - start;
  expect(early).toBeGreaterThan(0.01);
  expect(early).toBeLessThan(0.4 * 0.5);
  // Faster on « Rapide ».
  world.player.splice(0, 3, -1, 0, 2.25);
  expect(act(world, { type: 'set-step', entity: 'speed-selector', index: 2 })).toBe(true);
  ticks(world, 60);
  const before = at(world, 'crate')[0]!;
  ticks(world, 30);
  expect(at(world, 'crate')[0]! - before).toBeCloseTo(1.2, 1);
  // Reverse: the crate comes back.
  press(world, 'reverse-switch');
  const turning = at(world, 'crate')[0]!;
  ticks(world, 150);
  expect(at(world, 'crate')[0]!).toBeLessThan(turning - 0.5);
  press(world, 'reverse-switch');
  // Barrier down in front of the crate: the belt runs, the crate stays against it.
  press(world, 'barrier-switch');
  until(world, () => clipState(world, 'barriere').status === 'done');
  expect(at(world, 'barrier')[1]).toBeCloseTo(0.45, 6);
  ticks(world, 300);
  // Its east face rests against the barrier.
  expect(at(world, 'crate')[0]!).toBeGreaterThan(0.4);
  expect(at(world, 'crate')[0]!).toBeLessThan(0.65);
  expect(world.active('running')).toBe(true);
  expect(world.active('belt')).toBe(true);
  // Barrier up: the crate goes on, falls on the end plate, and the belt stops by itself.
  press(world, 'barrier-switch');
  until(world, () => world.active('end-plate'));
  ticks(world, 2);
  expect(world.active('running')).toBe(false);
  expect(done(world)).toBe(true);
  ticks(world, 60);
  const rest = at(world, 'crate')[0]!;
  ticks(world, 60);
  expect(at(world, 'crate')[0]!).toBe(rest);
  expect(world.active('belt')).toBe(false);
});

test('ANIM-03 : le bac arrive, le bras fait son cycle ; pause, cadence, parenté des segments', async () => {
  const world = await open('anim-cellule');
  ticks(world, 10);
  // At rest the two « part » props are hidden by the low-priority clip.
  expect(visual(world, 'part-placed', 'visible')).toBe(false);
  press(world, 'belt-switch');
  until(world, () => world.active('pick-plate'));
  ticks(world, 3);
  expect(world.active('belt-run')).toBe(false);
  expect(world.active('arm')).toBe(true);
  ticks(world, 55);
  // Two seconds in: the arm and the forearm reached their pick pose.
  expect(visual(world, 'arm-upper', 'transform.rotation')).toEqual([0, 0, 50]);
  expect(visual(world, 'arm-fore', 'transform.rotation')).toEqual([0, 0, 80]);
  press(world, 'pause-switch');
  ticks(world, 2);
  const held = clipState(world, 'cycle').time;
  ticks(world, 60);
  expect(clipState(world, 'cycle')).toMatchObject({ status: 'paused', time: held });
  press(world, 'pause-switch');
  // « Rapide »: twice the speed.
  world.player.splice(0, 3, 1.2, 0, 2.05);
  expect(act(world, { type: 'set-step', entity: 'speed-selector', index: 2 })).toBe(true);
  ticks(world, 3);
  const from = clipState(world, 'cycle').time;
  ticks(world, 30);
  expect(clipState(world, 'cycle').time - from).toBeCloseTo(2, 1);
  until(world, () => world.active('cycle-done'));
  expect(visual(world, 'part-placed', 'visible')).toBe(true);
  expect(visual(world, 'arm-part', 'visible')).toBe(false);
  expect(done(world)).toBe(true);
});

test('ANIM-04 : condition, exécution parallèle, temporisation, pause, reprise et remise à zéro', async () => {
  const world = await open('anim-sequence');
  ticks(world, 5);
  press(world, 'start-button');
  ticks(world, 60);
  // Lit, then held at the condition: nothing moves while the guard is open.
  expect(world.active('hall-light')).toBe(true);
  expect(world.active('waiting')).toBe(true);
  expect(clipState(world, 'sequence').waiting).toBe('signal guard-switch');
  expect(world.active('belt-run')).toBe(false);
  press(world, 'guard-switch');
  ticks(world, 15);
  // In parallel: the belt clip and the beacon run while the sequence waits for the belt.
  expect(clipState(world, 'tapis').status).toBe('playing');
  expect(clipState(world, 'signalisation').status).toBe('playing');
  expect(world.active('belt-on')).toBe(true);
  expect(clipState(world, 'sequence').waiting).toBe('fin d’une animation');
  const start = at(world, 'crate')[0]!;
  ticks(world, 30);
  expect(at(world, 'crate')[0]!).toBeGreaterThan(start + 0.3);
  // Interruption: everything holds, the belt slows down and stops.
  press(world, 'stop-button');
  ticks(world, 40);
  const paused = at(world, 'crate')[0]!;
  const time = clipState(world, 'tapis').time;
  ticks(world, 60);
  expect(at(world, 'crate')[0]!).toBe(paused);
  expect(clipState(world, 'tapis')).toMatchObject({ status: 'paused', time });
  // Resume.
  press(world, 'stop-button');
  until(world, () => world.active('press-down'));
  expect(world.active('belt-on')).toBe(false);
  // The crate stopped under the press, which came down on it without going through.
  expect(Math.abs(at(world, 'crate')[0]! + 0.6)).toBeLessThan(0.35);
  expect(at(world, 'press')[1]!).toBeCloseTo(0.9, 6);
  until(world, () => world.active('sequence-done'));
  expect(at(world, 'sas-door')[1]!).toBeGreaterThan(1.8);
  expect(clipState(world, 'signalisation').status).toBe('idle');
  expect(done(world)).toBe(true);
  // Reset: the line goes back to its start state.
  press(world, 'reset-button');
  ticks(world, 3);
  expect(clipState(world, 'sequence').status).toBe('idle');
  expect(at(world, 'sas-door')[1]!).toBeCloseTo(0.6, 6);
  expect(world.active('hall-light')).toBe(false);
});

test('ANIM-04 : la remise à zéro interrompt un cycle en cours et il peut repartir', async () => {
  const world = await open('anim-sequence');
  press(world, 'guard-switch');
  press(world, 'start-button');
  ticks(world, 90);
  expect(clipState(world, 'tapis').status).toBe('playing');
  press(world, 'reset-button');
  ticks(world, 3);
  expect(clipState(world, 'sequence').status).toBe('idle');
  expect(clipState(world, 'tapis').status).toBe('idle');
  expect(clipState(world, 'signalisation').status).toBe('idle');
  expect(world.active('belt-on')).toBe(false);
  // A new rising edge of the start button restarts it.
  press(world, 'start-button');
  ticks(world, 2);
  press(world, 'start-button');
  ticks(world, 10);
  expect(clipState(world, 'sequence').status).toBe('playing');
});

test('ANIM-05 : survol passable, puis R-01 roule jusqu’à l’interrupteur et ouvre la porte', async () => {
  const world = await open('anim-cinematique');
  ticks(world, 5);
  const pose = { position: [0, 0, 0] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 0, roll: 0 };
  expect(world.animation!.cameraPose(pose)).toBe(false);
  press(world, 'survol-switch');
  ticks(world, 5);
  expect(world.animation!.cinematic).toMatchObject({ clip: 'survol', lock: 'all', skippable: true, camera: true });
  expect(world.animation!.cameraPose(pose)).toBe(true);
  expect(pose.fov).toBeCloseTo(60, 0);
  ticks(world, 120);
  // On the way from the wide shot to the travelling: the camera moved.
  world.animation!.cameraPose(pose);
  expect(pose.position[1]).toBeLessThan(2.3);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  expect(world.apply({ type: 'cinematic-skip' })).toBe(true);
  expect(clipState(world, 'survol').status).toBe('done');
  ticks(world, 2);
  // Back to the player: no cinematic camera, controls answer again.
  expect(world.animation!.cinematic).toBeUndefined();
  expect(world.animation!.cameraPose(pose)).toBe(false);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  const from = [...world.player];
  press(world, 'play-switch');
  ticks(world, 5);
  expect(world.animation!.cinematic).toMatchObject({ clip: 'visite', skippable: false });
  expect(world.apply({ type: 'cinematic-skip' })).toBe(false);
  // The follow shot looks at the robot.
  world.animation!.cameraPose(pose);
  expect(Math.hypot(pose.target[0] - world.player[0]!, pose.target[2] - world.player[2]!)).toBeLessThan(0.05);
  until(world, () => world.active('gate-switch'), 900);
  // It drove there on its tracks and pressed the switch itself.
  expect(Math.hypot(world.player[0]! - 2.6, world.player[2]! + 1.1)).toBeLessThan(0.15);
  expect(Math.hypot(world.player[0]! - from[0]!, world.player[2]! - from[2]!)).toBeGreaterThan(2);
  expect(world.body.lamp).toBe(true);
  expect(world.active('gate')).toBe(true);
  until(world, () => clipState(world, 'visite').status === 'done', 600);
  expect(clipState(world, 'visite').error).toBeFalsy();
  ticks(world, 2);
  expect(world.animation!.cinematic).toBeUndefined();
  expect(done(world)).toBe(true);
});

test('ANIM-06 : chaque palier anime exactement le nombre annoncé, pour chaque famille', () => {
  for (const kind of stressKinds) {
    const capacity = stressCapacity(kind);
    for (const level of stressLevels) {
      const world = new World(animationStressRoom({ kind, autoplay: level }));
      ticks(world, 3);
      const engine = world.animation!;
      const playing = new Set(engine.describe().filter(item => item.status !== 'idle').map(item => item.id));
      if (level === 0) {
        expect(playing.size, `${kind}/0`).toBe(0);
        continue;
      }
      const values = world.room.animations!.clips.filter(item => playing.has(item.id))
        .reduce((sum, item) => sum + item.tracks.reduce((count, track) => count + ('targets' in track ? track.targets.length : 0), 0), 0);
      expect(values, `${kind}/${level}`).toBe(Math.min(level, capacity));
    }
  }
  expect(stressCapacity('mixed')).toBe(500);
  expect(stressCapacity('functional')).toBe(125);
});

test('ANIM-06 : le bouton à crans ajoute et retire les paliers', async () => {
  const world = await open('anim-charge');
  ticks(world, 5);
  const playing = () => world.animation!.describe().filter(item => item.status === 'playing').length;
  expect(playing()).toBe(0);
  world.player.splice(0, 3, 0, 0, 1.65);
  expect(act(world, { type: 'set-step', entity: 'load', index: 1 })).toBe(true);
  ticks(world, 4);
  expect(playing()).toBe(1);
  expect(world.active('palier-1')).toBe(true);
  expect(act(world, { type: 'set-step', entity: 'load', index: 5 })).toBe(true);
  ticks(world, 4);
  expect(playing()).toBe(5);
  expect(done(world)).toBe(true);
  // Decorative loops: the simulation evaluates none of them.
  expect(world.animation!.compiled.functional).toEqual([]);
  expect(act(world, { type: 'set-step', entity: 'load', index: 0 })).toBe(true);
  ticks(world, 4);
  expect(playing()).toBe(0);
});

test('ANIM-07 : l’énigme se résout dans l’ordre, et le projecteur reste éteint si le cadran est arrêté ailleurs', async () => {
  const world = await open('anim-enigme');
  ticks(world, 30);
  // Out of power: no instruction, the dial is still, the projector is dark.
  expect(world.active('consigne')).toBe(false);
  expect(clipState(world, 'cadran').status).toBe('idle');
  press(world, 'belt-switch');
  until(world, () => world.active('crate-plate'));
  ticks(world, 3);
  expect(world.active('belt-run')).toBe(false);
  expect(world.active('power')).toBe(true);
  until(world, () => world.active('work-light'));
  ticks(world, 2);
  expect(world.active('consigne')).toBe(true);
  expect(world.active('cell-lamp')).toBe(true);
  until(world, () => clipState(world, 'cadran').status === 'playing');
  // The lamp that glows is the one the signal names.
  const glowing = () => Array.from({ length: 6 }, (_, index) => visual(world, `dial-${index + 1}`, 'material.emission') as number).findIndex(value => value > 1) + 1;
  until(world, () => world.signalValue('position') === 2);
  ticks(world, 3);
  expect(glowing()).toBe(2);
  // Stopped on the wrong lamp: locked stays false, the projector has no power.
  press(world, 'stop-switch');
  ticks(world, 30);
  expect(world.signalValue('position')).toBe(2);
  expect(world.active('locked')).toBe(false);
  press(world, 'stop-switch');
  until(world, () => world.signalValue('position') === 4);
  press(world, 'stop-switch');
  ticks(world, 30);
  expect(world.signalValue('position')).toBe(4);
  expect(glowing()).toBe(4);
  expect(world.active('locked')).toBe(true);
  expect(world.active('locked-lamp')).toBe(true);
  // The photo of the plan, kept on the blank floppy, then given to the projector.
  const near = (id: string) => { const [x, , z] = world.room.entities.find(entity => entity.id === id)!.position; world.player.splice(0, 3, x, 0, z + 0.55); };
  near('vierge');
  expect(use(world, 'vierge')).toBe(true);
  expect(world.apply({ type: 'photo', content: { code: 'cadence-plan', images: [], throwRatio: 1.2, aspect: 4 / 3 } })).toBe(true);
  expect(world.apply({ type: 'memorize' })).toBe(true);
  near('slide');
  expect(use(world, 'slide')).toBe(true);
  ticks(world, 3);
  expect(world.active('slide')).toBe(true);
  expect(world.active('reader')).toBe(true);
  expect(world.active('exit-door')).toBe(true);
  expect(done(world)).toBe(true);
  ticks(world, 30);
  expect(clipState(world, 'ouverture').status).toBe('playing');
  expect(visual(world, 'dial-1', 'material.color')).toBe('#3ddc84');
});

test('ANIM-07 : sans le cadran verrouillé, la bonne disquette ne suffit pas', async () => {
  const world = await open('anim-enigme');
  const near = (id: string) => { const [x, , z] = world.room.entities.find(entity => entity.id === id)!.position; world.player.splice(0, 3, x, 0, z + 0.55); };
  near('vierge');
  use(world, 'vierge');
  world.apply({ type: 'photo', content: { code: 'cadence-plan', images: [], throwRatio: 1.2, aspect: 4 / 3 } });
  world.apply({ type: 'memorize' });
  near('slide');
  expect(use(world, 'slide')).toBe(true);
  ticks(world, 30);
  expect(world.active('slide')).toBe(false);
  expect(world.active('reader')).toBe(false);
  expect(world.detectorReason('reader')).toMatchObject({ reason: 'projector-off' });
});

test('les scènes de référence passent les contrôles de niveau et reprennent d’un instantané en cours d’animation', async () => {
  for (const key of ['anim-eclairage', 'anim-convoyeur', 'anim-cellule', 'anim-sequence', 'anim-cinematique', 'anim-charge', 'anim-enigme']) {
    const room = roomSchema.parse(await findLabScene(key)!.load()) as Room;
    expect(levelIssues(room).filter(issue => issue.severity === 'error'), key).toEqual([]);
    const world = new World(room);
    ticks(world, 45);
    const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
    const restored = World.restore(room, snapshot)!;
    expect(restored, key).toBeDefined();
    ticks(world, 30);
    ticks(restored, 30);
    expect(restored.snapshot(), key).toEqual(world.snapshot());
  }
});

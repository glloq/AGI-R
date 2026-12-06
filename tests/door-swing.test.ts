import * as T from 'three';
import { expect, it } from 'vitest';
import { swingBodies, swingGeometry } from '../src/content/door-swing';
import { createClosedRoom } from '../src/content/room-builder';
import { ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { DoorMotion, doorPose } from '../src/rendering/door-motion';
import { World } from '../src/runtime/world';

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
const door = (swing?: Record<string, string>) => part({
  id: 'door', label: 'Porte', position: [0, 0.45, 0], size: [0.8, 0.9, 0.05], color: '#a07850', solid: true,
  mechanism: { type: 'door', travel: [0.8, 0, 0], ...(swing ? { swing } : {}) },
});
const room = (entity: Entity): Room => {
  const shell = createClosedRoom('swing', 'Porte battante', { width: 4, depth: 4, height: 2.4 });
  return roomSchema.parse({
    ...shell, spawn: [1, 0, 1.4],
    entities: [...shell.entities, entity,
      part({ id: 'switch', label: 'Interrupteur', position: [1, 0.4, 1], size: [0.1, 0.1, 0.1], color: '#cccccc', solid: false, mechanism: { type: 'switch', initial: false } })],
    links: [{ from: 'switch', to: 'door', input: 'in' }],
  });
};
const line = (world: World, from: [number, number, number], to: [number, number, number]) => world.obstruction(from, to, 0, 'switch') >= 1;

it('un vantail tourne de 90° autour de ses gonds, vers le côté demandé', () => {
  const { hinge, open, openSize, sign } = swingGeometry([0, 0.45, 0], [0.8, 0.9, 0.05], { hinge: '-x', toward: '+z' });
  expect(hinge).toEqual([-0.4, 0.45, 0]);
  expect(open).toEqual([-0.4, 0.45, 0.4]);
  expect(openSize).toEqual([0.05, 0.9, 0.8]);
  // The drawn turn (three.js rotation about y) takes the closed leaf onto the open box, for all
  // eight hinge/side pairs.
  for (const hingeSide of ['+x', '-x', '+z', '-z'] as const) {
    for (const toward of (hingeSide[1] === 'x' ? ['+z', '-z'] : ['+x', '-x']) as ('+x' | '-x' | '+z' | '-z')[]) {
      const size = hingeSide[1] === 'x' ? [0.8, 0.9, 0.05] : [0.05, 0.9, 0.8];
      const entity = part({ ...door(), size, mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: hingeSide, toward } } });
      const geometry = swingGeometry([0, 0.45, 0], size, { hinge: hingeSide, toward });
      const pose = doorPose(entity, [0, 0.45, 0], 1);
      expect(pose.turn).toBeCloseTo(geometry.sign * Math.PI / 2);
      pose.position.forEach((value, k) => expect(value, `${hingeSide} ${toward}`).toBeCloseTo(geometry.open[k]!));
      const offset = new T.Vector3(0, 0, 0).sub(new T.Vector3(...geometry.hinge)).applyAxisAngle(new T.Vector3(0, 1, 0), pose.turn);
      expect(geometry.hinge[0] + offset.x).toBeCloseTo(geometry.open[0]);
      expect(geometry.hinge[2] + offset.z).toBeCloseTo(geometry.open[2]);
    }
  }
  expect(sign).toBe(swingGeometry([0, 0.45, 0], [0.8, 0.9, 0.05], { hinge: '-x', toward: '+z' }).sign);
});

it('sur les trois axes, le vantail dessiné ouvert occupe exactement sa boîte de collision ouverte', () => {
  const sides = ['+x', '-x', '+y', '-y', '+z', '-z'] as const;
  let pairs = 0;
  for (const hinge of sides) {
    for (const toward of sides) {
      if (hinge[1] === toward[1]) continue;
      // A leaf long along the hinge axis, thin along the opening one, medium across.
      const size = [0.3, 0.3, 0.3];
      size['xyz'.indexOf(hinge[1]!)] = 1.2;
      size['xyz'.indexOf(toward[1]!)] = 0.06;
      const centre: [number, number, number] = [0.5, 1.5, -0.4];
      const entity = part({ ...door(), position: centre, size, mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge, toward } } });
      const geometry = swingGeometry(centre, size, { hinge, toward });
      const pose = doorPose(entity, centre, 1);
      // The leaf turned by the drawn rotation about its hinge line covers the open box.
      const axis = new T.Vector3(...([0, 1, 2].map(k => (k === pose.axis ? 1 : 0)) as [number, number, number]));
      const box = new T.Box3();
      for (const corner of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const local = new T.Vector3(...([0, 1, 2].map(k => ((corner >> k) & 1 ? 0.5 : -0.5) * size[k]!) as [number, number, number]));
        box.expandByPoint(local.applyAxisAngle(axis, pose.turn).add(new T.Vector3(...pose.position)));
      }
      const label = `${hinge} → ${toward}`;
      [0, 1, 2].forEach(k => {
        expect(box.min.getComponent(k), label).toBeCloseTo(geometry.open[k]! - geometry.openSize[k]! / 2);
        expect(box.max.getComponent(k), label).toBeCloseTo(geometry.open[k]! + geometry.openSize[k]! / 2);
      });
      // Halfway, the leaf is turned by 45° and its centre is on the arc around the hinge line.
      const half = doorPose(entity, centre, 0.5);
      expect(Math.abs(half.turn)).toBeCloseTo(Math.PI / 4);
      expect(new T.Vector3(...half.position).distanceTo(new T.Vector3(...geometry.hinge))).toBeCloseTo(0.6);
      pairs++;
    }
  }
  expect(pairs).toBe(24);
});

it('charnière horizontale : barrière qui se lève, pont-levis qui s’abaisse, trappe qui bascule', () => {
  const play = (entity: Entity, from: [number, number, number], way: [number, number]) => {
    const world = new World(room(entity));
    const drive = () => {
      world.player.splice(0, 3, ...from);
      for (let i = 0; i < 90; i++) world.step(way[0], way[1], 1 / 30);
      return world.player[2];
    };
    const closed = drive();
    world.player.splice(0, 3, 1, 0, 1.4);
    world.heading = 0;
    expect(world.interact('switch')).toBe(true);
    return { closed, open: drive(), world };
  };
  // A barrier across the room, 35 cm high, lifted about its west end.
  const barrier = part({ id: 'door', label: 'Barrière', position: [0, 0.35, 0], size: [3.9, 0.08, 0.08], color: '#e0c020', solid: true,
    mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: '-x', toward: '+y' } } });
  const lifted = play(barrier, [0.6, 0, -1.4], [0, 1]);
  expect(lifted.closed).toBeLessThan(0);
  expect(lifted.open).toBeGreaterThan(1);
  // Open, the bar stands upright at the west end of the room.
  const [upright] = swingBodies(lifted.world.room.entities.find(entity => entity.id === 'door')!).slice(1);
  expect(upright!.size.map(value => Number(value.toFixed(2)))).toEqual([0.08, 3.9, 0.08]);
  // A drawbridge wall across the room, 1.2 m high: lowered towards +z, it lies on the floor.
  const bridge = part({ id: 'door', label: 'Pont-levis', position: [0, 0.6, 0], size: [3.9, 1.2, 0.06], color: '#8a5a3a', solid: true,
    mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: '-y', toward: '+z' } } });
  const lowered = play(bridge, [0.6, 0, -1.4], [0, 1]);
  expect(lowered.closed).toBeLessThan(0);
  expect(lowered.open).toBeGreaterThan(1);
  // A top-hung flap, 50 cm high: swung up towards −z, R-01 (38 cm) drives under it.
  const flap = part({ id: 'door', label: 'Trappe basculante', position: [0, 0.25, 0], size: [3.9, 0.5, 0.04], color: '#7d8790', solid: true,
    mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: '+y', toward: '-z' } } });
  const swung = play(flap, [0.6, 0, 1.4], [0, -1]);
  expect(swung.closed).toBeGreaterThan(0);
  expect(swung.open).toBeLessThan(-1);
});

it('une porte battante a deux états de collision : le vantail fermé, puis le vantail ouvert', () => {
  expect(swingBodies(door())).toHaveLength(1);
  expect(swingBodies(door({ hinge: '-x', toward: '+z' }))).toHaveLength(2);
  const world = new World(room(door({ hinge: '-x', toward: '+z' })));
  const through: [[number, number, number], [number, number, number]] = [[0, 0.3, -1], [0, 0.3, 1]];
  const beside: [[number, number, number], [number, number, number]] = [[-1, 0.3, 0.4], [0.2, 0.3, 0.4]];
  expect(line(world, ...through)).toBe(false);
  expect(line(world, ...beside)).toBe(true);
  expect(world.interact('switch')).toBe(true);
  expect(world.active('door')).toBe(true);
  // Open: the doorway is free, the leaf stands across the side it opened towards.
  expect(line(world, ...through)).toBe(true);
  expect(line(world, ...beside)).toBe(false);
  // A hinged door does not slide: its entity stays at its closed place.
  expect(world.position(world.room.entities.find(entity => entity.id === 'door')!)).toEqual([0, 0.45, 0]);
});

it('une porte coulissante glisse toujours de sa course', () => {
  const world = new World(room(door()));
  expect(world.interact('switch')).toBe(true);
  expect(world.position(world.room.entities.find(entity => entity.id === 'door')!)).toEqual([0.8, 0.45, 0]);
  expect(line(world, [0, 0.3, -1], [0, 0.3, 1])).toBe(true);
});

it('le mouvement dessiné suit le temps de simulation et repart d’où il est', () => {
  const motion = new DoorMotion(false, 0);
  expect(motion.update(false, 1, 0.8)).toEqual({ progress: 0, moving: false });
  expect(motion.update(true, 1, 0.8).progress).toBe(0);
  const half = motion.update(true, 1.4, 0.8);
  expect(half.progress).toBeCloseTo(0.5);
  expect(half.moving).toBe(true);
  // Closed again halfway: it goes back from there, and takes half the time.
  expect(motion.update(false, 1.4, 0.8).progress).toBeCloseTo(0.5);
  expect(motion.update(false, 1.8, 0.8)).toEqual({ progress: 0, moving: false });
  // Without duration it jumps; a new run of the world (clock back to 0) draws the door as it is.
  expect(motion.update(true, 1.8, 0).progress).toBe(1);
  expect(motion.update(false, 0, 0.8)).toEqual({ progress: 0, moving: false });
});

it('le schéma vérifie les gonds, et une salle v26 migre sans changement', () => {
  const issues = (entity: Entity) => {
    const result = roomSchema.safeParse({ ...room(door()), entities: room(door()).entities.map(item => (item.id === 'door' ? entity : item)) });
    return result.success ? [] : result.error.issues.map(issue => issue.message);
  };
  expect(issues(door({ hinge: '-x', toward: '+z' }))).toEqual([]);
  expect(issues(door({ hinge: '-x', toward: '+x' })).join()).toMatch(/Porte battante/);
  expect(issues(door({ hinge: '+z', toward: '+x' })).join()).toMatch(/Porte battante/);
  // v28: a horizontal hinge line, at the bottom (drawbridge) or the top (flap) of the leaf.
  expect(issues(door({ hinge: '-y', toward: '+z' }))).toEqual([]);
  expect(issues(door({ hinge: '+y', toward: '-z' }))).toEqual([]);
  expect(issues(door({ hinge: '-y', toward: '+y' })).join()).toMatch(/Porte battante/);
  const v27 = { ...room(door({ hinge: '-y', toward: '+z' })), schemaVersion: 27 };
  expect(roomSchema.parse(v27).schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  const old = { ...room(door()), schemaVersion: 26 };
  const migrated = roomSchema.parse(old);
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.entities).toEqual(room(door()).entities);
});

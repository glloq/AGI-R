/**
 * Cost of pushing a block by contact (ADR 0086), per fixed tick, without WebGL nor DOM; minimum
 * of several runs. Three situations, each against R-01 driving the same way with nothing to push:
 *
 * - « chargée » : a 12 × 10 m room holding 120 solid obstacles (8 times the Normal budget of
 *   moving bodies), a weight plate on the way: driving freely, pressed against a wall (each
 *   refused move looks for a block), pushing a crate;
 * - « optique » : the Lab scene with the longest light paths, a crate added in a free lane: each
 *   tick of a push moves a solid, so the signals and the light paths are computed again;
 * - the bodies the robot tests in the most crowded scene of the catalogue (point 5 of the plan:
 *   a spatial grid only if this count calls for it).
 *
 *   npm run bench:push   → docs/engine/data/push-bench.json
 *
 * Node on the development machine: times compare situations on one machine, they qualify no
 * hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { createClosedRoom } from '../../src/content/room-builder';
import { type Room } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { World } from '../../src/runtime/world';
import { loadLabScenes } from '../../tests/lab-scenes';

// 5 s: the robot driving freely stays short of the far wall.
const TICKS = 150;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 7);
const collect = (globalThis as { gc?: () => void }).gc;
const CRATE = { id: 'bench-crate', label: 'Caisse du banc', size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 } };

/** 120 obstacles on a grid, a free lane along x = 0; the robot at z 4.6, facing the far wall at z −5. */
function loadedRoom(crate: boolean, wall: boolean): Room {
  const shell = createClosedRoom('push-bench', 'Banc de poussée', { width: 12, depth: 10, height: 2.5 });
  const entities: unknown[] = [...shell.entities];
  for (let index = 0; index < 120; index++) {
    const column = index % 12;
    const x = -5.5 + column * 1 + (column >= 6 ? 1 : 0);
    const z = -4.5 + Math.floor(index / 12) * 1;
    entities.push({ id: `o${index}`, label: `Obstacle ${index}`, position: [x, 0.3, z], size: [0.3, 0.6, 0.3], color: '#777777', solid: true });
  }
  entities.push({ id: 'plate', label: 'Plaque', position: [0, 0.015, -1], size: [0.5, 0.03, 0.5], color: '#75d9af', solid: false, mechanism: { type: 'weight-plate', threshold: 5 } });
  if (crate) entities.push({ ...CRATE, position: [0, 0.2, 4] });
  if (wall) entities.push({ id: 'stop', label: 'Butée', position: [0, 0.5, 4.2], size: [1, 1, 0.1], color: '#888888', solid: true });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 4.6], entities });
}

function measure(room: Room, place?: (world: World) => void) {
  const runs = Array.from({ length: RUNS }, () => {
    const world = new World(room);
    place?.(world);
    // Warm-up: up to speed, against the crate.
    for (let tick = 0; tick < 30; tick++) world.drive(1, 0, TICK_SECONDS);
    const from = world.player[2];
    const started = performance.now();
    for (let tick = 0; tick < TICKS; tick++) world.drive(1, 0, TICK_SECONDS);
    const micros = (performance.now() - started) / TICKS * 1000;
    const travelled = from - world.player[2];
    const snapshot = JSON.stringify(world.snapshot());
    // Garbage: a short window after a collection, so that no collection runs inside it.
    collect?.();
    const heap = process.memoryUsage().heapUsed;
    for (let tick = 0; tick < 10; tick++) world.drive(1, 0, TICK_SECONDS);
    return { micros, bytes: (process.memoryUsage().heapUsed - heap) / 10, travelled, snapshot };
  });
  expect(new Set(runs.map(run => run.snapshot)).size).toBe(1);
  return {
    tickMicros: Number(Math.min(...runs.map(run => run.micros)).toFixed(2)),
    // The largest window: a collection inside one could only lower it.
    bytesPerTick: Math.round(Math.max(...runs.map(run => run.bytes))),
    travelled: Number(runs[0]!.travelled.toFixed(3)),
  };
}

/** A free lane in `room` for a 40 cm crate and the robot behind it (heading 0, towards −z). */
function lane(room: Room): [number, number] | undefined {
  const world = new World(room);
  const solids = world.bodies.filter(body => body.solid);
  const free = (x: number, z: number, w: number, d: number) => solids.every(body => {
    const [bx, by, bz] = body.position;
    return by - body.size[1] / 2 >= 0.6 || by + body.size[1] / 2 <= 0.07 ||
      Math.abs(bx - x) >= (body.size[0] + w) / 2 || Math.abs(bz - z) >= (body.size[2] + d) / 2;
  });
  for (let z = 4; z > -4; z -= 0.25) {
    for (let x = -4; x <= 4; x += 0.25) {
      // The crate, the robot 45 cm behind, and 1.5 m of floor ahead.
      if (free(x, z - 0.6, 0.45, 2.3) && world.canSpawn([x, 0, z + 0.45])) return [x, z];
    }
  }
  return undefined;
}

it('mesure le coût d’une poussée au contact', async () => {
  const chargee = {
    libre: measure(loadedRoom(false, false)),
    contreMur: measure(loadedRoom(false, true)),
    poussee: measure(loadedRoom(true, false)),
  };
  // Pushing really happened, slower than driving freely.
  expect(chargee.poussee.travelled).toBeGreaterThan(2);
  expect(chargee.poussee.travelled).toBeLessThan(chargee.libre.travelled);
  expect(chargee.contreMur.travelled).toBeLessThan(0.5);

  const scenes = await loadLabScenes();
  let optical: { key: string; room: Room; segments: number } | undefined;
  let crowded = { key: '', bodies: 0 };
  for (const scene of scenes) {
    const world = new World(scene.room);
    if (world.layers.robot.length > crowded.bodies) crowded = { key: scene.key, bodies: world.layers.robot.length };
    const segments = world.opticalResult.segments.length;
    if (segments > (optical?.segments ?? 0)) optical = { key: scene.key, room: world.room, segments };
  }
  expect(optical).toBeDefined();
  const spot = lane(optical!.room)!;
  expect(spot).toBeDefined();
  const [x, z] = spot;
  const at = (world: World) => { world.player.splice(0, 3, x, 0, z + 0.45); world.heading = 0; };
  const withCrate = roomSchema.parse({ ...optical!.room, entities: [...optical!.room.entities, { ...CRATE, position: [x, 0.2, z - 0.25] }] });
  const optique = { scene: optical!.key, segments: optical!.segments, libre: measure(optical!.room, at), poussee: measure(withCrate, at) };
  expect(optique.poussee.travelled).toBeGreaterThan(0.5);
  expect(optique.libre.travelled).toBeGreaterThan(optique.poussee.travelled);

  const share = (micros: number) => Number((micros / (TICK_SECONDS * 1e6)).toFixed(5));
  const report = {
    node: process.version, ticks: TICKS, tickSeconds: TICK_SECONDS, runs: RUNS,
    note: 'Minimum de plusieurs passes ; machine de développement, non qualifiant (docs/03). « surcoût » : poussée moins conduite libre, même salle ; « part du pas » : surcoût / 33,3 ms.',
    chargee: { ...chargee, surcoutMicros: Number((chargee.poussee.tickMicros - chargee.libre.tickMicros).toFixed(2)), partDuPas: share(chargee.poussee.tickMicros - chargee.libre.tickMicros) },
    optique: { ...optique, surcoutMicros: Number((optique.poussee.tickMicros - optique.libre.tickMicros).toFixed(2)), partDuPas: share(optique.poussee.tickMicros - optique.libre.tickMicros) },
    corpsDuRobot: crowded,
  };
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync('docs/engine/data/push-bench.json', JSON.stringify(report, null, 1) + '\n');
  console.log(`\npoussée : ${JSON.stringify(report, null, 1)}`);
}, 600_000);

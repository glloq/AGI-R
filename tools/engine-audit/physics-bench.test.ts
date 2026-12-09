/**
 * Cost of the movement physics (ADR 0132), per fixed tick, without WebGL nor DOM. Each situation
 * is the same input script (throttle and steering as a function of the tick) played on a world;
 * every tick is timed on its own, so that the 95th centile is read as well as the mean. Reported
 * per situation: mean and p95 (minimum of several runs), bytes allocated per tick, ground queries
 * of the robot per tick, solids tested by the block dynamics per tick, blocks awake at the end.
 *
 * Situations:
 * - « béton » : an empty 12 × 12 m room, no `physics` anywhere (the path of every room made before
 *   v60): at rest, driving;
 * - « béton déclaré » : the same floor declared `concrete` (a room with `physics`, on the
 *   reference surface): the cost of having materials without leaving the legacy path;
 * - « huile » : the same script on oily metal (skids at every turn);
 * - « pont » : driving on a 30 cm deck (the balance looks at the edge every tick);
 * - « rampe » : up and down an icy ramp (slope, slide);
 * - « chargée » : 78 static solids and 64 blocks with dynamics, all asleep (150 entities, the
 *   most a room may hold): at rest, driving, pushing one more block;
 * - « chute » : 16 blocks with gravity falling together from 1 m (worst case of the dynamics);
 * - the Lab scene « physique » : at rest (after everything fell asleep) and driving.
 *
 *   npm run bench:physics   → docs/engine/data/physics-bench.json
 *
 * Node on the development machine: times compare situations on one machine, they qualify no
 * hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { physicsLabRoom } from '../../tests/fixtures/scenes/physics-lab';
import { createClosedRoom } from '../../src/content/room-builder';
import { type Room } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { World } from '../../src/runtime/world';

const TICKS = 300;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 7);
const collect = (globalThis as { gc?: () => void }).gc;
type Script = (tick: number) => readonly [number, number];

/** A lap that never reaches a wall: forward with slow weaving, a hard turn every two seconds. */
const lap: Script = tick => [1, tick % 60 < 20 ? 1 : tick % 60 < 40 ? -0.3 : 0];
const still: Script = () => [0, 0];
const ahead: Script = () => [1, 0];
/** Up for 1.5 s, down for 1.5 s. */
const shuttle: Script = tick => [tick % 90 < 45 ? 1 : -1, 0];

function room(id: string, entities: unknown[], spawn: [number, number, number] = [0, 0, 0]): Room {
  const shell = createClosedRoom(id, 'Banc de physique', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn, entities: [...shell.entities, ...entities] });
}
const solid = (id: string, position: number[], size: number[], extra: Record<string, unknown> = {}) =>
  ({ id, label: id, position, size, color: '#888888', solid: true, ...extra });
const tile = (material: string) => solid('dalle', [0, 0.01, 0], [11.8, 0.02, 11.8], { physics: { material } });

function loaded(pushed: boolean): Room {
  const entities: unknown[] = [];
  // 78 posts on a 13 × 6 grid west and east of a free middle lane.
  for (let index = 0; index < 78; index++) {
    const column = index % 13;
    const x = column < 7 ? -5.7 + column * 0.6 : 2.1 + (column - 7) * 0.6;
    entities.push(solid(`p${index}`, [x, 0.3, -5.5 + Math.floor(index / 13) * 0.8], [0.12, 0.6, 0.12]));
  }
  // 64 sleeping blocks with gravity and sliding, south.
  for (let index = 0; index < 64; index++) {
    entities.push(solid(`b${index}`, [-5.6 + (index % 16) * 0.5 + (index % 16 >= 8 ? 3.4 : 0), 0.15, 1 + Math.floor(index / 16) * 0.5], [0.3, 0.3, 0.3],
      { mechanism: { type: 'push-block', weight: 1 }, physics: { mass: 6, gravity: true, slide: true } }));
  }
  if (pushed) entities.push(solid('caisse', [0, 0.2, 4.6], [0.4, 0.4, 0.4], { mechanism: { type: 'push-block', weight: 5 }, physics: { mass: 8, gravity: true } }));
  return room('physics-bench-loaded', entities, [0, 0, 5.1]);
}

function falling(): Room {
  const blocks = Array.from({ length: 16 }, (_, index) => solid(`c${index}`, [-3 + (index % 4) * 0.8, 1.15, -3 + Math.floor(index / 4) * 0.8], [0.3, 0.3, 0.3],
    { mechanism: { type: 'push-block', weight: 1 }, physics: { mass: 6, gravity: true } }));
  return room('physics-bench-fall', blocks, [4, 0, 4]);
}

interface Options { readonly warm?: number; readonly ticks?: number; readonly place?: (world: World) => void }

function measure(source: Room, script: Script, { warm = 30, ticks = TICKS, place }: Options = {}) {
  const times = new Float64Array(ticks);
  const runs = Array.from({ length: RUNS }, () => {
    const world = new World(source);
    place?.(world);
    for (let tick = 0; tick < warm; tick++) { const [throttle, steering] = script(tick); world.drive(throttle, steering, TICK_SECONDS); }
    const queries = world.groundQueries;
    const tests = world.blockStats.tests;
    for (let tick = 0; tick < ticks; tick++) {
      const [throttle, steering] = script(warm + tick);
      const started = performance.now();
      world.drive(throttle, steering, TICK_SECONDS);
      times[tick] = performance.now() - started;
    }
    const sorted = Array.from(times).sort((a, b) => a - b);
    const mean = sorted.reduce((sum, value) => sum + value, 0) / ticks * 1000;
    const p95 = sorted[Math.floor(ticks * 0.95)]! * 1000;
    const facts = { queries: (world.groundQueries - queries) / ticks, tests: (world.blockStats.tests - tests) / ticks, awake: world.blockStats.awake, sliding: world.motion.sliding };
    const snapshot = JSON.stringify(world.snapshot());
    // Garbage: a short window after a collection, so that no collection runs inside it.
    collect?.();
    const heap = process.memoryUsage().heapUsed;
    for (let tick = 0; tick < 10; tick++) { const [throttle, steering] = script(warm + ticks + tick); world.drive(throttle, steering, TICK_SECONDS); }
    return { mean, p95, bytes: (process.memoryUsage().heapUsed - heap) / 10, snapshot, facts };
  });
  // Deterministic: every run ends in the same state.
  expect(new Set(runs.map(run => run.snapshot)).size).toBe(1);
  return {
    meanMicros: Number(Math.min(...runs.map(run => run.mean)).toFixed(2)),
    p95Micros: Number(Math.min(...runs.map(run => run.p95)).toFixed(2)),
    bytesPerTick: Math.round(Math.min(...runs.map(run => run.bytes))),
    groundQueriesPerTick: Number(runs[0]!.facts.queries.toFixed(2)),
    blockTestsPerTick: Number(runs[0]!.facts.tests.toFixed(1)),
    awakeAtEnd: runs[0]!.facts.awake,
  };
}

it('mesure le coût de la physique du déplacement', () => {
  const bare = room('physics-bench-bare', []);
  const declared = room('physics-bench-concrete', [tile('concrete')], [0, 0.02, 0]);
  const oily = room('physics-bench-oil', [tile('oily')], [0, 0.02, 0]);
  const deck = room('physics-bench-deck', [solid('pont', [0, 0.15, 0], [11, 0.3, 11], { physics: { material: 'metal' } })], [0, 0.3, 0]);
  const ramp = room('physics-bench-ramp', [
    { id: 'rampe', label: 'rampe', position: [0, 0.45, 0], size: [2, 0.9, 6], color: '#888888', solid: false, shape: 'ramp', slope: '-z', physics: { material: 'ice' } },
  ], [0, 0, 1.5]);
  const scene = physicsLabRoom();
  const report = {
    node: process.version, ticks: TICKS, tickSeconds: TICK_SECONDS, runs: RUNS,
    note: 'Minimum de plusieurs passes, chaque pas chronométré seul (moyenne et 95ᵉ centile, µs par pas de 33,3 ms) ; machine de développement, non qualifiant (docs/03).',
    beton: { repos: measure(bare, still), conduite: measure(bare, lap) },
    betonDeclare: { repos: measure(declared, still), conduite: measure(declared, lap) },
    huile: { conduite: measure(oily, lap) },
    pont: { conduite: measure(deck, lap) },
    rampe: { navette: measure(ramp, shuttle) },
    chargee: {
      repos: measure(loaded(false), still),
      conduite: measure(loaded(false), ahead, { ticks: 150 }),
      poussee: measure(loaded(true), ahead, { ticks: 150 }),
    },
    chute: { blocs: measure(falling(), still, { warm: 0, ticks: 12 }) },
    scenePhysique: {
      repos: measure(scene, still, { warm: 400 }),
      conduite: measure(scene, lap, { warm: 400, ticks: 150 }),
    },
  };
  // What the figures must show (targets of the brief, § 15).
  expect(report.huile.conduite.groundQueriesPerTick).toBeLessThanOrEqual(report.beton.conduite.groundQueriesPerTick + 1);
  expect(report.chargee.repos.blockTestsPerTick).toBe(0);
  expect(report.chargee.repos.awakeAtEnd).toBe(0);
  // No copy of a position per body and per test any more: 64 sleeping blocks and 78 posts cost a
  // twentieth of what they did (22 kB per tick before, about 1 kB now).
  expect(report.chargee.repos.bytesPerTick).toBeLessThan(8000);
  expect(report.chargee.conduite.bytesPerTick).toBeLessThan(16000);
  expect(report.scenePhysique.repos.awakeAtEnd).toBe(0);
  expect(report.chute.blocs.blockTestsPerTick).toBeGreaterThan(0);
  mkdirSync('docs/engine/data', { recursive: true });
  const label = process.env.AGI_R_BENCH_LABEL;
  writeFileSync(`docs/engine/data/physics-bench${label ? `-${label}` : ''}.json`, JSON.stringify(report, null, 1) + '\n');
  console.log(`\nphysique : ${JSON.stringify(report, null, 1)}`);
}, 600_000);

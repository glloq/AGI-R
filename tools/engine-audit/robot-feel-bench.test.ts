/**
 * What R-01's reactions to the ground cost per drawn image (`npm run bench:feel`): the chain the
 * session and the view run at 20 images a second, part by part, without WebGL nor DOM.
 *
 *   sol        World.trackSamples: the ground under the four ends of the tracks
 *   suspension SuspensionRig.update: seven springs towards the pose of that ground
 *   coque      DriveFeel.update: lean, sway, teeter, shake, landing
 *   humeur     RobotMood.update and pose, with the incline of the ground
 *   modele     LowPolyRobot: pose, mood, head, grousers along the belts
 *
 * Node on the development machine: it compares parts and situations on one machine and qualifies
 * no hardware (docs/03). Written to docs/engine/data/robot-feel-bench[-label].json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { physicsLabRoom } from '../../tests/fixtures/scenes/physics-lab';
import { createClosedRoom } from '../../src/content/room-builder';
import { type Room } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { LowPolyRobot } from '../../src/rendering/robot-lowpoly';
import { SuspensionRig } from '../../src/rendering/suspension-rig';
import { DriveFeel, withFeel } from '../../src/runtime/drive-feel';
import { ROBOT_MODES } from '../../src/runtime/robot-body';
import { inclineOf, RobotMood } from '../../src/runtime/robot-mood';
import { World } from '../../src/runtime/world';

const FRAMES = 600;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
const FRAME_SECONDS = 1 / 20;
const collect = (globalThis as { gc?: () => void }).gc;
type Script = (tick: number) => readonly [number, number];
const lap: Script = tick => [1, tick % 60 < 20 ? 1 : tick % 60 < 40 ? -0.3 : 0];
const still: Script = () => [0, 0];
const PARTS = ['sol', 'suspension', 'coque', 'humeur', 'modele'] as const;

function room(id: string, entities: unknown[]): Room {
  const shell = createClosedRoom(id, 'Banc des réactions', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 5.1], entities: [...shell.entities, ...entities] });
}
/** 78 posts and 64 sleeping blocks: the loaded room of `bench:physics`. */
function loaded(): Room {
  const entities: unknown[] = [];
  for (let index = 0; index < 78; index++) {
    const column = index % 13;
    const x = column < 7 ? -5.7 + column * 0.6 : 2.1 + (column - 7) * 0.6;
    entities.push({ id: `p${index}`, label: 'poteau', position: [x, 0.3, -5.5 + Math.floor(index / 13) * 0.8], size: [0.12, 0.6, 0.12], color: '#888888', solid: true });
  }
  for (let index = 0; index < 64; index++) {
    entities.push({ id: `b${index}`, label: 'bloc', position: [-5.6 + (index % 16) * 0.5 + (index % 16 >= 8 ? 3.4 : 0), 0.15, 1 + Math.floor(index / 16) * 0.5], size: [0.3, 0.3, 0.3], color: '#888888', solid: true,
      mechanism: { type: 'push-block', weight: 1 }, physics: { mass: 6, gravity: true, slide: true } });
  }
  return room('feel-bench-loaded', entities);
}

function measure(source: Room, script: Script) {
  const runs = Array.from({ length: RUNS }, () => {
    const world = new World(source);
    const rig = new SuspensionRig();
    const feel = new DriveFeel();
    const mood = new RobotMood({ idleDelay: 30, reduced: false }, 0);
    const robot = new LowPolyRobot();
    const spent = { sol: 0, suspension: 0, coque: 0, humeur: 0, modele: 0 };
    let ticks = 0;
    let owed = 0;
    const frame = (index: number, timed: boolean) => {
      // 30 ticks for 20 images a second: one or two ticks before each image.
      owed += FRAME_SECONDS / TICK_SECONDS;
      while (owed >= 1) { const [throttle, steering] = script(ticks++); world.drive(throttle, steering, TICK_SECONDS); owed -= 1; }
      const now = index * FRAME_SECONDS;
      let mark = performance.now();
      world.trackSamples();
      let next = performance.now();
      if (timed) spent.sol += next - mark;
      mark = next;
      const pose = rig.update(world, now * 1000);
      next = performance.now();
      if (timed) spent.suspension += next - mark;
      mark = next;
      const driven = feel.update(world.motion, { now, airborne: world.airborne, heading: world.heading, lean: ROBOT_MODES[world.body.mode].drive.lean });
      next = performance.now();
      if (timed) spent.coque += next - mark;
      mark = next;
      mood.update({ now, edge: false, airborne: world.airborne, height: world.player[1], empty: false, bumped: undefined, straining: world.straining, riding: world.riding,
        perched: false, listening: false, low: false, incline: inclineOf(world.groundPitch()) });
      const shown = withFeel(mood.pose(now, 0), driven);
      next = performance.now();
      if (timed) spent.humeur += next - mark;
      mark = next;
      robot.setPose(pose);
      robot.update(world.player as [number, number, number], world.heading, world.motion.spin);
      robot.crouch(0);
      robot.express(shown);
      robot.closeEyes(shown.eyes);
      robot.pointHead(world.body.head + shown.neck, shown.headYaw, shown.headPitch, shown.headRoll);
      next = performance.now();
      if (timed) spent.modele += next - mark;
    };
    for (let index = 0; index < 120; index++) frame(index, false);
    const queries = world.groundQueries;
    for (let index = 0; index < FRAMES; index++) frame(120 + index, true);
    const asked = (world.groundQueries - queries) / FRAMES;
    collect?.();
    const heap = process.memoryUsage().heapUsed;
    for (let index = 0; index < 20; index++) frame(120 + FRAMES + index, false);
    const bytes = (process.memoryUsage().heapUsed - heap) / 20;
    robot.dispose();
    return { spent, asked, bytes };
  });
  const micros = Object.fromEntries(PARTS.map(part => [part, Number((Math.min(...runs.map(run => run.spent[part])) / FRAMES * 1000).toFixed(2))])) as Record<(typeof PARTS)[number], number>;
  return {
    microsPerFrame: micros,
    totalMicros: Number(PARTS.reduce((sum, part) => sum + micros[part], 0).toFixed(2)),
    // Simulation ticks included (their own ground query each): what the whole image asks.
    groundQueriesPerFrame: Number(runs[0]!.asked.toFixed(2)),
    bytesPerFrameWithTicks: Math.round(Math.min(...runs.map(run => run.bytes))),
  };
}

it('mesure ce que coûtent les réactions de R-01 au sol, par image', () => {
  const bare = room('feel-bench-bare', []);
  const scene = physicsLabRoom();
  const report = {
    node: process.version, frames: FRAMES, runs: RUNS,
    note: 'Minimum de plusieurs passes, µs par image de 50 000 µs ; machine de développement, non qualifiant (docs/03).',
    beton: { repos: measure(bare, still), conduite: measure(bare, lap) },
    chargee: { repos: measure(loaded(), still), conduite: measure(loaded(), lap) },
    scenePhysique: { repos: measure(scene, still), conduite: measure(scene, lap) },
  };
  // The whole chain stays far below a thousandth of an image, in the heaviest room.
  expect(report.chargee.conduite.totalMicros).toBeLessThan(500);
  const label = process.env.AGI_R_BENCH_LABEL;
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync(`docs/engine/data/robot-feel-bench${label ? `-${label}` : ''}.json`, JSON.stringify(report, null, 1) + '\n');
});

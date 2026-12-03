/**
 * Simulation benchmark (docs/engine/04-audit-cpu-gpu-memoire.md): cost of one fixed tick of the logical world
 * in every Lab scene and campaign room, without WebGL nor DOM. Deterministic inputs (the seeded
 * trajectories of the benchmark page); the final snapshot of each run is fingerprinted, so that an
 * optimisation of the simulation can be proved to leave every state identical.
 *
 *   npm run bench:sim                    → docs/engine/data/sim-bench.json (label « courant »)
 *   AGI_R_BENCH_LABEL=avant npm run bench:sim
 *
 * Node on the development machine: times compare two revisions on one machine, they qualify no
 * hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { trajectory } from '../../src/core/benchmark-scenarios';
import { TICK_SECONDS } from '../../src/core/clock';
import { campaignRooms } from '../../src/content/campaign';
import { roomFingerprint, simulateTick } from '../../src/runtime/replay';
import { World } from '../../src/runtime/world';
import type { WorldAction } from '../../src/runtime/world-snapshot';
import { loadLabScenes } from '../../tests/lab-scenes';

const TICKS = 1800;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
const collect = (globalThis as { gc?: () => void }).gc;

interface Mode {
  readonly id: string;
  /** Actions queued on the first tick (lamp, projector). */
  readonly setup: readonly WorldAction[];
  readonly drive: boolean;
}

const PHOTO = { type: 'photo', content: { images: [], throwRatio: 1.2, aspect: 4 / 3 } } as unknown as WorldAction;
const MODES: readonly Mode[] = [
  { id: 'repos', setup: [], drive: false },
  { id: 'conduite', setup: [], drive: true },
  { id: 'conduite+lampe', setup: [{ type: 'lamp' }], drive: true },
  { id: 'conduite+projecteur', setup: [PHOTO, { type: 'projector', on: true }], drive: true },
];

/**
 * Seed of a scene's trajectory, from its key (FNV-1a): adding a scene to the catalogue leaves the
 * inputs, hence the fingerprints, of every other scene unchanged.
 */
function seedOf(key: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  return hash >>> 0;
}

function run(room: unknown, mode: Mode, seed: number) {
  const world = new World(room);
  const pilot = trajectory(seed);
  // What a session also asks the world once per drawn frame (20 per second for 30 ticks).
  let frameWork = 0;
  collect?.();
  const heapBefore = process.memoryUsage().heapUsed;
  const started = performance.now();
  for (let tick = 0; tick < TICKS; tick++) {
    simulateTick(world, { drive: mode.drive ? pilot.at(tick) : [0, 0], actions: tick === 0 ? mode.setup : [] });
    if (tick % 3 !== 2) {
      const at = performance.now();
      world.interactables();
      for (const entity of world.room.entities) {
        world.visible(entity);
        world.position(entity);
      }
      frameWork += performance.now() - at;
    }
  }
  const elapsed = performance.now() - started;
  const heap = process.memoryUsage().heapUsed - heapBefore;
  // The objectives proven (docs/engine/19) are not simulation state: left out, so that a
  // fingerprint compares with those taken before a scene declared objectives.
  const state: Partial<ReturnType<World['snapshot']>> = world.snapshot();
  delete state.objectives;
  return { tickMicros: (elapsed - frameWork) / TICKS * 1000, frameMicros: frameWork / (TICKS * 2 / 3) * 1000, heapPerTick: heap / TICKS, final: roomFingerprint(state) };
}

it('mesure le coût d’un tick de simulation dans chaque salle', async () => {
  const scenes = [
    ...(await loadLabScenes()).map(scene => ({ key: scene.key, room: scene.room })),
    ...campaignRooms.map((room, index) => ({ key: `campagne-${index}-${(room as { id: string }).id}`, room })),
  ];
  // AGI_R_BENCH_ONLY=clé,clé : a few scenes only, to repeat a comparison (written to AGI_R_BENCH_OUT if set).
  const only = process.env.AGI_R_BENCH_ONLY?.split(',');
  const rows = [];
  for (const scene of only ? scenes.filter(candidate => only.includes(candidate.key)) : scenes) {
    const probe = new World(scene.room);
    const stats = {
      entities: probe.room.entities.length,
      bodies: probe.bodies.length,
      links: probe.room.links.length,
      lights: probe.room.entities.filter(entity => entity.mechanism?.type === 'light').length,
      lightSensors: probe.room.entities.filter(entity => entity.mechanism?.type === 'light-sensor').length,
      hiddenMarkings: probe.room.entities.filter(entity => entity.mechanism?.type === 'decal' && entity.mechanism.reveal !== 'always').length,
    };
    const modes: Record<string, { tickMicros: number; frameMicros: number; heapPerTick: number | null; final: string }> = {};
    for (const mode of MODES) {
      const results = Array.from({ length: RUNS }, () => run(scene.room, mode, seedOf(scene.key)));
      // Same inputs, same state: the simulation is deterministic within one process.
      expect(new Set(results.map(result => result.final)).size).toBe(1);
      const best = (pick: (result: (typeof results)[number]) => number) => Math.min(...results.map(pick));
      modes[mode.id] = {
        tickMicros: Number(best(result => result.tickMicros).toFixed(2)),
        frameMicros: Number(best(result => result.frameMicros).toFixed(2)),
        // Meaningful only when no collection ran during the run (large young generation, see the config).
        heapPerTick: collect ? Math.round(Math.max(...results.map(result => result.heapPerTick))) : null,
        final: results[0]!.final,
      };
    }
    rows.push({ key: scene.key, ...stats, modes });
  }
  const label = process.env.AGI_R_BENCH_LABEL ?? 'courant';
  const total = (mode: string, field: 'tickMicros' | 'frameMicros') => Number(rows.reduce((sum, row) => sum + row.modes[mode]![field], 0).toFixed(1));
  const report = {
    label,
    node: process.version,
    ticks: TICKS,
    tickSeconds: TICK_SECONDS,
    runs: RUNS,
    note: 'Minimum de plusieurs passes ; machine de développement, non qualifiant (docs/03).',
    totals: Object.fromEntries(MODES.map(mode => [mode.id, { tickMicros: total(mode.id, 'tickMicros'), frameMicros: total(mode.id, 'frameMicros') }])),
    scenes: rows,
  };
  if (only) {
    if (process.env.AGI_R_BENCH_OUT) writeFileSync(process.env.AGI_R_BENCH_OUT, JSON.stringify(report, null, 1) + '\n');
  } else {
    mkdirSync('docs/engine/data', { recursive: true });
    writeFileSync(`docs/engine/data/sim-bench${label === 'courant' ? '' : `-${label}`}.json`, JSON.stringify(report, null, 1) + '\n');
  }
  const worst = [...rows].sort((a, b) => b.modes['conduite+lampe']!.tickMicros - a.modes['conduite+lampe']!.tickMicros).slice(0, 8);
  console.log(`\n${label} · ${rows.length} salles · totaux µs/tick :`, JSON.stringify(report.totals));
  for (const row of worst) console.log(`  ${row.key.padEnd(34)} corps ${String(row.bodies).padStart(4)}  repos ${row.modes.repos!.tickMicros}  conduite ${row.modes.conduite!.tickMicros}  +lampe ${row.modes['conduite+lampe']!.tickMicros}  +proj ${row.modes['conduite+projecteur']!.tickMicros}  image ${row.modes.conduite!.frameMicros} µs`);
}, 600_000);

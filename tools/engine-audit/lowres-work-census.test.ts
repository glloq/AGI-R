/**
 * Low-resource study, lot X-CENSUS (docs/engine/low-resource/05-backlog-experimentation.md):
 * how much work does one tick ask of the world when nothing changes, and how much of it could a
 * finer invalidation avoid?
 *
 * Diagnostic only: the methods of `World` and `SignalGraph` are wrapped by counters for the time of
 * the run, nothing in `src/` is modified and the simulated states are untouched (the fingerprints
 * of `bench:sim` remain the proof of parity for any optimisation that follows).
 *
 * Counted per tick, in every Lab scene and campaign room, at rest then driving then with the
 * photo projector on:
 *   refresh     full refreshes (`refreshFrom`: graph, optical scene, laser trace);
 *   evaluate    full evaluations of the signal graph (one or two per refresh);
 *   commit      calls of `commitOutputs`, and how many of them found nothing to change;
 *   obstruction sight segments tested, and the boxes they walked (narrow-phase tests);
 *   position    calls of `World.position` (a new array each);
 *   revision    ticks that raised `World.revision` (each one asks the view for a new image).
 *
 *   npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-work-census
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { trajectory } from '../../src/core/benchmark-scenarios';
import { campaignRooms } from '../../src/content/campaign';
import { simulateTick } from '../../src/runtime/replay';
import { SignalGraph } from '../../src/runtime/signals';
import { World } from '../../src/runtime/world';
import type { WorldAction } from '../../src/runtime/world-snapshot';
import { loadLabScenes } from '../../tests/lab-scenes';

const TICKS = 600;
const PHOTO = { type: 'photo', content: { images: [], throwRatio: 1.2, aspect: 4 / 3 } } as unknown as WorldAction;
const MODES = [
  { id: 'repos', setup: [] as WorldAction[], drive: false },
  { id: 'conduite', setup: [] as WorldAction[], drive: true },
  { id: 'conduite+projecteur', setup: [PHOTO, { type: 'projector', on: true } as WorldAction], drive: true },
] as const;

const counts = { refresh: 0, evaluate: 0, commit: 0, commitIdle: 0, obstruction: 0, boxes: 0, position: 0 };
type Counts = typeof counts;
type Patchable = Record<string, (...rest: unknown[]) => unknown>;

/** Wraps `name` on a prototype; `after` sees the instance, the arguments and the result. */
function wrap(prototype: object, name: string, before: (self: unknown, rest: unknown[]) => void) {
  const target = prototype as Patchable;
  const original = target[name]!;
  target[name] = function (this: unknown, ...rest: unknown[]) {
    before(this, rest);
    return original.apply(this, rest);
  };
  return () => { target[name] = original; };
}

function seedOf(key: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  return hash >>> 0;
}

it('recense le travail demandé au monde par tick', async () => {
  const scenes = [
    ...(await loadLabScenes()).map(scene => ({ key: scene.key, room: scene.room })),
    ...campaignRooms.map((room, index) => ({ key: `campagne-${index}-${(room as { id: string }).id}`, room })),
  ];
  const restore = [
    wrap(World.prototype, 'refreshFrom', () => { counts.refresh++; }),
    wrap(SignalGraph.prototype, 'evaluate', () => { counts.evaluate++; }),
    wrap(World.prototype, 'obstruction', (self, rest) => {
      counts.obstruction++;
      counts.boxes += (self as World).layers[(rest[4] as 'opaque' | undefined) ?? 'opaque'].length;
    }),
    wrap(World.prototype, 'position', () => { counts.position++; }),
  ];
  // `commitOutputs` returns early when no output differs: the refreshes it did not start are idle commits.
  const commit = (World.prototype as unknown as Patchable).commitOutputs!;
  (World.prototype as unknown as Patchable).commitOutputs = function (this: unknown, ...rest: unknown[]) {
    const before = counts.refresh;
    counts.commit++;
    const result = commit.apply(this, rest);
    if (counts.refresh === before) counts.commitIdle++;
    return result;
  };

  const rows = [];
  try {
    for (const scene of scenes) {
      const modes: Record<string, Record<string, number>> = {};
      for (const mode of MODES) {
        const world = new World(scene.room);
        const pilot = trajectory(seedOf(scene.key));
        // The first tick settles the room (plates, zones): counted apart from the steady state.
        simulateTick(world, { drive: [0, 0], actions: mode.setup });
        for (const key of Object.keys(counts) as (keyof Counts)[]) counts[key] = 0;
        let revisions = 0;
        for (let tick = 1; tick <= TICKS; tick++) {
          const revision = world.revision;
          simulateTick(world, { drive: mode.drive ? pilot.at(tick) : [0, 0], actions: [] });
          if (world.revision !== revision) revisions++;
        }
        const perTick = (value: number) => Number((value / TICKS).toFixed(3));
        modes[mode.id] = {
          refresh: perTick(counts.refresh), evaluate: perTick(counts.evaluate), commit: perTick(counts.commit), commitIdle: perTick(counts.commitIdle),
          obstruction: perTick(counts.obstruction), boxes: perTick(counts.boxes), position: perTick(counts.position), revision: perTick(revisions),
        };
      }
      const probe = new World(scene.room);
      rows.push({ key: scene.key, entities: probe.room.entities.length, bodies: probe.bodies.length, opaque: probe.layers.opaque.length, modes });
    }
  } finally {
    for (const undo of restore) undo();
    (World.prototype as unknown as Patchable).commitOutputs = commit;
  }

  const fields = ['refresh', 'evaluate', 'commit', 'commitIdle', 'obstruction', 'boxes', 'position', 'revision'] as const;
  const summary = Object.fromEntries(MODES.map(mode => {
    const of = (field: string) => rows.map(row => row.modes[mode.id]![field]!).sort((a, b) => a - b);
    return [mode.id, Object.fromEntries(fields.map(field => {
      const values = of(field);
      return [field, { median: values[values.length >> 1], p95: values[Math.floor(values.length * 0.95)], max: values[values.length - 1], rooms: values.filter(value => value > 0).length }];
    }))];
  }));
  const report = {
    date: new Date().toISOString(), node: process.version, ticks: TICKS, rooms: rows.length,
    note: 'Compteurs par tick (moyenne sur la passe). Diagnostic : aucune durée, aucun matériel qualifié.',
    summary, scenes: rows,
  };
  mkdirSync('docs/engine/low-resource/data', { recursive: true });
  writeFileSync('docs/engine/low-resource/data/work-census.json', JSON.stringify(report, null, 1) + '\n');
  for (const mode of MODES) {
    console.log(`\n${mode.id} — par tick, ${rows.length} salles (médiane · p95 · max · salles concernées)`);
    for (const field of fields) {
      const stat = (summary[mode.id] as Record<string, { median: number; p95: number; max: number; rooms: number }>)[field]!;
      console.log(`  ${field.padEnd(12)} ${stat.median} · ${stat.p95} · ${stat.max} · ${stat.rooms}`);
    }
  }
}, 600_000);

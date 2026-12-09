/**
 * Animation benchmark (docs/39-atelier-animation.md § Performances): cost of the animation engine
 * for 0, 10, 50, 100, 250 and 500 animated values, family by family (ANIM-06), without WebGL nor
 * DOM. Two costs are read apart, as the engine keeps them apart:
 *
 *   - the simulation: one fixed tick of the world (30 per second) — functional animations only;
 *   - the picture: one update of the visual bindings (Three.js objects, materials, lights) per
 *     drawn image (20 per second) — what the view does before it draws.
 *
 *   npm run bench:anim                    → docs/engine/data/animation-bench.json
 *   AGI_R_BENCH_LABEL=avant npm run bench:anim
 *
 * Node on the development machine: the figures compare families, counts and revisions on one
 * machine. They qualify no hardware (docs/03) and include no GPU time.
 */
import * as T from 'three';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Session } from 'node:inspector';
import { expect, it } from 'vitest';
import { TICK_SECONDS } from '../../src/core/clock';
import { animatedEntities } from '../../src/content/animation/validate';
import { animationStressRoom, stressCapacity, stressKinds, stressLevels, type StressKind } from '../../tests/fixtures/scenes/animation-stress';
import { AnimationBinder, type AnimatedItem } from '../../src/rendering/animation/binder';
import { RoomLights } from '../../src/rendering/room-lights';
import { World } from '../../src/runtime/world';

const TICKS = 1800;
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
/** Prints, for this « kind/level », the functions that allocate (AGI_R_BENCH_ALLOC=mixed/500). */
const ALLOC_TOP = process.env.AGI_R_BENCH_ALLOC;

interface HeapNode { callFrame: { functionName: string; url: string; lineNumber: number }; selfSize: number; children: HeapNode[] }

/**
 * Bytes allocated while `work` runs, read with V8's sampling heap profiler: objects already
 * collected are counted too, so a collection in the middle does not hide them (a heap size read
 * before and after would). A statistical estimate (one sample per kilobyte on average).
 */
function allocated(work: () => void): { bytes: number; top: [string, number][] } {
  const session = new Session();
  session.connect();
  let head: HeapNode | undefined;
  session.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  work();
  session.post('HeapProfiler.stopSampling', (_error, result) => { head = (result as unknown as { profile: { head: HeapNode } }).profile.head; });
  session.disconnect();
  const self = new Map<string, number>();
  let bytes = 0;
  const walk = (node: HeapNode) => {
    bytes += node.selfSize;
    if (node.selfSize) {
      const key = `${node.callFrame.functionName || '(anonyme)'} ${node.callFrame.url.split('/').slice(-2).join('/')}:${node.callFrame.lineNumber + 1}`;
      self.set(key, (self.get(key) ?? 0) + node.selfSize);
    }
    node.children.forEach(walk);
  };
  if (head) walk(head);
  return { bytes, top: [...self].sort((a, b) => b[1] - a[1]).slice(0, 14) };
}

/** The objects the view would give the binder: one mesh and its own textured material per animated entity. */
function stage(world: World) {
  const scene = new T.Scene();
  const texture = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const animated = animatedEntities(world.room);
  const items: AnimatedItem[] = world.room.entities.filter(entity => animated.has(entity.id)).map(entity => {
    const object = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ color: entity.color, map: texture }));
    object.position.set(...entity.position);
    scene.add(object);
    return { entity, object };
  });
  const lights = new RoomLights(scene, world);
  lights.setBudget('normal', false);
  const binder = new AnimationBinder(lights);
  binder.bind(world.animation, items);
  return binder;
}

const percentile = (sorted: readonly number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!;

function run(kind: StressKind, level: number) {
  const room = animationStressRoom({ kind, autoplay: level });
  // What a level pays once, when it opens: clips compiled with the world, visuals bound.
  let at = performance.now();
  const world = new World(room);
  const openMs = performance.now() - at;
  at = performance.now();
  const binder = stage(world);
  const bindMs = performance.now() - at;
  // Warm-up: first writes clone materials and let the JIT settle.
  for (let tick = 0; tick < 90; tick++) {
    world.step(0, 0, TICK_SECONDS);
    if (tick % 3 !== 2) binder.update(world.seconds);
  }
  const frames: number[] = [];
  let simulation = 0;
  let written = 0;
  for (let tick = 0; tick < TICKS; tick++) {
    at = performance.now();
    world.step(0, 0, TICK_SECONDS);
    simulation += performance.now() - at;
    // 20 pictures for 30 ticks.
    if (tick % 3 !== 2) {
      at = performance.now();
      binder.update(world.seconds);
      frames.push(performance.now() - at);
      written += binder.written;
    }
  }
  // Allocations apart, without the stopwatch: 600 ticks, 400 pictures.
  const pictures = 400;
  const heap = allocated(() => {
    for (let tick = 0; tick < pictures * 3 / 2; tick++) {
      world.step(0, 0, TICK_SECONDS);
      if (tick % 3 !== 2) binder.update(world.seconds);
    }
  });
  if (ALLOC_TOP === `${kind}/${level}`) process.stderr.write(`${kind}/${level}\n${heap.top.map(([where, bytes]) => `${String(Math.round(bytes / pictures)).padStart(9)} octets/image  ${where}`).join('\n')}\n`);
  frames.sort((a, b) => a - b);
  const clips = world.animation?.describe() ?? [];
  return {
    tickMicros: simulation / TICKS * 1000,
    frameMicros: frames.reduce((sum, value) => sum + value, 0) / frames.length * 1000,
    frameP95Micros: percentile(frames, 0.95) * 1000,
    frameP99Micros: percentile(frames, 0.99) * 1000,
    frameMaxMicros: frames[frames.length - 1]! * 1000,
    writesPerFrame: written / frames.length,
    heapPerFrame: heap.bytes / pictures,
    openMs, bindMs,
    visuals: binder.count,
    playing: clips.filter(clip => clip.status === 'playing').length,
    done: clips.filter(clip => clip.status === 'done').length,
  };
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;

it('mesure le coût des animations par famille et par nombre', () => {
  const rows = [];
  const only = process.env.AGI_R_BENCH_KINDS?.split(',');
  for (const kind of stressKinds) {
    if (only && !only.includes(kind)) continue;
    for (const level of stressLevels) {
      if (level > stressCapacity(kind) && stressLevels[stressLevels.indexOf(level) - 1]! >= stressCapacity(kind)) continue;
      const runs = Array.from({ length: RUNS }, () => run(kind, level));
      const pick = (read: (item: ReturnType<typeof run>) => number) => median(runs.map(read));
      rows.push({
        kind, asked: level, animations: Math.min(level, stressCapacity(kind)), visuals: runs[0]!.visuals, playing: runs[0]!.playing, done: runs[0]!.done,
        tickMicros: round(pick(item => item.tickMicros)), frameMicros: round(pick(item => item.frameMicros)),
        frameP95Micros: round(pick(item => item.frameP95Micros)), frameP99Micros: round(pick(item => item.frameP99Micros)), frameMaxMicros: round(Math.max(...runs.map(item => item.frameMaxMicros))),
        writesPerFrame: round(pick(item => item.writesPerFrame)), heapBytesPerFrame: Math.round(pick(item => item.heapPerFrame)),
        worldOpenMs: round(pick(item => item.openMs), 2), bindMs: round(pick(item => item.bindMs), 2),
      });
    }
  }
  const label = process.env.AGI_R_BENCH_LABEL ?? 'courant';
  const report = {
    label, node: process.version, ticks: TICKS, runs: RUNS,
    note: 'Node, machine de développement, sans WebGL : coûts CPU du moteur d’animation seuls. Médiane des passes ; ne qualifie aucun matériel.',
    rows,
  };
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync(`docs/engine/data/animation-bench${label === 'courant' ? '' : `-${label}`}.json`, JSON.stringify(report, null, 1) + '\n');
  console.table(rows.map(row => ({ famille: row.kind, animations: row.animations, 'tick µs': row.tickMicros, 'image µs': row.frameMicros, 'p95 µs': row.frameP95Micros, 'p99 µs': row.frameP99Micros, 'écritures/image': row.writesPerFrame, 'octets/image': row.heapBytesPerFrame })));
  // Guard rails, far above what is measured: a decorative loop must never reach the simulation.
  for (const row of rows) {
    if (row.kind !== 'functional' && row.kind !== 'light' && row.kind !== 'finished') expect(row.tickMicros, `${row.kind}/${row.asked}`).toBeLessThan(rows.find(item => item.kind === row.kind && item.asked === 0)!.tickMicros + 150);
  }
  const finished = rows.filter(row => row.kind === 'finished' && row.asked > 0);
  for (const row of finished) expect(row.writesPerFrame, `finished/${row.asked}`).toBe(0);
  // What the picture and the tick allocated before the hot paths were cleaned (docs/39 § 12): 362 kB
  // per picture for 500 mixed values, 1.9 ms per tick for 125 solids. Half of that is a regression.
  for (const row of rows) {
    if (row.kind !== 'functional') expect(row.heapBytesPerFrame, `${row.kind}/${row.asked}`).toBeLessThan(180_000);
    else expect(row.tickMicros, `functional/${row.asked}`).toBeLessThan(900);
  }
}, 600_000);

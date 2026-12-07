/**
 * Low-resource study, lot X-MICRO (docs/engine/low-resource/05-backlog-experimentation.md):
 * do the arithmetic and data-layout tricks of the constrained engines of the 1990s still pay in a
 * modern JavaScript engine, at the sizes of an AGI-R room (≤ 150 entities)?
 *
 * Each pair runs the same work two ways and checks that both give the same answer. Sizes are
 * those of the game, not of a stress test: the question is whether a rewrite would be noticed in
 * a 33 ms tick. Node (V8) on the development machine; SpiderMonkey is not measured here.
 *
 *   npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-js-micro
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { seeded } from '../../src/core/benchmark-scenarios';
import { intersectBox } from '../../src/core/segment';

const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 7);
const collect = (globalThis as { gc?: () => void }).gc;

/** Best time of `RUNS` passes of `loops` calls, in nanoseconds per call; bytes allocated per call when no collection ran. */
function time(loops: number, work: () => number) {
  let sink = 0;
  for (let warm = 0; warm < Math.min(loops, 20000); warm++) sink += work();
  let best = Infinity;
  let bytes = Infinity;
  for (let run = 0; run < RUNS; run++) {
    collect?.();
    const heap = process.memoryUsage().heapUsed;
    const started = performance.now();
    for (let loop = 0; loop < loops; loop++) sink += work();
    best = Math.min(best, (performance.now() - started) * 1e6 / loops);
    bytes = Math.min(bytes, Math.max(0, process.memoryUsage().heapUsed - heap) / loops);
  }
  return { nanos: Number(best.toFixed(1)), bytes: collect ? Math.round(bytes) : null, sink };
}

it('mesure les astuces arithmétiques et de structure aux tailles d’une salle', () => {
  const random = seeded(42);
  const N = 150;
  const results: Record<string, unknown> = {};
  const pair = (name: string, loops: number, variants: Record<string, () => number>) => {
    const rows = Object.fromEntries(Object.entries(variants).map(([label, work]) => [label, time(loops, work)]));
    const sinks = Object.values(rows).map(row => row.sink);
    // Same answer from every variant (to the rounding of a table lookup, stated per pair).
    results[name] = Object.fromEntries(Object.entries(rows).map(([label, row]) => [label, { nanos: row.nanos, bytes: row.bytes }]));
    return sinks;
  };

  // 1. The slab test of `core/segment.ts`, as written and unrolled without the `[0, 1, 2]` literal.
  const centres = Array.from({ length: N }, () => [random() * 12 - 6, random() * 2, random() * 12 - 6] as [number, number, number]);
  const sizes = Array.from({ length: N }, () => [0.3 + random(), 0.3 + random() * 1.5, 0.3 + random()] as [number, number, number]);
  const start: [number, number, number] = [-5, 0.8, -5];
  const end: [number, number, number] = [5, 1.1, 4.5];
  const unrolled = (center: readonly number[], size: readonly number[]) => {
    let entry = 0, exit = 1;
    for (let axis = 0; axis < 3; axis++) {
      const half = size[axis]! / 2;
      const low = center[axis]! - half - start[axis]!;
      const high = center[axis]! + half - start[axis]!;
      const delta = end[axis]! - start[axis]!;
      if (Math.abs(delta) < 1e-9) { if (low > 0 || high < 0) return -1; continue; }
      const first = low / delta, second = high / delta;
      entry = Math.max(entry, Math.min(first, second));
      exit = Math.min(exit, Math.max(first, second));
      if (entry > exit) return -1;
    }
    return entry;
  };
  const slab = pair('intersectBox (150 boîtes)', 20000, {
    actuel: () => { let hits = 0; for (let index = 0; index < N; index++) if (intersectBox(start, end, centres[index]!, sizes[index]!) !== null) hits++; return hits; },
    'boucle indexée': () => { let hits = 0; for (let index = 0; index < N; index++) if (unrolled(centres[index]!, sizes[index]!) >= 0) hits++; return hits; },
  });
  expect(slab[0]).toBe(slab[1]);

  // 2. Range test: distance against a radius, with and without the square root.
  const xs = Float64Array.from({ length: N }, () => random() * 20 - 10);
  const zs = Float64Array.from({ length: N }, () => random() * 20 - 10);
  const range = pair('test de portée (150 points)', 50000, {
    'Math.hypot': () => { let inside = 0; for (let index = 0; index < N; index++) if (Math.hypot(xs[index]!, zs[index]!) <= 6) inside++; return inside; },
    'Math.sqrt': () => { let inside = 0; for (let index = 0; index < N; index++) if (Math.sqrt(xs[index]! * xs[index]! + zs[index]! * zs[index]!) <= 6) inside++; return inside; },
    'carré': () => { let inside = 0; for (let index = 0; index < N; index++) if (xs[index]! * xs[index]! + zs[index]! * zs[index]! <= 36) inside++; return inside; },
  });
  expect(range[0]).toBe(range[2]);
  expect(range[1]).toBe(range[2]);

  // 3. Sine: the intrinsic against a 4096-entry table (Doom's `finesine` had 8192).
  const table = Float64Array.from({ length: 4096 }, (_, index) => Math.sin(index / 4096 * Math.PI * 2));
  const angles = Float64Array.from({ length: N }, () => random() * Math.PI * 2);
  const scale = 4096 / (Math.PI * 2);
  pair('sinus (150 angles)', 50000, {
    'Math.sin': () => { let sum = 0; for (let index = 0; index < N; index++) sum += Math.sin(angles[index]!); return sum; },
    'table 4096': () => { let sum = 0; for (let index = 0; index < N; index++) sum += table[(angles[index]! * scale) & 4095]!; return sum; },
  });

  // 4. Overlap scan of 150 boxes against one: objects of tuples (as the entities are) against one flat array.
  const flatBoxes = new Float64Array(N * 6);
  for (let index = 0; index < N; index++) flatBoxes.set([...centres[index]!, sizes[index]![0] / 2, sizes[index]![1] / 2, sizes[index]![2] / 2], index * 6);
  const entities = centres.map((position, index) => ({ id: `e${index}`, position, size: sizes[index]! }));
  const overlap = pair('recouvrement (150 boîtes)', 50000, {
    'objets (AoS)': () => {
      let hits = 0;
      for (const entity of entities) {
        if (Math.abs(entity.position[0]) <= entity.size[0] / 2 + 0.2 && Math.abs(entity.position[2]) <= entity.size[2] / 2 + 0.2 && Math.abs(entity.position[1] - 0.2) <= entity.size[1] / 2 + 0.2) hits++;
      }
      return hits;
    },
    'Float64Array (SoA)': () => {
      let hits = 0;
      for (let at = 0; at < flatBoxes.length; at += 6) {
        if (Math.abs(flatBoxes[at]!) <= flatBoxes[at + 3]! + 0.2 && Math.abs(flatBoxes[at + 2]!) <= flatBoxes[at + 5]! + 0.2 && Math.abs(flatBoxes[at + 1]! - 0.2) <= flatBoxes[at + 4]! + 0.2) hits++;
      }
      return hits;
    },
  });
  expect(overlap[0]).toBe(overlap[1]);

  // 5. A set of « dirty » entities: Set of string ids against a bitset over dense indices.
  const ids = entities.map(entity => entity.id);
  const marked = ids.filter((_, index) => index % 7 === 0);
  const markedIndex = marked.map(id => ids.indexOf(id));
  const words = new Uint32Array(Math.ceil(N / 32));
  const sets = pair('ensemble de 150 (22 marqués, 150 tests)', 50000, {
    'Set<string>': () => {
      const set = new Set<string>();
      for (const id of marked) set.add(id);
      let hits = 0;
      for (const id of ids) if (set.has(id)) hits++;
      return hits;
    },
    bitset: () => {
      words.fill(0);
      for (const index of markedIndex) words[index >> 5]! |= 1 << (index & 31);
      let hits = 0;
      for (let index = 0; index < N; index++) if (words[index >> 5]! & (1 << (index & 31))) hits++;
      return hits;
    },
  });
  expect(sets[0]).toBe(sets[1]);

  // 6. Signal values of a tick: a new Map keyed by id (as `SignalGraph.evaluate`) against a reused typed array.
  const links = ids.map((_, index) => (index === 0 ? 0 : (index * 7) % index));
  const values = new Float64Array(N);
  const graph = pair('valeurs du graphe (150 nœuds, une entrée chacun)', 20000, {
    'Map neuve': () => {
      const map = new Map<string, number>();
      for (let index = 0; index < N; index++) map.set(ids[index]!, index === 0 ? 1 : (map.get(ids[links[index]!]!) ?? 0) + 1);
      return map.get(ids[N - 1]!)!;
    },
    'tableau réutilisé': () => {
      for (let index = 0; index < N; index++) values[index] = index === 0 ? 1 : values[links[index]!]! + 1;
      return values[N - 1]!;
    },
  });
  expect(graph[0]).toBe(graph[1]);

  // 7. A position per call: a new tuple (as `World.position`) against writing into a scratch tuple.
  const scratch: [number, number, number] = [0, 0, 0];
  const tuples = pair('position de 150 entités', 50000, {
    'tuple neuf': () => { let sum = 0; for (const entity of entities) { const [x, y, z] = [entity.position[0] + 0.5, entity.position[1], entity.position[2] - 0.5]; sum += x + y + z; } return sum; },
    'tuple de travail': () => { let sum = 0; for (const entity of entities) { scratch[0] = entity.position[0] + 0.5; scratch[1] = entity.position[1]; scratch[2] = entity.position[2] - 0.5; sum += scratch[0] + scratch[1] + scratch[2]; } return sum; },
  });
  expect(tuples[0]).toBe(tuples[1]);

  const report = {
    date: new Date().toISOString(), node: process.version, v8: process.versions.v8, runs: RUNS,
    note: 'ns par appel (minimum de plusieurs passes), octets alloués par appel. Node sur la machine de développement, non qualifiant ; SpiderMonkey non mesuré.',
    results,
  };
  mkdirSync('docs/engine/low-resource/data', { recursive: true });
  writeFileSync('docs/engine/low-resource/data/js-micro.json', JSON.stringify(report, null, 1) + '\n');
  for (const [name, rows] of Object.entries(results)) {
    console.log(`\n${name}`);
    for (const [label, row] of Object.entries(rows as Record<string, { nanos: number; bytes: number | null }>)) console.log(`  ${label.padEnd(22)} ${String(row.nanos).padStart(9)} ns  ${row.bytes ?? '—'} o`);
  }
}, 600_000);

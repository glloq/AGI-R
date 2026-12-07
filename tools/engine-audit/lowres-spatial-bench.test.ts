/**
 * Low-resource study, lot X-SPATIAL (docs/engine/low-resource/05-backlog-experimentation.md):
 * at which room size does a spatial index beat the direct scan of `World.obstruction`?
 *
 * Prototype only: nothing here is imported by the engine. Four strategies answer the same
 * segment queries (first contact as a fraction of the segment, the contract of
 * `core/segment.ts`):
 *
 *   reference : `intersectBox` over every box, as `World.obstruction` does today;
 *   flat      : the same slab test unrolled over one Float64Array (no array per call);
 *   grid      : uniform XZ grid, cells walked in order (Amanatides & Woo 1987), boxes tested once;
 *   bvh       : static AABB tree (median split), nearest contact prunes the walk.
 *
 * Every strategy must return the very same number as the reference (exact equality, the
 * narrow phase is the same arithmetic): the run fails otherwise. Costs counted: build, bytes of
 * the index, narrow-phase tests per query, nanoseconds per query.
 *
 *   npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-spatial
 *
 * Node on the development machine: ratios between strategies, no hardware is qualified (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { seeded } from '../../src/core/benchmark-scenarios';
import { intersectBox } from '../../src/core/segment';
import { campaignRooms } from '../../src/content/campaign';
import { World } from '../../src/runtime/world';
import { loadLabScenes } from '../../tests/lab-scenes';

type Vector = [number, number, number];
/** Six numbers per box: centre x, y, z then half sizes x, y, z. */
type Boxes = Float64Array;
interface Query { readonly start: Vector; readonly end: Vector }
interface Strategy {
  readonly name: string;
  readonly bytes: number;
  /** Clear share of the segment (1 = nothing met); `tests` counts the narrow-phase tests. */
  query(start: Vector, end: Vector): number;
  tests: number;
}

const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
const QUERIES = 2000;

/** The slab test of `core/segment.ts`, unrolled: same operations in the same order, no array. */
function slab(boxes: Boxes, at: number, sx: number, sy: number, sz: number, dx: number, dy: number, dz: number) {
  let entry = 0;
  let exit = 1;
  let low = boxes[at]! - boxes[at + 3]! - sx;
  let high = boxes[at]! + boxes[at + 3]! - sx;
  if (Math.abs(dx) < 1e-9) {
    if (low > 0 || high < 0) return -1;
  } else {
    const first = low / dx, second = high / dx;
    entry = Math.max(entry, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (entry > exit) return -1;
  }
  low = boxes[at + 1]! - boxes[at + 4]! - sy;
  high = boxes[at + 1]! + boxes[at + 4]! - sy;
  if (Math.abs(dy) < 1e-9) {
    if (low > 0 || high < 0) return -1;
  } else {
    const first = low / dy, second = high / dy;
    entry = Math.max(entry, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (entry > exit) return -1;
  }
  low = boxes[at + 2]! - boxes[at + 5]! - sz;
  high = boxes[at + 2]! + boxes[at + 5]! - sz;
  if (Math.abs(dz) < 1e-9) {
    if (low > 0 || high < 0) return -1;
  } else {
    const first = low / dz, second = high / dz;
    entry = Math.max(entry, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (entry > exit) return -1;
  }
  return entry;
}

function reference(boxes: Boxes): Strategy {
  const count = boxes.length / 6;
  const centres: Vector[] = [];
  const sizes: Vector[] = [];
  for (let index = 0; index < count; index++) {
    centres.push([boxes[index * 6]!, boxes[index * 6 + 1]!, boxes[index * 6 + 2]!]);
    sizes.push([boxes[index * 6 + 3]! * 2, boxes[index * 6 + 4]! * 2, boxes[index * 6 + 5]! * 2]);
  }
  const strategy: Strategy = {
    name: 'reference', bytes: 0, tests: 0,
    query(start, end) {
      let fraction = 1;
      for (let index = 0; index < count; index++) {
        const contact = intersectBox(start, end, centres[index]!, sizes[index]!, 0);
        if (contact !== null) fraction = Math.min(fraction, contact);
      }
      strategy.tests += count;
      return fraction;
    },
  };
  return strategy;
}

function flat(boxes: Boxes): Strategy {
  const strategy: Strategy = {
    name: 'flat', bytes: boxes.byteLength, tests: 0,
    query(start, end) {
      const dx = end[0] - start[0], dy = end[1] - start[1], dz = end[2] - start[2];
      let fraction = 1;
      for (let at = 0; at < boxes.length; at += 6) {
        const contact = slab(boxes, at, start[0], start[1], start[2], dx, dy, dz);
        if (contact >= 0 && contact < fraction) fraction = contact;
      }
      strategy.tests += boxes.length / 6;
      return fraction;
    },
  };
  return strategy;
}

/**
 * Uniform grid over XZ (the plan of a room), compressed rows: `starts[cell]..starts[cell + 1]`
 * index `items`. A box lies in every cell its footprint touches, widened by `EDGE` so that a
 * segment running exactly along a cell border still meets the boxes of both sides.
 */
function grid(boxes: Boxes, cell: number): Strategy {
  const EDGE = 1e-6;
  const count = boxes.length / 6;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let at = 0; at < boxes.length; at += 6) {
    minX = Math.min(minX, boxes[at]! - boxes[at + 3]!); maxX = Math.max(maxX, boxes[at]! + boxes[at + 3]!);
    minZ = Math.min(minZ, boxes[at + 2]! - boxes[at + 5]!); maxZ = Math.max(maxZ, boxes[at + 2]! + boxes[at + 5]!);
  }
  minX -= 2 * EDGE; minZ -= 2 * EDGE; maxX += 2 * EDGE; maxZ += 2 * EDGE;
  const columns = Math.max(1, Math.ceil((maxX - minX) / cell));
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / cell));
  const column = (x: number) => Math.min(columns - 1, Math.max(0, Math.floor((x - minX) / cell)));
  const row = (z: number) => Math.min(rows - 1, Math.max(0, Math.floor((z - minZ) / cell)));
  const starts = new Int32Array(columns * rows + 1);
  const span = (at: number) => [column(boxes[at]! - boxes[at + 3]! - EDGE), column(boxes[at]! + boxes[at + 3]! + EDGE), row(boxes[at + 2]! - boxes[at + 5]! - EDGE), row(boxes[at + 2]! + boxes[at + 5]! + EDGE)] as const;
  for (let index = 0; index < count; index++) {
    const [c0, c1, r0, r1] = span(index * 6);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) starts[r * columns + c + 1]!++;
  }
  for (let index = 0; index < columns * rows; index++) starts[index + 1]! += starts[index]!;
  const items = new Int32Array(starts[columns * rows]!);
  const cursor = starts.slice(0, columns * rows);
  for (let index = 0; index < count; index++) {
    const [c0, c1, r0, r1] = span(index * 6);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) items[cursor[r * columns + c]!++] = index;
  }
  // One stamp per box: a box spanning several cells is tested once per query.
  const stamps = new Uint32Array(count);
  let stamp = 0;
  const strategy: Strategy = {
    name: `grid-${cell}`, bytes: starts.byteLength + items.byteLength + stamps.byteLength, tests: 0,
    query(start, end) {
      const sx = start[0], sy = start[1], sz = start[2];
      const dx = end[0] - sx, dy = end[1] - sy, dz = end[2] - sz;
      // Clip the segment to the grid in XZ: boxes exist only inside it.
      let t0 = 0, t1 = 1;
      if (Math.abs(dx) < 1e-12) { if (sx < minX || sx > maxX) return 1; }
      else {
        const a = (minX - sx) / dx, b = (maxX - sx) / dx;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (Math.abs(dz) < 1e-12) { if (sz < minZ || sz > maxZ) return 1; }
      else {
        const a = (minZ - sz) / dz, b = (maxZ - sz) / dz;
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 > t1) return 1;
      if (++stamp === 0xffffffff) { stamps.fill(0); stamp = 1; }
      let c = column(sx + dx * t0), r = row(sz + dz * t0);
      const stepC = dx > 0 ? 1 : -1, stepR = dz > 0 ? 1 : -1;
      // Parameter of the segment at the next vertical and horizontal cell border.
      const deltaC = Math.abs(dx) < 1e-12 ? Infinity : cell / Math.abs(dx);
      const deltaR = Math.abs(dz) < 1e-12 ? Infinity : cell / Math.abs(dz);
      let nextC = deltaC === Infinity ? Infinity : (minX + (c + (dx > 0 ? 1 : 0)) * cell - sx) / dx;
      let nextR = deltaR === Infinity ? Infinity : (minZ + (r + (dz > 0 ? 1 : 0)) * cell - sz) / dz;
      let fraction = 1;
      let entered = t0;
      for (;;) {
        const at = r * columns + c;
        for (let slot = starts[at]!; slot < starts[at + 1]!; slot++) {
          const index = items[slot]!;
          if (stamps[index] === stamp) continue;
          stamps[index] = stamp;
          strategy.tests++;
          const contact = slab(boxes, index * 6, sx, sy, sz, dx, dy, dz);
          if (contact >= 0 && contact < fraction) fraction = contact;
        }
        // Leave once the next cell starts beyond the best contact or beyond the segment.
        entered = Math.min(nextC, nextR);
        if (entered > t1 || entered > fraction) break;
        if (nextC <= nextR) { c += stepC; nextC += deltaC; if (c < 0 || c >= columns) break; }
        else { r += stepR; nextR += deltaR; if (r < 0 || r >= rows) break; }
      }
      return fraction;
    },
  };
  return strategy;
}

/** Static tree of boxes: median split on the widest axis of the centres, leaves of 4 boxes at most. */
function bvh(boxes: Boxes): Strategy {
  const count = boxes.length / 6;
  const order = Int32Array.from({ length: count }, (_, index) => index);
  // Per node: 6 bounds, then (left, right) or (-1 - first, size) for a leaf.
  const bounds: number[] = [];
  const links: number[] = [];
  const build = (from: number, to: number): number => {
    const node = links.length / 2;
    let lx = Infinity, ly = Infinity, lz = Infinity, hx = -Infinity, hy = -Infinity, hz = -Infinity;
    let clx = Infinity, cly = Infinity, clz = Infinity, chx = -Infinity, chy = -Infinity, chz = -Infinity;
    for (let slot = from; slot < to; slot++) {
      const at = order[slot]! * 6;
      lx = Math.min(lx, boxes[at]! - boxes[at + 3]!); hx = Math.max(hx, boxes[at]! + boxes[at + 3]!);
      ly = Math.min(ly, boxes[at + 1]! - boxes[at + 4]!); hy = Math.max(hy, boxes[at + 1]! + boxes[at + 4]!);
      lz = Math.min(lz, boxes[at + 2]! - boxes[at + 5]!); hz = Math.max(hz, boxes[at + 2]! + boxes[at + 5]!);
      clx = Math.min(clx, boxes[at]!); chx = Math.max(chx, boxes[at]!);
      cly = Math.min(cly, boxes[at + 1]!); chy = Math.max(chy, boxes[at + 1]!);
      clz = Math.min(clz, boxes[at + 2]!); chz = Math.max(chz, boxes[at + 2]!);
    }
    bounds.push(lx, ly, lz, hx, hy, hz);
    links.push(0, 0);
    if (to - from <= 4) {
      links[node * 2] = -1 - from;
      links[node * 2 + 1] = to - from;
      return node;
    }
    const axis = chx - clx >= chy - cly && chx - clx >= chz - clz ? 0 : chy - cly >= chz - clz ? 1 : 2;
    const part = order.subarray(from, to);
    part.sort((a, b) => boxes[a * 6 + axis]! - boxes[b * 6 + axis]!);
    const middle = from + ((to - from) >> 1);
    links[node * 2] = build(from, middle);
    links[node * 2 + 1] = build(middle, to);
    return node;
  };
  if (count) build(0, count);
  const nodeBounds = Float64Array.from(bounds);
  const nodeLinks = Int32Array.from(links);
  const stack = new Int32Array(64);
  const strategy: Strategy = {
    name: 'bvh', bytes: nodeBounds.byteLength + nodeLinks.byteLength + order.byteLength, tests: 0,
    query(start, end) {
      if (!count) return 1;
      const sx = start[0], sy = start[1], sz = start[2];
      const dx = end[0] - sx, dy = end[1] - sy, dz = end[2] - sz;
      let fraction = 1;
      let top = 0;
      stack[top++] = 0;
      while (top) {
        const node = stack[--top]!;
        // Does the segment, cut at the best contact, cross the node's bounds?
        const at = node * 6;
        let entry = 0, exit = fraction, miss = false;
        for (let axis = 0; axis < 3 && !miss; axis++) {
          const s = axis === 0 ? sx : axis === 1 ? sy : sz;
          const d = axis === 0 ? dx : axis === 1 ? dy : dz;
          const low = nodeBounds[at + axis]! - s, high = nodeBounds[at + 3 + axis]! - s;
          if (Math.abs(d) < 1e-9) miss = low > 0 || high < 0;
          else {
            const first = low / d, second = high / d;
            entry = Math.max(entry, Math.min(first, second));
            exit = Math.min(exit, Math.max(first, second));
            miss = entry > exit;
          }
        }
        if (miss) continue;
        const left = nodeLinks[node * 2]!;
        if (left < 0) {
          const from = -1 - left;
          for (let slot = from; slot < from + nodeLinks[node * 2 + 1]!; slot++) {
            strategy.tests++;
            const contact = slab(boxes, order[slot]! * 6, sx, sy, sz, dx, dy, dz);
            if (contact >= 0 && contact < fraction) fraction = contact;
          }
        } else {
          stack[top++] = left;
          stack[top++] = nodeLinks[node * 2 + 1]!;
        }
      }
      return fraction;
    },
  };
  return strategy;
}

/** A closed room of `count` boxes: four walls, then furniture spread over the floor or gathered in a fifth of it. */
function syntheticRoom(count: number, gathered: boolean, seed: number): Boxes {
  const random = seeded(seed);
  // Constant density: about one box for 1.5 m² of floor, as in the busiest shipped rooms.
  const side = Math.max(4, Math.sqrt(count * 1.5));
  const boxes = new Float64Array(count * 6);
  const put = (index: number, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number) => boxes.set([cx, cy, cz, hx, hy, hz], index * 6);
  put(0, 0, 1.5, -side / 2, side / 2, 1.5, 0.1);
  put(1, 0, 1.5, side / 2, side / 2, 1.5, 0.1);
  put(2, -side / 2, 1.5, 0, 0.1, 1.5, side / 2);
  put(3, side / 2, 1.5, 0, 0.1, 1.5, side / 2);
  const reach = gathered ? side * 0.22 : side * 0.45;
  for (let index = 4; index < count; index++) {
    const hx = 0.15 + random() * 0.6, hy = 0.15 + random() * 0.85, hz = 0.15 + random() * 0.6;
    put(index, (random() * 2 - 1) * reach, hy, (random() * 2 - 1) * reach, hx, hy, hz);
  }
  return boxes;
}

/** Sight lines of the game: short ones (a sensor, a reach, ≤ 2.5 m) and long ones (a beam across the room). */
function queriesFor(boxes: Boxes, seed: number, long: boolean): Query[] {
  const random = seeded(seed);
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity, maxY = 0;
  for (let at = 0; at < boxes.length; at += 6) {
    minX = Math.min(minX, boxes[at]! - boxes[at + 3]!); maxX = Math.max(maxX, boxes[at]! + boxes[at + 3]!);
    minZ = Math.min(minZ, boxes[at + 2]! - boxes[at + 5]!); maxZ = Math.max(maxZ, boxes[at + 2]! + boxes[at + 5]!);
    maxY = Math.max(maxY, boxes[at + 1]! + boxes[at + 4]!);
  }
  const point = (): Vector => [minX + random() * (maxX - minX), 0.1 + random() * Math.max(0.5, Math.min(maxY, 2.4)), minZ + random() * (maxZ - minZ)];
  return Array.from({ length: QUERIES }, () => {
    const start = point();
    if (long) return { start, end: point() };
    const angle = random() * Math.PI * 2, length = 0.5 + random() * 2;
    return { start, end: [start[0] + Math.cos(angle) * length, Math.max(0.05, start[1] + (random() - 0.5) * 0.8), start[2] + Math.sin(angle) * length] as Vector };
  });
}

function timed<T>(build: () => T) {
  let best = Infinity;
  let value!: T;
  for (let run = 0; run < RUNS; run++) {
    const started = performance.now();
    value = build();
    best = Math.min(best, performance.now() - started);
  }
  return { value, micros: best * 1000 };
}

function measure(strategy: Strategy, queries: readonly Query[], expected?: Float64Array) {
  const answers = new Float64Array(queries.length);
  // Warm-up, and the answers compared with the reference.
  for (let pass = 0; pass < 3; pass++) for (let index = 0; index < queries.length; index++) answers[index] = strategy.query(queries[index]!.start, queries[index]!.end);
  let different = 0;
  if (expected) for (let index = 0; index < queries.length; index++) if (answers[index] !== expected[index]) different++;
  strategy.tests = 0;
  for (let index = 0; index < queries.length; index++) strategy.query(queries[index]!.start, queries[index]!.end);
  const tests = strategy.tests / queries.length;
  let best = Infinity;
  for (let run = 0; run < RUNS; run++) {
    const started = performance.now();
    let sink = 0;
    for (let pass = 0; pass < 5; pass++) for (let index = 0; index < queries.length; index++) sink += strategy.query(queries[index]!.start, queries[index]!.end);
    best = Math.min(best, (performance.now() - started) / (5 * queries.length));
    if (Number.isNaN(sink)) throw new Error('requête invalide');
  }
  return { answers, nanos: Number((best * 1e6).toFixed(1)), tests: Number(tests.toFixed(1)), different };
}

function compare(boxes: Boxes, seed: number) {
  const builders: [string, () => Strategy][] = [
    ['reference', () => reference(boxes)],
    ['flat', () => flat(boxes)],
    ['grid-1', () => grid(boxes, 1)],
    ['grid-2', () => grid(boxes, 2)],
    ['bvh', () => bvh(boxes)],
  ];
  const built = builders.map(([name, build]) => ({ name, ...timed(build) }));
  const result: Record<string, unknown> = {};
  for (const [kind, long] of [['court', false], ['long', true]] as const) {
    const queries = queriesFor(boxes, seed, long);
    let expected: Float64Array | undefined;
    const rows: Record<string, { nanos: number; tests: number; buildMicros: number; bytes: number }> = {};
    for (const { name, value, micros } of built) {
      const outcome = measure(value, queries, expected);
      expected ??= outcome.answers;
      // Parity: an index that misses or invents a contact is a functional error, whatever its speed.
      expect(outcome.different, `${name} ${kind}`).toBe(0);
      rows[name] = { nanos: outcome.nanos, tests: outcome.tests, buildMicros: Number(micros.toFixed(1)), bytes: value.bytes };
    }
    result[kind] = rows;
  }
  return result;
}

it('compare le parcours direct, la grille et l’arbre sur des salles réelles et synthétiques', async () => {
  // Real rooms: the light-stopping layer of the world, where each entity stands at rest.
  const scenes = [
    ...(await loadLabScenes()).map(scene => ({ key: scene.key, room: scene.room })),
    ...campaignRooms.map((room, index) => ({ key: `campagne-${index}-${(room as { id: string }).id}`, room })),
  ];
  const real = scenes.map(scene => {
    const world = new World(scene.room);
    const opaque = world.layers.opaque;
    const boxes = new Float64Array(opaque.length * 6);
    opaque.forEach((entity, index) => {
      const [x, y, z] = world.position(entity);
      boxes.set([x, y, z, entity.size[0] / 2, entity.size[1] / 2, entity.size[2] / 2], index * 6);
    });
    return { key: scene.key, boxes, world, layers: { opaque: opaque.length, robot: world.layers.robot.length, ground: world.layers.ground.length, camera: world.layers.camera.length } };
  });
  const sizes = real.map(room => room.boxes.length / 6).sort((a, b) => a - b);
  const census = { rooms: real.length, opaqueMedian: sizes[sizes.length >> 1], opaqueP95: sizes[Math.floor(sizes.length * 0.95)], opaqueMax: sizes[sizes.length - 1] };

  // The three largest shipped rooms, with the engine's own `World.obstruction` beside the prototypes.
  const largest = [...real].sort((a, b) => b.boxes.length - a.boxes.length).slice(0, 3).map(room => {
    const row = compare(room.boxes, 7) as Record<string, Record<string, { nanos: number }>>;
    for (const [kind, long] of [['court', false], ['long', true]] as const) {
      const queries = queriesFor(room.boxes, 7, long);
      let best = Infinity;
      for (let run = 0; run < RUNS + 2; run++) {
        const started = performance.now();
        for (const query of queries) room.world.obstruction(query.start, query.end);
        if (run >= 2) best = Math.min(best, (performance.now() - started) / queries.length);
      }
      row[kind]!.world = { nanos: Number((best * 1e6).toFixed(1)) };
    }
    return { key: room.key, boxes: room.boxes.length / 6, layers: room.layers, ...row };
  });

  const synthetic = [];
  for (const count of [10, 30, 75, 150, 300, 600, 1200]) {
    for (const gathered of [false, true]) synthetic.push({ boxes: count, layout: gathered ? 'groupé' : 'dispersé', ...compare(syntheticRoom(count, gathered, count), count) });
  }

  const report = {
    date: new Date().toISOString(), node: process.version, runs: RUNS, queries: QUERIES,
    note: 'Minimum de plusieurs passes ; machine de développement, non qualifiant (docs/03). nanos = ns par requête ; tests = tests boîte par requête.',
    census, largest, synthetic,
  };
  mkdirSync('docs/engine/low-resource/data', { recursive: true });
  writeFileSync('docs/engine/low-resource/data/spatial-bench.json', JSON.stringify(report, null, 1) + '\n');

  console.log('\nCouche opaque des salles livrées :', JSON.stringify(census));
  const line = (label: string, rows: Record<string, { nanos: number; tests?: number }>) =>
    console.log(`  ${label.padEnd(30)} ${Object.entries(rows).map(([name, row]) => `${name} ${row.nanos} ns${row.tests === undefined ? '' : ` (${row.tests})`}`).join(' · ')}`);
  for (const room of largest) for (const kind of ['court', 'long'] as const) line(`${room.key} [${room.boxes}] ${kind}`, room[kind] as never);
  for (const row of synthetic) for (const kind of ['court', 'long'] as const) line(`${row.boxes} ${row.layout} ${kind}`, (row as never)[kind]);
}, 600_000);

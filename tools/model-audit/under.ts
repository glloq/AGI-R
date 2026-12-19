/**
 * Which kit objects R-01 could drive under (tables, benches, trolleys): the free space below
 * robot height in their footprint, from the production builders (tools/model-audit/under.mjs).
 */
import { kitAssetIds, kitAssetRules, kitColliders, kitColors, type KitAssetId } from '../../src/content/asset-kit';
import { kitAssets } from '../../src/content/kit-catalog';
import { buildKitAsset } from '../../src/rendering/kit/build';
import { loadAllKitAssets } from '../../src/rendering/kit/decor-lots';

/** Height R-01 needs to pass under (m), with a little margin over its 0.42 m. */
export const CLEARANCE = 0.46;
const GRID = 12;

type Box = { min: number[]; max: number[] };

function primBoxes(positions: readonly number[], prims: readonly { start: number; end: number }[]): Box[] {
  return prims.map(({ start, end }) => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = start * 9; i < end * 9; i += 3) for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a]!, positions[i + a]!);
      max[a] = Math.max(max[a]!, positions[i + a]!);
    }
    return { min, max };
  }).filter(box => Number.isFinite(box.min[0]));
}

export async function scan() {
  await loadAllKitAssets();
  const rows = [];
  for (const id of kitAssetIds as KitAssetId[]) {
    const rule = kitAssetRules[id] as { decor?: true };
    if (!rule.decor) continue;
    const size = [...kitAssets[id].size] as [number, number, number];
    const [w, h, d] = size;
    if (h < CLEARANCE + 0.08 || w < 0.4 || d < 0.35) continue;
    const { body } = buildKitAsset(id, { size, color: kitColors[id] ?? '#6c7a83' });
    const boxes = primBoxes(body.positions, body.prims);
    const low = boxes.filter(box => box.min[1]! + h / 2 < CLEARANCE);
    // Free cells of the footprint grid under the clearance height.
    let free = 0;
    let freeInner = 0;
    let inner = 0;
    for (let i = 0; i < GRID; i++) for (let k = 0; k < GRID; k++) {
      const x = -w / 2 + (i + 0.5) * w / GRID;
      const z = -d / 2 + (k + 0.5) * d / GRID;
      const hit = low.some(box => x >= box.min[0]! - 0.02 && x <= box.max[0]! + 0.02 && z >= box.min[2]! - 0.02 && z <= box.max[2]! + 0.02);
      const isInner = i > 0 && k > 0 && i < GRID - 1 && k < GRID - 1;
      if (!hit) free++;
      if (isInner) { inner++; if (!hit) freeInner++; }
    }
    // Lowest point of the parts above the clearance (the underside of the top).
    const underside = Math.min(...boxes.filter(box => box.max[1]! + h / 2 >= CLEARANCE).map(box => box.min[1]! + h / 2));
    rows.push({
      id, label: kitAssets[id].label, size, free: free / GRID / GRID, freeInner: freeInner / inner,
      underside: Math.round(underside * 1000) / 1000, low: low.map(box => ({ min: box.min.map((v, a) => Math.round((v / size[a]! + 0.5) * 1e4) / 1e4), max: box.max.map((v, a) => Math.round((v / size[a]! + 0.5) * 1e4) / 1e4) })),
      colliders: kitColliders(id, size)?.length ?? 0,
      boxes: mergedBoxes(boxes.map(box => ({ min: box.min.map((v, a) => v / size[a]! + 0.5), max: box.max.map((v, a) => v / size[a]! + 0.5) })), size),
    });
  }
  return rows;
}

const volume = (box: Box, size: readonly number[]) => [0, 1, 2].reduce((v, a) => v * (box.max[a]! - box.min[a]!) * size[a]!, 1);
const union = (a: Box, b: Box): Box => ({ min: a.min.map((v, i) => Math.min(v, b.min[i]!)), max: a.max.map((v, i) => Math.max(v, b.max[i]!)) });
const inside = (a: Box, b: Box) => a.min.every((v, i) => v >= b.min[i]! - 1e-6) && a.max.every((v, i) => v <= b.max[i]! + 1e-6);

/** At most MAX_BOXES boxes (box fractions) around the primitives: merges the pair that adds the least volume. */
export const MAX_BOXES = Number(process.env.MAX_BOXES ?? 6);
function mergedBoxes(boxes: Box[], size: readonly number[]) {
  let list = boxes.map(box => ({ min: box.min.map(v => Math.max(0, Math.min(1, v))), max: box.max.map(v => Math.max(0, Math.min(1, v))) }));
  list = list.filter((box, i) => !list.some((other, j) => j !== i && inside(box, other) && (j < i || !inside(other, box))));
  while (list.length > MAX_BOXES) {
    let best = [0, 1];
    let cost = Infinity;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const merged = union(list[i]!, list[j]!);
      const added = volume(merged, size) - volume(list[i]!, size) - volume(list[j]!, size);
      if (added < cost) { cost = added; best = [i, j]; }
    }
    const merged = union(list[best[0]!]!, list[best[1]!]!);
    list = [...list.filter((_, k) => k !== best[0] && k !== best[1]), merged];
    list = list.filter((box, i) => !list.some((other, j) => j !== i && inside(box, other) && (j < i || !inside(other, box))));
  }
  return list.map(box => ({ min: box.min.map(v => Math.round(v * 1e4) / 1e4), max: box.max.map(v => Math.round(v * 1e4) / 1e4) }));
}

/** Share of the inner footprint left free under CLEARANCE by these boxes (fractions of the box). */
export function freeUnder(boxes: Box[], size: readonly number[]) {
  const low = boxes.filter(box => box.min[1]! * size[1]! < CLEARANCE);
  let free = 0;
  let inner = 0;
  for (let i = 1; i < GRID - 1; i++) for (let k = 1; k < GRID - 1; k++) {
    const x = (i + 0.5) / GRID;
    const z = (k + 0.5) / GRID;
    inner++;
    if (!low.some(box => x >= box.min[0]! && x <= box.max[0]! && z >= box.min[2]! && z <= box.max[2]!)) free++;
  }
  return free / inner;
}

// Lot CONDUITS-20 (docs/117 § 21, greg 2026-12-29) : « avoir toujours la même hauteur sur les conduits
// peu importe leurs angles », avec un mesh propre et léger.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { DUCT, levelAlong } from '../src/content/floor-plan-ducts';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { ductShells } from '../src/rendering/room-mask';

const plan = (points: [number, number][], levels: number[], more: object = {}) => floorPlanSchema.parse({
  ...singleRoomPlan(16, 10), height: 7, ducts: [{ id: 'conduit-1', points, levels, incline: true, capped: [true, true], ...more }],
});
/** Dessous du toit (solide ou en pente) au milieu du conduit, à l'abscisse x. */
const roofAt = (entities: readonly Entity[], x: number, z = 0) => {
  const found: number[] = [];
  for (const item of entities.filter(entity => /-roof-\d+$/.test(entity.id))) for (const patch of surfacePatches(item)) {
    if (patch.face !== 'bottom') continue;
    for (let at = 0; at < patch.positions.length; at += 9) {
      const p = [0, 1, 2].map(k => [0, 1, 2].map(c => patch.positions[at + k * 3 + c]! + item.position[c]!));
      const [a, b, c] = p as [number[], number[], number[]];
      const det = (b[2]! - c[2]!) * (a[0]! - c[0]!) + (c[0]! - b[0]!) * (a[2]! - c[2]!);
      const u = ((b[2]! - c[2]!) * (x - c[0]!) + (c[0]! - b[0]!) * (z - c[2]!)) / det;
      const v = ((c[2]! - a[2]!) * (x - c[0]!) + (a[0]! - c[0]!) * (z - c[2]!)) / det;
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) found.push(u * a[1]! + v * b[1]! + (1 - u - v) * c[1]!);
    }
  }
  return found;
};

describe('même hauteur intérieure à tous les angles', () => {
  it.each([
    ['pente douce', [[-5, 0], [3, 0]], [0, 0.8]],
    ['pente la plus raide que R-01 remonte', [[-3, 0], [1, 0]], [0, 1.9]],
    ['pente à descendre', [[-3, 0], [0.2, 0]], [3, 0]],
    ['pentes qui se suivent', [[-6, 0], [-2, 0], [2, 0]], [0, 0.4, 2]],
    ['bosse', [[-6, 0], [-2, 0], [2, 0]], [0, 1.5, 0]],
    ['creux', [[-6, 0], [-2, 0], [2, 0]], [1.5, 0, 1.5]],
  ] as [string, [number, number][], number[]][])('%s', (_, points, levels) => {
    const made = plan(points, levels);
    expect(checkFloorPlan(made)).toEqual([]);
    const room = roomSchema.parse(floorPlanRoom(made, 'pente', 'Pente'));
    const duct = made.ducts[0]!;
    const [low, high] = [points[0]![0], points.at(-1)![0]];
    const floorAt = (x: number) => levelAlong(duct, points.findIndex((point, index) => index > 0 && x <= point[0]) - 1, x);
    const shells = ductShells(room.entities);
    for (let x = low + 0.1; x < high - 0.1; x += 0.083) {
      const roofs = roofAt(room.entities, x);
      expect(roofs.length, `un toit à x ${x}`).toBeGreaterThan(0);
      // Distance d'équerre du toit au point le plus proche du sol : la hauteur du conduit, partout.
      const roof = Math.min(...roofs);
      let square = Infinity;
      for (let t = Math.max(low, x - 1); t <= Math.min(high, x + 1); t += 0.004) square = Math.min(square, Math.hypot(t - x, roof - floorAt(t)));
      expect(square, `hauteur à x ${x}`).toBeGreaterThan(DUCT.height - 0.006);
      expect(square, `hauteur à x ${x}`).toBeLessThan(DUCT.height + 0.05);
      // La lumière suit la même forme.
      const inside = shells.filter(box => Math.abs(x - box.x) <= box.halfX + 0.01);
      expect(Math.max(...inside.map(box => box.top + (box.lean?.top ?? 0) * (x - box.x))), `lumière à x ${x}`).toBeCloseTo(roof, 1);
    }
  });

  it('une pente seule tient en cinq pièces, quelle que soit sa raideur', () => {
    for (const levels of [[0, 0.8], [0, 1.9], [3, 0]]) {
      const entities = floorPlanEntities(plan([[-3, 0], [1, 0]], levels));
      expect(entities.filter(item => item.shear)).toHaveLength(5);
    }
  });

  it('une paroi garde ses faces d’un seul tenant : bas et haut pliés, bouts d’aplomb', () => {
    const wall = floorPlanEntities(plan([[-3, 0], [1, 0]], [0, 1.9])).find(item => item.label.startsWith('Paroi en pente'))!;
    const patches = surfacePatches(wall);
    expect(patches).toHaveLength(6);
    const side = patches.find(patch => patch.face === 'south')!;
    // Trois tronçons, deux triangles chacun, chaque sommet sur un bord.
    expect(side.positions.length / 9).toBe(6);
    for (let i = 0; i < side.edges!.length; i += 2) expect(Math.min(side.edges![i]!, side.edges![i + 1]!)).toBeCloseTo(0, 5);
    const ys = side.positions.filter((_, index) => index % 3 === 1);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(wall.size[1], 5);
  });
});

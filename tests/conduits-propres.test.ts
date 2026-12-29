import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom } from '../src/content/floor-plan';
import { DUCT, DUCT_SLAB, levelAlong, wallHoles } from '../src/content/floor-plan-ducts';
import { plannedLights } from '../src/content/light-budget';
import { ductBend } from '../src/content/room-rects';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { contactPatches } from '../src/rendering/contact-shadows';
import { DUCT_CELL, DUCT_DARK, ductBoxes, ductLightSpills, ductShells, ductSpills, roomGrid } from '../src/rendering/room-mask';

// CONDUITS-16 (greg 2026-12-28) : « des artefacts de lumière de forme triangles et des manques au
// niveau du sol entre les pièces ». Un conduit monte du hall à la chambre, à l'étage, à travers le mur x = 10.
const look = { walls: { material: 'plaster' }, floor: { material: 'concrete' }, ceiling: { material: 'concrete' } };
const plan = (light: boolean) => floorPlanSchema.parse({
  version: 1, height: 3, doors: [], storeys: [{ label: 'Rez-de-chaussée', height: 3 }, { label: 'Étage 1', height: 3 }],
  rooms: [
    { id: 'hall', label: 'Hall', ...look, x: 0, z: 0, width: 10, depth: 6, height: 6.16 },
    { id: 'reserve', label: 'Réserve', ...look, x: 10, z: 0, width: 4, depth: 6 },
    { id: 'chambre', label: 'Chambre', ...look, storey: 1, x: 10, z: 0, width: 4, depth: 6 },
  ],
  ducts: [{ id: 'monte', points: [[1.2, 1], [9.4, 1], [12, 1]], levels: [0, 3.16, 3.16], incline: true, light, rampless: [true, true] }],
});
const built = (light = false) => {
  const made = plan(light);
  expect(checkFloorPlan(made)).toEqual([]);
  return { plan: made, duct: made.ducts[0]!, entities: floorPlanRoom(made, 'q', 'Q').entities };
};

describe('volume intérieur d’un conduit en pente (lumière)', () => {
  const { plan: made, duct, entities } = built();
  const boxes = ductShells(entities);
  const at = (x: number) => boxes.filter(box => Math.abs(x - box.x) < box.halfX + DUCT_DARK.slack && Math.abs(1 - box.z) < box.halfZ)
    .map(box => [box.bottom + (box.lean?.bottom ?? 0) * (x - box.x), box.top + (box.lean?.top ?? 0) * (x - box.x)] as const);

  it('suit le sol et le toit d’un trait : ni marche, ni trou', () => {
    const slopes = boxes.filter(box => box.lean?.bottom);
    const [start, end] = [Math.min(...slopes.map(box => box.x - box.halfX)), Math.max(...slopes.map(box => box.x + box.halfX))];
    for (let x = 1.25; x < 11.9; x += 0.13) {
      const found = at(x);
      expect(found.length, `x ${x}`).toBeGreaterThan(0);
      const side = x < 9.4 ? 0 : 1;
      const floor = levelAlong(duct, side, x);
      expect(Math.min(...found.map(([low]) => low))).toBeCloseTo(floor, 2);
      // Le toit se plie un peu avant le bas et le haut de la pente : même hauteur, mesurée d'équerre (CONDUITS-20).
      const { shift } = ductBend(0, 3.16 / (end - start), DUCT.height);
      const share = Math.min(1, Math.max(0, (x - start - shift) / (end - start)));
      expect(Math.max(...found.map(([, high]) => high))).toBeCloseTo(DUCT.height + 3.16 * share, 2);
    }
  });

  it('n’a que ses deux bouts pour bouches, pas une sur ses côtés', () => {
    expect(ductSpills(made, entities).map(item => Math.round(item.x * 10) / 10).sort((a, b) => a - b)).toEqual([1.2, 12]);
    const lit = built(true);
    expect(ductBoxes(lit.entities)).toEqual([]);
    const fold = roomGrid(lit.plan, ductShells(lit.entities)).fold;
    expect(ductLightSpills(lit.plan, lit.entities, [true, true, true], fold)).toHaveLength(2);
  });

  it('marque ses cases à chaque étage qu’il traverse', () => {
    const grid = roomGrid(made, boxes);
    const cell = (x: number, storey: number) => grid.data[Math.floor((1 + storey * grid.fold.stride - grid.z) / grid.cell) * grid.columns + Math.floor((x - grid.x) / grid.cell)]!;
    expect(cell(3, 0)).toBeGreaterThanOrEqual(DUCT_CELL);
    expect(cell(9, 1)).toBeGreaterThanOrEqual(DUCT_CELL);
    expect(cell(11, 1)).toBeGreaterThanOrEqual(DUCT_CELL);
    expect(cell(11, 0)).toBeLessThan(DUCT_CELL);
  });
});

describe('un conduit simple', () => {
  it('ses bandeaux ne sont pas des lampes du budget', () => {
    const { entities } = built(true);
    expect(entities.filter(item => item.mechanism?.type === 'light')).toHaveLength(2);
    expect(plannedLights(entities)).toEqual([]);
  });

  it('son sol passe d’un trait dans l’épaisseur du mur, percé jusque sous sa dalle', () => {
    const { plan: made, entities } = built();
    const boxes = (item: Entity) => (item.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }]).map(({ min, max }) => ({
      min: item.position.map((value, axis) => value + (min[axis]! - 0.5) * item.size[axis]!), max: item.position.map((value, axis) => value + (max[axis]! - 0.5) * item.size[axis]!),
    }));
    const over = (x: number, y: number) => entities.filter(item => item.solid).flatMap(item => boxes(item).filter(({ min, max }) =>
      min[0]! < x && max[0]! > x && min[1]! < y && max[1]! > y && min[2]! < 1 && max[2]! > 1).map(() => item.id));
    for (const x of [9.8, 9.95, 10, 10.05, 10.2]) {
      const found = over(x, 3.16 - DUCT_SLAB / 2);
      expect(found.some(id => id.startsWith('plan-duct-')), `x ${x}`).toBe(true);
      expect(found.filter(id => /^plan-(?:wall|void|well)/.test(id)), `x ${x}`).toEqual([]);
    }
    expect(wallHoles(made.ducts, 'z', 10, 0, 6, made.wall)[0]!.bottom).toBeCloseTo(3.16 - DUCT_SLAB);
  });

  it('une bouche en hauteur a son sol jusqu’au bord du mur', () => {
    const made = floorPlanSchema.parse({
      version: 1, height: 3, doors: [], rooms: [{ id: 'a', label: 'A', ...look, x: 0, z: 0, width: 8, depth: 6 }, { id: 'b', label: 'B', ...look, x: 8, z: 0, width: 5, depth: 6 }],
      ducts: [{ id: 'bouche', points: [[7.925, 1], [11, 1]], levels: [0.6, 0.6], rampless: [true, true] }],
    });
    expect(checkFloorPlan(made)).toEqual([]);
    expect(wallHoles(made.ducts, 'z', 8, 0, 6, made.wall)).toMatchObject([{ mouth: true, bottom: 0.55 }]);
    const socle = floorPlanRoom(made, 'q', 'Q').entities.find(item => item.label.startsWith('Socle'))!;
    expect(socle.position[0] - socle.size[0] / 2).toBeCloseTo(7.925);
  });

  it('ses parois n’assombrissent pas son propre sol en hauteur', () => {
    const { entities } = built();
    const shades = contactPatches(entities, item => item.id.startsWith('plan-duct-'));
    // Posé sur le sol de la chambre (3,16 m), il l'ombre autour de lui, sous sa propre plaque (3,17 m).
    expect(shades.filter(patch => patch.y > 0.1 && (patch.x < 10 || patch.y > 3.17))).toEqual([]);
  });
});

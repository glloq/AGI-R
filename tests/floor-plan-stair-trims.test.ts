// Escalier d'étage fini (greg 2026-12-11, réponses 283-286) : côtés (rien, rambarde, mur), main
// courante des escaliers humains, placard dessous à porte basse, caméra au travers au choix.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanLinks, floorPlanRoom, planWithMovedDoors, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { stairsShape, storeyElevation } from '../src/content/floor-plan-storeys';
import { collidersOf } from '../src/content/forms';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { TRIM } from '../src/content/floor-plan-stair-trims';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { World } from '../src/runtime/world';
import { OPEN_UNDERSIDE } from '../src/runtime/terrain';
import { FLIGHT_UNDERSIDE } from '../src/content/under-flight';

/** Two storeys of 10 × 5 m, stairs rising +x; `z` puts them against the north wall (0.5) or not. */
function plan(stairs: Record<string, unknown>, z = 1) {
  const ground = floorPlanSchema.parse(singleRoomPlan(10, 5));
  const room = ground.rooms[0]!;
  const made = floorPlanSchema.parse({
    ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [room, { ...room, id: 'haut', label: 'Haut', storey: 1 }],
    stairs: [{ id: 'esc', x: room.x + 1, z: room.z + z, direction: '+x', ...stairs }],
  });
  expect(checkFloorPlan(made)).toEqual([]);
  return { plan: made, room };
}
const entities = (stairs: Record<string, unknown>, z = 1) => {
  const { plan: made } = plan(stairs, z);
  const room = floorPlanRoom(made, 'esc', 'Escalier');
  expect(() => roomSchema.parse(room)).not.toThrow();
  return room.entities;
};
const ids = (list: readonly Entity[]) => list.map(item => item.id).filter(id => id.startsWith('plan-stairs-esc'));

describe('escalier d’étage fini', () => {
  it('auto : rambarde des deux côtés au milieu de la pièce ; contre un mur, rien de ce côté', () => {
    expect(ids(entities({}))).toEqual(expect.arrayContaining(['plan-stairs-esc-rambarde-gauche', 'plan-stairs-esc-rambarde-droite']));
    const against = ids(entities({}, 0.5));
    expect(against).not.toContain('plan-stairs-esc-rambarde-gauche');
    expect(against).toContain('plan-stairs-esc-rambarde-droite');
    // The railing follows the slope: a form, its collision in steps under 12 boxes.
    const rail = entities({}).find(item => item.id === 'plan-stairs-esc-rambarde-droite')!;
    expect(rail.form?.shape).toBe('stair-rail');
    expect(rail.colliders!.length).toBeLessThanOrEqual(12);
    expect(rail.colliders).toEqual(collidersOf(rail.form!).colliders);
    // Inside the flight (greg 2026-12-12): outside, its top ran into the slabs of the storey above.
    const { plan: made } = plan({});
    const shape = stairsShape(made, made.stairs[0]!);
    const [lo, hi] = shape.alongX ? [shape.rect.z, shape.rect.z + shape.rect.depth] : [shape.rect.x, shape.rect.x + shape.rect.width];
    const across = shape.alongX ? rail.position[2] : rail.position[0];
    expect(across).toBeGreaterThan(lo);
    expect(across).toBeLessThan(hi);
  });

  it('main courante le long d’un mur, escaliers humains seulement (286)', () => {
    expect(ids(entities({ steps: 'human' }, 0.5))).toContain('plan-stairs-esc-main-courante-gauche');
    expect(ids(entities({}, 0.5))).not.toContain('plan-stairs-esc-main-courante-gauche');
    // A wall chosen: walled up past the storey above, its rail there left out, a handrail on it.
    const walled = entities({ steps: 'human', sides: ['wall', 'rail'] });
    expect(ids(walled)).toEqual(expect.arrayContaining(['plan-stairs-esc-mur-gauche', 'plan-stairs-esc-main-courante-gauche', 'plan-stairs-esc-rambarde-droite']));
    const wall = walled.find(item => item.id === 'plan-stairs-esc-mur-gauche')!;
    const { plan: made } = plan({});
    expect(wall.position[1] + wall.size[1] / 2).toBeGreaterThan(storeyElevation(made, 1) + 0.8);
    expect(walled.find(item => item.id === 'plan-stairs-esc-garde-corps')?.colliders).toHaveLength(2 + 4);
    expect(ids(entities({ sides: ['none', 'none'] }))).not.toContain('plan-stairs-esc-rambarde-droite');
    // Left open on purpose: no handrail either (Complexe, at the « PC modeste » budget: each rail is a form drawn on its own).
    expect(ids(entities({ steps: 'human', sides: ['none', 'none'] })).filter(item => item.includes('main-courante'))).toEqual([]);
  });

  it('la caméra au travers (283) : l’escalier garde son volume pour la caméra sauf `camera: false`', () => {
    expect(entities({}).find(item => item.id === 'plan-stairs-esc')!.mesh).toBeUndefined();
    expect(entities({ camera: false }).find(item => item.id === 'plan-stairs-esc')!.mesh).toEqual({ camera: false });
  });

  it('placard (284) : volée ouverte, panneaux dessous, porte basse qui s’ouvre à l’approche', () => {
    const { plan: made, room } = plan({ steps: 'human', closet: true });
    const level = floorPlanRoom(made, 'esc', 'Escalier');
    const flight = level.entities.find(item => item.id === 'plan-stairs-esc')!;
    expect(flight.open).toBe(true);
    expect(ids(level.entities)).toEqual(expect.arrayContaining(['plan-stairs-esc-placard', 'plan-stairs-esc-porte', 'plan-stairs-esc-placard-zone']));
    expect(floorPlanLinks(made)).toContainEqual({ from: 'plan-stairs-esc-placard-zone', to: 'plan-stairs-esc-porte' });
    // Played: R-01 comes to the door at the high end of the flight, the door opens.
    expect(level.links).toContainEqual(expect.objectContaining({ from: 'plan-stairs-esc-placard-zone', to: 'plan-stairs-esc-porte' }));
    const world = new World(roomSchema.parse(level));
    const door = level.entities.find(item => item.id === 'plan-stairs-esc-porte')!;
    expect(world.active(door.id)).toBe(false);
    world.player[0] = door.position[0] + 0.6;
    world.player[2] = room.z + 1;
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    expect(world.active(door.id)).toBe(true);
  });

  it('placard (docs/255) : ses côtés suivent la pente jusqu’à la volée, sans marche ni trou', () => {
    for (const direction of ['+x', '-x'] as const) {
      const { plan: made } = plan({ steps: 'human', closet: true, direction, ...(direction === '-x' ? { x: singleRoomPlan(10, 5).rooms[0]!.x + 9 } : {}) }, 2);
      const shape = stairsShape(made, made.stairs[0]!);
      const level = floorPlanRoom(made, 'esc', 'Escalier');
      for (const side of ['gauche', 'droite']) {
        const panels = level.entities.filter(item => item.id.startsWith(`plan-stairs-esc-placard-${side}`));
        // One triangle a side: no more objects than it takes.
        expect(panels).toHaveLength(1);
        const [panel] = panels as [Entity];
        expect(panel.shear).toMatchObject({ axis: 'x', rise: 0 });
        expect(Math.sign(panel.shear!.top!)).toBe(shape.sign);
        // From where the underside leaves the floor to the high end, its top on the underside all along.
        const slope = Math.abs(panel.shear!.top!) / panel.size[0];
        expect(slope).toBeCloseTo(shape.rise / shape.run, 2);
        expect(panel.size[1]).toBeCloseTo(shape.rise - OPEN_UNDERSIDE, 1);
        const high = panel.position[0] + shape.sign * panel.size[0] / 2;
        expect(high).toBeCloseTo(shape.sign > 0 ? shape.rect.x + shape.rect.width : shape.rect.x, 3);
      }
    }
  });

  it('placard contre un mur de la pièce : pas de second mur contre lui', () => {
    const { plan: made } = plan({ steps: 'human', closet: true }, 0.5);
    const names = ids(floorPlanRoom(made, 'esc', 'Escalier').entities);
    expect(names).not.toContain('plan-stairs-esc-placard-gauche');
    expect(names).toContain('plan-stairs-esc-placard-droite');
  });

  it('la porte du placard se déplace, d’un mur du placard à l’autre, et R-01 passe', () => {
    const { plan: made } = plan({ steps: 'human', closet: true }, 2);
    const shape = stairsShape(made, made.stairs[0]!);
    const level = roomSchema.parse(floorPlanRoom(made, 'esc', 'Escalier'));
    const id = 'plan-stairs-esc-porte';
    const put = (x: number, z: number) => planWithMovedDoors(level, { entities: level.entities.map(item => (item.id === id ? { ...item, position: [x, item.position[1], z] as [number, number, number] } : item)) })!;
    const side = shape.rect.z + shape.rect.depth;
    const moved = put(shape.rect.x + 3.5, side + 0.2);
    expect(moved.stairs[0]!.closetDoor).toEqual({ side: 'right', at: 3.5 });
    // Too near the foot: where the flight is high enough over it.
    const low = put(shape.rect.x + 0.5, side).stairs[0]!.closetDoor!;
    expect((low.at - TRIM.door.width / 2) / shape.run * shape.rise - OPEN_UNDERSIDE).toBeGreaterThanOrEqual(TRIM.door.height);
    const room = roomSchema.parse(rebuiltByPlan(level, moved));
    const door = room.entities.find(item => item.id === id)!;
    expect(door.position[2]).toBeCloseTo(side, 1);
    // R-01 drives through the open door, into the closet, and no further than its other side.
    const world = new World(room);
    world.player[0] = door.position[0];
    world.player[2] = side + 0.8;
    for (let i = 0; i < 40; i++) world.step(0, 0, 1 / 30);
    expect(world.active(id)).toBe(true);
    world.heading = 0;
    for (let i = 0; i < 90; i++) world.step(0, -1, 1 / 30);
    expect(world.player[2]).toBeLessThan(side - 0.2);
    expect(world.player[2]).toBeGreaterThan(shape.rect.z);
    // Back to the high end.
    expect(put(shape.rect.x + shape.run + 0.3, shape.rect.z + 0.5).stairs[0]!.closetDoor).toMatchObject({ side: 'end' });
  });

  it('un mur intérieur sous une volée ouverte s’arrête à elle ; sous un escalier plein, rien ne change', () => {
    const { plan: made } = plan({ steps: 'human', open: true, width: 2 }, 2);
    const shape = stairsShape(made, made.stairs[0]!);
    const [x, z] = [shape.rect.x, shape.rect.z];
    const partitions = [{ id: 'long', points: [[x + 2, z + 1.5], [x + 7, z + 1.5]] as [number, number][] }, { id: 'travers', points: [[x + 3, z + 0.3], [x + 3, z + 1.3]] as [number, number][] }];
    const walls = (open: boolean) => floorPlanRoom(floorPlanSchema.parse({ ...made, partitions, stairs: [{ ...made.stairs[0]!, open }] }), 'esc', 'Escalier').entities.filter(item => item.id.startsWith('plan-partition-'));
    const cut = walls(true);
    expect(cut.every(item => /^plan-partition-.+-\d+$/.test(item.id))).toBe(true);
    expect(new Set(cut.map(item => item.id)).size).toBe(cut.length);
    const long = cut.filter(item => item.id.startsWith('plan-partition-long-'));
    expect(long).toHaveLength(2);
    expect(long[0]!.shear).toMatchObject({ axis: 'x', rise: 0 });
    // Nothing of them over the underside: at the low end of the wall, its height there.
    const top = (item: Entity, at: number) => item.position[1] + item.size[1] / 2 - (item.shear ? item.shear.top! * (1 - at) : 0);
    expect(top(long[0]!, 0)).toBeCloseTo(2 / shape.run * shape.rise - OPEN_UNDERSIDE, 1);
    expect(long[1]!.shear).toBeUndefined();
    const across = cut.find(item => item.id === 'plan-partition-travers-1')!;
    expect(top(across, 1)).toBeCloseTo(3 / shape.run * shape.rise - OPEN_UNDERSIDE, 1);
    expect(walls(false).every(item => !item.shear)).toBe(true);
  });

  it('la brique d’un côté en pente garde sa taille : même pas que sur un mur droit', () => {
    const surface = { material: 'brick' as const };
    const faces = (shear?: { axis: 'x'; rise: number; top: number }) => surfacePatches({ surface, position: [0, 1, 0], size: [3, 2, 0.05], ...(shear ? { shear } : {}) } as never).find(item => item.face === 'south')!;
    const at = (patch: ReturnType<typeof faces>, x: number) => { const rows = patch.positions.flatMap((value, k) => (k % 3 ? [] : [[value, patch.positions[k + 1]!, patch.uvs[k / 3 * 2 + 1]!]])).filter(row => Math.abs(row[0]! - x) < 1e-6); const [a, b] = [rows.reduce((p, q) => (q[1]! < p[1]! ? q : p)), rows.reduce((p, q) => (q[1]! > p[1]! ? q : p))]; return { low: a[2]!, pace: (b[2]! - a[2]!) / (b[1]! - a[1]!) }; };
    const [plain, slanted] = [at(faces(), 1.5), at(faces({ axis: 'x', rise: 0, top: 1.5 }), 1.5)];
    expect(slanted.pace).toBeCloseTo(plain.pace, 6);
    expect(slanted.low).toBeCloseTo(plain.low, 6);
  });

  it('une cage du tank ignore côtés, placard et caméra d’un escalier droit (gardés si on y revient)', () => {
    const { plan: made } = plan({ steps: 'switchback', closet: true, sides: ['wall', 'rail'], camera: false }, 2.5);
    expect(floorPlanLinks(made)).toEqual([]);
    expect(() => roomSchema.parse(floorPlanRoom(made, 'esc', 'Escalier'))).not.toThrow();
  });

  it('la sous-face du placard suit celle du moteur', () => {
    expect(FLIGHT_UNDERSIDE).toBe(OPEN_UNDERSIDE);
  });
});

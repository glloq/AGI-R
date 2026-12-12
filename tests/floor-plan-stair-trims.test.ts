// Escalier d'étage fini (greg 2026-12-11, réponses 283-286) : côtés (rien, rambarde, mur), main
// courante des escaliers humains, placard dessous à porte basse, caméra au travers au choix.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanLinks, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { stairsShape, storeyElevation } from '../src/content/floor-plan-storeys';
import { collidersOf } from '../src/content/forms';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { OPEN_UNDERSIDE } from '../src/runtime/terrain';
import { FLIGHT_UNDERSIDE } from '../src/content/floor-plan-stair-trims';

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

  it('une cage du tank ignore côtés, placard et caméra d’un escalier droit (gardés si on y revient)', () => {
    const { plan: made } = plan({ steps: 'switchback', closet: true, sides: ['wall', 'rail'], camera: false }, 2.5);
    expect(floorPlanLinks(made)).toEqual([]);
    expect(() => roomSchema.parse(floorPlanRoom(made, 'esc', 'Escalier'))).not.toThrow();
  });

  it('la sous-face du placard suit celle du moteur', () => {
    expect(FLIGHT_UNDERSIDE).toBe(OPEN_UNDERSIDE);
  });
});

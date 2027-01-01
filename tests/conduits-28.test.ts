// Lot CONDUITS-28 (docs/117 § 29, greg 2027-01-01 « apparence extérieure trop découpée, sol, mur, plafond ») :
// vu de dehors, un conduit est une seule gaine.
import { describe, expect, it } from 'vitest';
import { floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { rimOf, shellOf } from '../src/rendering/ink-feet';
import { surfacePatches } from '../src/rendering/surfaces/patches';

/** Flat on the ground, a slope, then flat at 1 m. */
const pieces = () => floorPlanEntities(floorPlanSchema.parse({ ...singleRoomPlan(12, 8), ducts: [{ id: 'c', points: [[-5, 0], [-3, 0], [2, 0], [5, 0]], levels: [0, 0, 1, 1], incline: true, look: 'brick' }] })).filter(item => item.id.startsWith('plan-duct-c-'));
const walls = (all: readonly Entity[]) => all.filter(item => item.structure === 'wall' && !item.id.includes('-roof-'));
/** The outer side of the walls on the high side of z, its vertices in the world. */
const outside = (all: readonly Entity[]) => walls(all).flatMap(item => surfacePatches(item).filter(patch => patch.face === 'south').map(patch => ({ patch, entity: item, world: patch.positions.map((value, index) => value + item.position[index % 3]!) })))
  .filter(({ world }) => Math.abs(world[2]! - 0.35) < 1e-3);

describe('CONDUITS-28 : une seule gaine vue de dehors', () => {
  it('les parois couvrent le chant du dessous, qui tient entre elles', () => {
    const all = pieces();
    const slabs = all.filter(item => item.label.startsWith('Socle'));
    expect(slabs.length).toBeGreaterThan(0);
    for (const slab of slabs) expect(slab.size[2]).toBeCloseTo(0.6, 5);
    const lowest = Math.min(...outside(all).filter(({ world }) => Math.min(world[0]!, world[3]!, world[6]!) > 2 - 1e-3).flatMap(({ world }) => world.filter((_, index) => index % 3 === 1)));
    expect(lowest).toBeCloseTo(0.95, 3);
  });

  it('aucun trait vertical là où la pente commence et finit, ni d’un côté ni de l’autre', () => {
    const all = pieces();
    const shell = shellOf(all);
    const faces = outside(all);
    const joints = new Set<number>();
    for (const { patch, world } of faces) {
      const xs = world.filter((_, index) => index % 3 === 0);
      const rim = rimOf(world, patch.normals.slice(0, 3), shell, undefined, undefined, patch.edges !== undefined);
      // Only the two ends of the whole duct are inked.
      for (const [at, channel] of [[Math.min(...xs), 1], [Math.max(...xs), 2]] as const) {
        const free = Math.abs(Math.abs(at) - 5) < 0.02;
        if (!free) joints.add(Math.round(at * 10));
        expect(rim[channel]! > 0, `${at}`).toBe(free);
      }
    }
    expect(joints.size).toBeGreaterThan(0);
  });

  it('le motif continue d’un côté à l’autre du pli, à la même distance du dessus', () => {
    const tops = outside(pieces()).flatMap(({ patch, world }) => {
      const at = Array.from({ length: world.length / 3 }, (_, index) => index);
      return at.filter(index => !at.some(other => Math.abs(world[other * 3]! - world[index * 3]!) < 1e-6 && world[other * 3 + 1]! > world[index * 3 + 1]! + 1e-6)).map(index => patch.uvs[index * 2 + 1]!);
    });
    for (const v of tops) expect(v).toBeCloseTo(tops[0]!, 5);
  });
});

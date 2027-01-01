// Lot CONDUITS-29 (docs/117 § 30, greg 2027-01-01 « conduit métal très moche comme ça ») : une tôle
// lisse, une bride tous les 1,20 m qui fait le tour de la gaine, et un dessous qui prend la lumière.
import { describe, expect, it } from 'vitest';
import { floorPlanEntities, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema } from '../src/content/room';
import { surfacePatches } from '../src/rendering/surfaces/patches';

/** A raised duct along x or z, in galvanised sheet, flat then sloping. */
const patchesOf = (axis: 0 | 1, look: 'galva' | 'brick' = 'galva') => floorPlanEntities(floorPlanSchema.parse({
  ...singleRoomPlan(12, 12), ducts: [{ id: 'c', points: [-4, -1, 3].map(at => axis ? [0, at] : [at, 0]), levels: [1, 1, 0], incline: true, look }],
})).filter(item => /^plan-duct-c-(roof-)?\d+$/.test(item.id)).flatMap(item => surfacePatches(item).map(patch => ({
  ...patch, world: patch.positions.map((value, index) => value + item.position[index % 3]!),
}))).filter(patch => patch.material === (look === 'galva' ? 'duct-sheet' : 'brick'));

describe('CONDUITS-29 : la tôle d’une gaine de ventilation', () => {
  it.each([['x', 0], ['z', 1]] as const)('les brides font le tour d’un conduit posé selon %s : côtés, dessus et dessous', (_, axis) => {
    const along = patchesOf(axis).filter(patch => patch.face === 'top' || patch.face === 'bottom' || (axis ? ['east', 'west'] : ['north', 'south']).includes(patch.face));
    expect(new Set(along.map(patch => patch.face)).size).toBe(4);
    for (const patch of along) for (let corner = 0; corner < patch.uvs.length / 2; corner++) {
      // The flange is drawn where the repeat starts: the same place along the duct on every face.
      expect(Math.abs(patch.uvs[corner * 2]!)).toBeCloseTo(Math.abs(patch.world[corner * 3 + axis * 2]! / 1.2), 5);
    }
  });

  it('le dessous d’une gaine en tôle prend la lumière de la pièce, à plat comme en pente ; la brique ne change pas', () => {
    const under = (look: 'galva' | 'brick') => patchesOf(0, look).filter(patch => patch.face === 'bottom').map(patch => patch.normals[1]!);
    expect(under('galva').length).toBeGreaterThan(1);
    for (const up of under('galva')) expect(up).toBeCloseTo(-0.6, 5);
    for (const up of under('brick')) expect(up).toBeLessThan(-0.9);
  });
});

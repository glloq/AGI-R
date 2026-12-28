// Lot TAPIS-2: designs of the belts: pictures, geometry (cost, drums, way), fields kept by the lines.
import { describe, expect, it } from 'vitest';
import { BELT_LOOKS } from '../src/content/conveyor-look-names';
import { BELT_TINTS, withBeltStyle } from '../src/content/conveyor-look';
import { extendBelt, withLineStyle } from '../src/content/belt-chain';
import { lineEntities, type ConveyorLine } from '../src/content/conveyor-line';
import { ductBeltEntities } from '../src/content/duct-belt';
import { mechanismSchema, type Entity, type Room } from '../src/content/room';
import { BELT_PIXELS, beltPixels } from '../src/rendering/animation/belt-patterns';
import { beltGeometry, BeltVisual } from '../src/rendering/animation/belt';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';

const designs = BELT_LOOKS.map(([value]) => value);
const belt = (extra: object = {}): Entity => ({
  id: 'tapis', label: 'Tapis', position: [0, 0.03, 0], size: [2, 0.06, 0.8], color: '#3d4a52', solid: true,
  mechanism: { type: 'conveyor', axis: 'x', speed: 0.6, acceleration: 2, on: true, ...extra },
} as Entity);

describe('aspects de la bande (TAPIS-2)', () => {
  it('six aspects, chacun son image et sa couleur', () => {
    expect(designs).toEqual(Object.keys(BELT_TINTS));
    const seen = new Set(designs.map(design => Buffer.from(beltPixels(design)).toString('base64')));
    expect(seen.size).toBe(6);
    for (const design of designs) {
      expect(beltPixels(design)).toHaveLength(BELT_PIXELS ** 2 * 4);
      expect(beltPixels(design, '#ff0000')).not.toEqual(beltPixels(design));
    }
  });

  it('peu de triangles, même à 8 m, et la bande dans ses rails', () => {
    for (const design of designs) for (const length of [0.3, 2, 8]) {
      const geometry = beltGeometry(design, length, 0.5, 1, 0.05, 0.03);
      expect(geometry.index!.count / 3, `${design} ${length}`).toBeLessThanOrEqual(design === 'rollers' ? 384 : 18);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(max.x).toBeLessThanOrEqual(length / 2 + 1e-6);
      expect(min.x).toBeGreaterThanOrEqual(-length / 2 - 1e-6);
      expect(max.y).toBeLessThanOrEqual(1e-6);
    }
  });

  it('les motifs pointent et avancent dans le sens porté, même à vitesse négative', () => {
    for (const speed of [0.6, -0.6]) {
      const visual = new BeltVisual(belt({ speed }) as never);
      const map = (visual.mesh.material as unknown as { map: { offset: { x: number } } }).map;
      const uv = visual.mesh.geometry.getAttribute('uv');
      const at = visual.mesh.geometry.getAttribute('position');
      const slope = (uv.getX(uv.count - 1) - uv.getX(0)) / (at.getX(at.count - 1) - at.getX(0));
      expect(Math.sign(slope)).toBe(Math.sign(speed));
      visual.update({ x: 0, y: 0, z: 0 }, 0, true);
      // The mark at x = 0 is at x = travel once the belt has run it.
      visual.update({ x: 0, y: 0, z: 0 }, speed * 0.1, true);
      expect(slope * speed * 0.1 + map.offset.x).toBeCloseTo(0, 6);
      visual.dispose();
    }
  });

  it('le châssis reste dans le budget avec chaque aspect et habillage', async () => {
    await loadKitAssets(['conveyor']);
    for (const look of [undefined, 'rollers'] as const) for (const sides of ['guide', 'grid', 'wall'] as const) {
      for (const piece of lineEntities({ id: 'l', points: [[-4, 1.2, 0], [4, 1.2, 0], [4, 2.4, 4]], sides, ...(look ? { look } : {}) })) {
        expect(buildKitAsset('conveyor', piece as never).triangles).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
      }
    }
  });

  it('les lignes, les tapis au sol et les conduits gardent l’aspect sur chaque tronçon', () => {
    const line: ConveyorLine = withBeltStyle<ConveyorLine>({ id: 'l', points: [[0, 0.4, 0], [2, 0.4, 0], [2, 0.8, 2]] }, { look: 'links', tint: '#ff0000' });
    for (const piece of lineEntities(line)) expect(piece.mechanism).toMatchObject({ look: 'links', tint: '#ff0000' });
    const first = belt();
    const room = { entities: [first] } as unknown as Room;
    const next = extendBelt(room, first, 'south')!;
    const styled = withLineStyle({ entities: [first, next] } as unknown as Room, next, { look: 'slats' });
    expect(styled.entities.map(item => (item.mechanism as { look?: string }).look)).toEqual(['slats', 'slats']);
    const duct = ductBeltEntities({ id: 'd', speed: 0.8, look: 'arrows', sides: [{ from: [0, 0], to: [3, 0], axis: 'x' }], height: 0.34, half: 0.3, climb: () => undefined, level: () => 0, plate: () => 0, cuts: [] });
    expect(duct[0]!.mechanism).toMatchObject({ look: 'arrows' });
  });

  it('revenir aux chevrons retire les champs ; le schéma refuse un aspect inconnu', () => {
    expect(withBeltStyle({ look: 'slats', tint: '#ff0000' }, { look: undefined, tint: undefined })).toEqual({});
    expect(mechanismSchema.safeParse(belt({ look: 'links', tint: '#123456' }).mechanism).success).toBe(true);
    expect(mechanismSchema.safeParse(belt({ look: 'velours' }).mechanism).success).toBe(false);
  });
});

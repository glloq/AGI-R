import { describe, expect, it } from 'vitest';
import { kitAssetIds, kitAssetRules } from '../src/content/asset-kit';
import { kitCollidersFor, underColliders } from '../src/content/kit-colliders';
import { kitAssets } from '../src/content/kit-catalog';
import { kitGameSetup } from '../src/content/pieces';
import { collisionBodies } from '../src/content/collision-bodies';

/** Share of the inner footprint free under R-01's height (0.46 m) once the boxes are placed. */
function freeUnder(boxes: readonly { min: number[]; max: number[] }[], height: number) {
  const low = boxes.filter(box => box.min[1]! * height < 0.46);
  let free = 0;
  let cells = 0;
  for (let i = 1; i < 11; i++) for (let k = 1; k < 11; k++) {
    const x = (i + 0.5) / 12;
    const z = (k + 0.5) / 12;
    cells++;
    if (!low.some(box => x >= box.min[0]! && x <= box.max[0]! && z >= box.min[2]! && z <= box.max[2]!)) free++;
  }
  return free / cells;
}

describe('ASSETS-2 : meubles sous lesquels R-01 passe', () => {
  it('chaque entrée est un décor du kit, ses boîtes sont dans sa boîte et laissent de la place dessous', () => {
    for (const [asset, boxes] of Object.entries(underColliders)) {
      expect(kitAssetIds, asset).toContain(asset);
      expect((kitAssetRules as Record<string, { decor?: true }>)[asset]!.decor, asset).toBe(true);
      expect(boxes.length, asset).toBeGreaterThan(0);
      expect(boxes.length, asset).toBeLessThanOrEqual(8);
      for (const box of boxes) {
        expect(box, asset).toHaveLength(6);
        for (const value of box) expect(value >= 0 && value <= 1, asset).toBe(true);
        for (let axis = 0; axis < 3; axis++) expect(box[axis + 3]!, asset).toBeGreaterThan(box[axis]!);
      }
      const size = kitAssets[asset as keyof typeof kitAssets].size;
      const colliders = kitCollidersFor(asset as never, size)!;
      expect(freeUnder(colliders, size[1]), asset).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('le catalogue les pose avec leurs boîtes, et la physique en fait autant de corps', () => {
    const setup = kitGameSetup('conference-table');
    expect(setup.solid).toBe(true);
    expect(setup.colliders?.length).toBe(underColliders['conference-table']!.length);
    const entity = { id: 't', label: 'T', position: [0, 0.375, 0], size: [...kitAssets['conference-table'].size], color: '#888', solid: true, model: 'conference-table', colliders: setup.colliders } as never;
    expect(collisionBodies([entity])).toHaveLength(setup.colliders!.length);
  });
});

describe('ASSETS-1 : Meshs › En jeu part du kit', () => {
  it('un tapis n’est pas solide, une porte a le rôle porte, une table garde ses boîtes', () => {
    expect(kitGameSetup('rug')).toMatchObject({ solid: false, role: 'decor' });
    expect(kitGameSetup('vent').solid).toBe(false);
    expect(kitGameSetup('blast-door')).toMatchObject({ solid: true, role: 'door' });
    expect(kitGameSetup('lever').role).toBe('lever');
    expect(kitGameSetup('table').colliders?.length).toBe(5);
    expect(kitGameSetup('cargo-crate')).toMatchObject({ solid: true, role: 'decor' });
    expect(kitGameSetup('cargo-crate').colliders).toBeUndefined();
  });
});

describe('ASSETS-2 : un objet du kit sonne selon sa matière', () => {
  it('sans matériau physique, la finition du modèle donne la famille du choc', async () => {
    const { entityFamily } = await import('../src/content/material-sounds');
    expect(entityFamily({ model: 'wardrobe' } as never)).toBe('wood');
    expect(entityFamily({ model: 'locker' } as never)).toBe('metal');
    expect(entityFamily({ model: 'washing-machine' } as never)).toBe('rubber');
    // Its own material still wins, and an object without model stays concrete.
    expect(entityFamily({ model: 'wardrobe', physics: { material: 'metal' } } as never)).toBe('metal');
    expect(entityFamily({} as never)).toBe('concrete');
  });
});

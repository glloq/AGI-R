import { beforeAll, describe, expect, it } from 'vitest';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { KitLibrary } from '../src/rendering/kit/scene';
import { MAX_BLOCKS, TABLE_KINDS, type TableBlock, type TableBoard, type TableKind } from '../src/content/tables/kinds';
import { TABLE_VIEW_SLOTS } from './tables-kit';
import type { Entity, Mechanism } from '../src/content/room';

const size = [0.8, 0.5, 0.56] as [number, number, number], color = '#4a6472';
const terminal = (kind: TableKind): Mechanism => ({ type: 'terminal', prompt: 'Monter', answers: [kind], table: { kind, level: 1, seed: 1 } });
const triangles = (kind: TableKind, board?: TableBoard) => buildKitAsset('logic-table', { size, color, mechanism: terminal(kind), ...(board ? { board } : {}) }).triangles;
/** The fullest board a game can give: every block, stacked, and a full tray. */
const full: TableBoard = {
  laid: Array.from({ length: MAX_BLOCKS }, (_, at): TableBlock => [(at % 8 + 0.5) / 8, (Math.floor(at / 8) + 0.5) / 5, 0.1, 0.16, '#d9a441', 4]),
  tray: Array.from({ length: 12 }, () => '#5cc07a'),
  // (more than the tray shows: the rest is not drawn)
};

describe('Tables d’énigme : le montage du joueur sur la table 3D (TABLES-1)', () => {
  beforeAll(() => loadKitAssets(['logic-table']));

  it('dans le budget du kit, même la table la plus chargée', () => {
    for (const kind of TABLE_KINDS) {
      const rest = triangles(kind);
      // Never opened, its tray already shows a few pieces.
      expect(triangles(kind, { laid: [], tray: [] }), kind).toBeLessThan(rest);
      expect(triangles(kind, full)).toBeGreaterThan(rest);
      expect(triangles(kind, full), kind).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
    }
    // No table has more places than the 3D board shows.
    for (const [kind, slots] of Object.entries(TABLE_VIEW_SLOTS)) expect(slots, kind).toBeLessThanOrEqual(MAX_BLOCKS);
    // More blocks than the limit are not drawn.
    expect(triangles('optics', { ...full, laid: [...full.laid, ...full.laid] })).toBe(triangles('optics', full));
  });

  it('reste le même objet : un corps et un voyant, sans dessin de plus ; sa géométrie lui est propre', () => {
    const kit = new KitLibrary();
    const entity = { id: 'table', label: 'Table', position: [0, 0.25, 0], size, color, solid: true, model: 'logic-table', mechanism: terminal('gears') } as Entity;
    const before = kit.instantiate(entity), cached = kit.geometries;
    const after = kit.instantiate(entity, full);
    expect(after.object.children).toHaveLength(before.object.children.length);
    expect(kit.geometries).toBe(cached);
    // Two tables of the same kind share one model at rest; another kind has its own lacquer.
    kit.instantiate({ ...entity, id: 'same' } as Entity);
    expect(kit.geometries).toBe(cached);
    kit.instantiate({ ...entity, id: 'other', mechanism: terminal('optics') } as Entity);
    expect(kit.geometries).toBe(cached + 1);
    kit.releaseInstance(after.object);
    kit.dispose();
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { KitLibrary } from '../src/rendering/kit/scene';
import { MAX_BLOCKS, TABLE_KINDS, type TableBlock, type TableBoard, type TableKind } from '../src/content/tables/kinds';
import { TABLE_VIEW_SLOTS } from './tables-kit';
import { loadTable } from '../src/apps/tables/views';
import { EQUIPMENT } from '../src/content/equipment';
import { insertPrefab } from '../src/content/prefabs';
import { tableKey } from '../src/content/puzzles';
import { createClosedRoom } from '../src/content/room-builder';
import { TABLE_WORDS } from '../src/content/tables/words';
import type { Entity, Mechanism } from '../src/content/room';

const size = [0.8, 0.5, 0.56] as [number, number, number], color = '#4a6472';
const terminal = (kind: TableKind): Mechanism => ({ type: 'terminal', prompt: 'Monter', answers: [kind], table: { kind, level: 1, seed: 1 } });
const triangles = (kind: TableKind, board?: TableBoard) => buildKitAsset('logic-table', { size, color, mechanism: terminal(kind), ...(board ? { board } : {}) }).triangles;
/** The boards the game really gives: every piece of the drawer laid, or the solution, over every level and a few draws. */
async function boards(kind: TableKind, seeds = [1, 2, 3, 7, 42, 4127]): Promise<TableBoard[]> {
  const { shell, view } = await loadTable(kind), rules = view.rules;
  return Array.from({ length: 6 }, (_, level) => level).flatMap(level => seeds.flatMap(seed => {
    const puzzle = rules.draw(level, seed), slots = rules.slots(puzzle), turn = puzzle.tiles.map((_, tile) => tile % 2);
    const all = { ...puzzle.solution, at: puzzle.tiles.map((_, tile) => tile < slots ? tile : -1), turn };
    return [shell.boardOf(view, puzzle, puzzle.solution), shell.boardOf(view, puzzle, all)];
  }));
}

describe('Tables d’énigme : le montage du joueur sur la table 3D (TABLES-1)', () => {
  beforeAll(() => loadKitAssets(['logic-table']));

  it('dans le budget du kit, même la table la plus chargée', async () => {
    for (const kind of TABLE_KINDS) {
      const rest = triangles(kind);
      // Never opened, its tray already shows a few pieces.
      expect(triangles(kind, { laid: [], tray: [] }), kind).toBeLessThan(rest);
      for (const board of await boards(kind)) expect(triangles(kind, board), kind).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
    }
    // No table has more places than the 3D board shows.
    for (const [kind, slots] of Object.entries(TABLE_VIEW_SLOTS)) expect(slots, kind).toBeLessThanOrEqual(MAX_BLOCKS);
    // More blocks than the limit are not drawn.
    const laid = Array.from({ length: MAX_BLOCKS }, (_, at): TableBlock => [(at + 0.5) / MAX_BLOCKS, 0.5, 0.05, 0.1, '#d9a441']);
    expect(triangles('light-table', { laid: [...laid, ...laid], tray: [] })).toBe(triangles('light-table', { laid, tray: [] }));
  }, 30_000);

  it('TABLES-3 : chaque table a sa silhouette et sa couleur, dans sa boîte, et ses pièces ont leur forme', async () => {
    const seen = new Set<string>();
    for (const kind of TABLE_KINDS) {
      const { body, light } = buildKitAsset('logic-table', { size, color, mechanism: terminal(kind) });
      const shape = [...body.positions, ...light.positions];
      for (let i = 0; i < shape.length; i++) expect(Math.abs(shape[i]!), kind).toBeLessThanOrEqual(size[i % 3]! / 2 + 0.012);
      seen.add(body.positions.map(value => value.toFixed(3)).join());
      // Drawn in metres for the usual bench, then stretched to its box.
      const double = buildKitAsset('logic-table', { size: [1.6, 0.5, 0.56], color, mechanism: terminal(kind) }).body;
      expect(double.positions[0]! / body.positions[0]!, kind).toBeCloseTo(2, 5);
    }
    expect(seen.size).toBe(TABLE_KINDS.length);
    const forms = async (kind: TableKind) => new Set((await boards(kind)).flatMap(board => board.laid.map(block => block[6])));
    expect(await forms('mirror-box')).toEqual(new Set(['slash', 'back']));
    expect(await forms('gears')).toEqual(new Set(['gear']));
    expect(await forms('grafcet')).toEqual(new Set([undefined]));
  }, 30_000);

  it('TABLES-3 : une carte par table dans les outils, posée avec son propre jeu', () => {
    const room = createClosedRoom('tables', 'Tables', { width: 6, depth: 6, height: 3 });
    for (const kind of TABLE_KINDS) {
      expect(EQUIPMENT.minigame.models.filter(model => model.value === `prefab:${tableKey(kind)}`), kind).toHaveLength(1);
      const table = insertPrefab(room, tableKey(kind), [0, 0, 0]).entities.find(entity => entity.model === 'logic-table')!;
      expect(table.label).toBe(TABLE_WORDS[kind].label);
      expect(table.mechanism).toMatchObject({ type: 'terminal', table: { kind } });
    }
  });

  it('reste le même objet : un corps et un voyant, sans dessin de plus ; sa géométrie lui est propre', async () => {
    const [full] = await boards('gears', [1]);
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

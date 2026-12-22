import { describe, expect, test } from 'vitest';
import { buildShelving, shelvingBoards } from '../src/geometry/shelving';
import { buildWorktable, worktableColliders, PEGBOARD } from '../src/geometry/worktable';
import { buildCabinet, cabinetBoards } from '../src/geometry/cabinet';
import { buildConsole } from '../src/geometry/console';
import { buildCounter, counterColliders } from '../src/geometry/counter';
import { formSize, withFormChange } from '../src/content/forms';
import { DRESSING_ROOMS, SHELVING_MAX_ITEMS, arrangementsOf, dressedEntities, dressingKeyFor, dressedPrefabs, dressings, garnishBase, garnishOf, garnishOn, regarnish } from '../src/content/dressed-prefabs';
import { prefabEntities } from '../src/content/assembly-motion';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { currentRoomSchema } from '../src/content/room';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { assemblyKitAssets, assetFromAssembly } from '../src/rendering/mesh-asset/assembly-source';
import { assetKind } from '../src/apps/mesh-editor/kind';
import { overlapping } from '../src/runtime/placement';

/** Mobilier garni (lot HABILLAGE-1): bare kit furniture, dressed by an assembly of other kit objects. */
const inside = (inner: { position: number[]; size: number[] }, outer: { position: number[]; size: number[] }, axis: number) =>
  inner.position[axis]! - inner.size[axis]! / 2 >= outer.position[axis]! - outer.size[axis]! / 2 - 0.02 &&
  inner.position[axis]! + inner.size[axis]! / 2 <= outer.position[axis]! + outer.size[axis]! / 2 + 0.02;

describe('mobilier garni', () => {
  test('chaque assemblage et chaque arrangement : un meuble nu solide, des objets du kit dessus (dans sa boîte) ou solides au sol à côté, valides', () => {
    for (const key of Object.keys(dressings)) {
      const placed = insertPrefab(createClosedRoom('r', 'Salle', { width: 6, depth: 6, height: 3 }), key, [0, 0, 0]);
      const baseId = placed.entities.find(entity => entity.assembly === `${key}-1` && dressingKeyFor(entity) === key)!.id;
      arrangementsOf(dressings[key]!).forEach((arrangement, index) => {
        const room = currentRoomSchema.parse(regarnish(placed, baseId, 'tidy', index));
        const base = room.entities.find(entity => entity.id === baseId)!;
        const items = room.entities.filter(entity => entity.parent === baseId);
        const where = `${key} › ${arrangement.label}`;
        expect(base.solid).toBe(true);
        expect(items.length, where).toBeGreaterThan(1);
        expect(items.length, where).toBeLessThanOrEqual(11);
        for (const item of items) {
          expect(item.assembly).toBe(base.assembly);
          expect(item.model).not.toBe(base.model);
          expect(item.position[1] - item.size[1] / 2, `${where} ${item.label}`).toBeGreaterThanOrEqual(-1e-6);
          if (item.solid) {
            // Beside the furniture, on the floor, square to it.
            expect(item.position[1] - item.size[1] / 2, `${where} ${item.label}`).toBeLessThan(1e-6);
            expect(inside(item, base, 0) && inside(item, base, 2), `${where} ${item.label}`).toBe(false);
            expect(item.angle).toBeUndefined();
          } else {
            // Within the furniture's footprint, a little turned (nothing perfectly straight).
            expect(inside(item, base, 0) && inside(item, base, 2), `${where} ${item.label}`).toBe(true);
          }
          expect(overlapping(room, item), `${where} ${item.label}`).toBeUndefined();
        }
        expect(items.some(item => item.angle), where).toBe(true);
      });
    }
  });

  test('tourné d’un quart de tour, l’assemblage suit le meuble (objets dans sa boîte)', () => {
    const [base, ...items] = dressedEntities('dressed-storage-rack', { prefix: 'r', position: [0, 1, 0], size: [0.6, 2, 1.8], yaw: 1 });
    expect(base!.yaw).toBe(1);
    for (const item of items) {
      expect(inside(item, base!, 0) && inside(item, base!, 2)).toBe(true);
      expect(item.yaw).toBe(1);
    }
  });

  test('ouvert dans Meshs, un mobilier garni devient un assemblage d’objets fixes', async () => {
    for (const key of Object.keys(dressedPrefabs)) {
      const entities = prefabEntities(key);
      await loadKitAssets(assemblyKitAssets(entities));
      const { asset, notes } = assetFromAssembly(entities, key, 'ast-0123456789abcdef', '2026-12-18T00:00:00.000Z', `prefab:${key}`);
      expect(assetKind(asset), key).toBe('assembly');
      expect(asset.config.parts).toHaveLength(0);
      expect(notes, key).toEqual([]);
    }
  });
});

/** Outil Déco › Garniture (greg 2026-12-21): one piece of furniture, several garnishes chosen in the inspector. */
describe('garnitures du mobilier (outil Déco › Garniture)', () => {
  const room = () => insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-storage-rack', [0, 0, 0]);
  const baseOf = (level: ReturnType<typeof room>) => level.entities.find(entity => entity.model === 'storage-rack')!;

  test('posé depuis l’outil, le meuble est « Rangée » ; chaque garniture se reconnaît après coup', () => {
    let level = room();
    const base = baseOf(level);
    expect(garnishOf(level, base).garnish).toBe('tidy');
    for (const garnish of ['sparse', 'messy', 'none', 'tidy'] as const) {
      level = currentRoomSchema.parse(regarnish(level, base.id, garnish));
      expect(garnishOf(level, baseOf(level)).garnish, garnish).toBe(garnish);
    }
  });

  test('changer de garniture garde le meuble (id, place, taille, couleur, liens) et ne touche pas à ce qui est posé à la main dessus', () => {
    const level = room();
    const base = baseOf(level);
    const paper = { id: 'papier', label: 'Papier', position: [0, 2.05, 0], size: [0.2, 0.01, 0.3], color: '#ffffff', solid: false, parent: base.id } as typeof base;
    const before = { ...level, entities: [...level.entities, paper] };
    const sparse = regarnish(before, base.id, 'sparse');
    expect(baseOf(sparse)).toEqual(base);
    expect(sparse.entities.some(entity => entity.id === 'papier')).toBe(true);
    const items = sparse.entities.filter(entity => entity.parent === base.id && entity.assembly === base.assembly);
    expect(items).toHaveLength(5);
    const bare = regarnish(sparse, base.id, 'none');
    expect(bare.entities.filter(entity => entity.parent === base.id).map(entity => entity.id)).toEqual(['papier']);
    expect(garnishOf(bare, baseOf(bare)).garnish).toBe('none');
  });

  test('un meuble nu du Catalogue se garnit : il prend un assemblage à lui, un clic choisit le tout', () => {
    const level = createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 });
    const desk = { id: 'bureau', label: 'Bureau', position: [1, 0.375, 1], size: [1.4, 0.75, 0.7], color: '#8a6a4a', solid: true, model: 'desk', yaw: 1 } as (typeof level.entities)[number];
    const dressed = currentRoomSchema.parse(regarnish({ ...level, entities: [...level.entities, desk] }, 'bureau', 'tidy'));
    const base = dressed.entities.find(entity => entity.id === 'bureau')!;
    expect(base.assembly).toBe('dressed-desk-1');
    expect(garnishBase(dressed, dressed.entities.find(entity => entity.parent === 'bureau'))?.id).toBe('bureau');
    expect(garnishOf(dressed, base).garnish).toBe('tidy');
  });

  test('chaque meuble : clairsemée a moins d’objets, en désordre autant, jamais plus de 11 objets', () => {
    for (const [key, dressing] of Object.entries(dressings)) {
      const count = (garnish: 'tidy' | 'sparse' | 'messy') => dressedEntities(key, { prefix: 'x', position: [0, dressing.size[1] / 2, 0], garnish }).length - 1;
      expect(count('sparse'), key).toBeLessThan(count('tidy'));
      expect(count('messy'), key).toBe(count('tidy'));
      expect(count('tidy'), key).toBeLessThanOrEqual(11);
    }
  });

  test('l’outil Garniture range tous les meubles garnis, une fois chacun', () => {
    const listed = DRESSING_ROOMS.flatMap(([, keys]) => keys);
    expect([...listed].sort()).toEqual(Object.keys(dressings).sort());
  });
});

describe('arrangements (outil Déco › Garniture)', () => {
  test('chaque arrangement se reconnaît après coup, avec sa garniture', () => {
    const placed = insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-workbench', [0, 0, 0]);
    const baseId = placed.entities.find(entity => entity.model === 'workbench')!.id;
    arrangementsOf(dressings['dressed-workbench']!).forEach((_, arrangement) => {
      for (const garnish of ['tidy', 'sparse', 'messy'] as const) {
        const room = regarnish(placed, baseId, garnish, arrangement);
        expect(garnishOf(room, room.entities.find(entity => entity.id === baseId)!), `${arrangement} ${garnish}`).toEqual({ garnish, arrangement });
      }
    });
  });

  test('le poste de soudure : chariot, bouteille et extincteur solides au sol, avec leurs collisions', () => {
    const items = dressedEntities('dressed-workbench', { prefix: 'p', position: [0, 0.45, 0], arrangement: 3 }).filter(item => item.solid);
    expect(items.map(item => item.model).sort()).toEqual(['fire-extinguisher', 'gas-bottle', 'welding-cart', 'workbench'].sort());
  });
});

/** Lot MEUBLES-1 (docs/134): a parametric shelving whose garnish follows its size and boards. */
describe('étagère réglable (MEUBLES-1)', () => {
  const placed = () => {
    const room = insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-shelving', [0, 0, 0]);
    return { room, base: room.entities.find(entity => entity.form?.shape === 'shelving')! };
  };

  test('posée depuis l’outil : une forme réglable, ses objets sur les tablettes, reconnue « Rangée »', () => {
    const { room, base } = placed();
    expect(base.model).toBe('block');
    expect(base.form!.params.n).toBe(4);
    const items = garnishOn(room, base);
    expect(items.length).toBeGreaterThan(3);
    // On the boards: each object's bottom on one of the tops.
    const tops = shelvingBoards({ ...base.form!.params, h: base.size[1] }).map(top => base.position[1] - base.size[1] / 2 + top);
    for (const item of items) expect(tops.some(top => Math.abs(item.position[1] - item.size[1] / 2 - top) < 1e-3), item.label).toBe(true);
    expect(garnishOf(room, base)).toEqual({ garnish: 'tidy', arrangement: 0 });
  });

  test('plus large ou plus de tablettes : plus d’objets, jamais plus que le plafond PC modeste', () => {
    const count = (params: Record<string, number>, arrangement = 0) => dressedEntities('dressed-shelving', { prefix: 'e', position: [0, (params.h ?? 1.8) / 2, 0], size: [params.w ?? 1.2, params.h ?? 1.8, 0.45], params, arrangement }).length - 1;
    expect(count({ w: 2.4 })).toBeGreaterThan(count({ w: 1.2 }));
    expect(count({ n: 6 })).toBeGreaterThan(count({ n: 3 }));
    arrangementsOf(dressings['dressed-shelving']!).forEach((_, arrangement) => expect(count({ w: 3, h: 3, n: 8 }, arrangement)).toBeLessThanOrEqual(SHELVING_MAX_ITEMS));
  });

  test('réglée dans l’inspecteur puis regarnie : la garniture suit la nouvelle taille, l’arrangement gardé', () => {
    const { room, base } = placed();
    const before = regarnish(room, base.id, 'tidy', 1);
    const wider = { ...before, entities: before.entities.map(entity => (entity.id === base.id ? withFormChange(entity, { param: ['w', 2.4] }) : entity)) };
    const after = currentRoomSchema.parse(regarnish(wider, base.id, 'tidy', 1));
    const shelf = after.entities.find(entity => entity.id === base.id)!;
    expect(shelf.size[0]).toBeCloseTo(2.4);
    expect(garnishOn(after, shelf).length).toBeGreaterThan(garnishOn(before, base).length);
    expect(garnishOf(after, shelf)).toEqual({ garnish: 'tidy', arrangement: 1 });
    for (const item of garnishOn(after, shelf)) expect(inside(item, shelf, 0) && inside(item, shelf, 2), item.label).toBe(true);
  });

  test('4 styles, fond et côtés : la forme se construit, sa boîte suit les cotes', () => {
    for (const style of [0, 1, 2, 3]) for (const back of [0, 1]) {
      const mesh = buildShelving({ w: 1.5, h: 2, d: 0.5, n: 5, back, sides: back, style });
      expect(mesh.faces.length).toBeGreaterThan(0);
    }
    expect(formSize({ shape: 'shelving', params: { w: 1.5, h: 2, d: 0.5, n: 5 } })).toEqual([1.5, 2, 0.5]);
  });
});

describe('table réglable (MEUBLES-3)', () => {
  const placed = (params: Record<string, number> = {}, arrangement = 0) => {
    const room = insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-worktable', [0, 0, 0]);
    const base = room.entities.find(entity => entity.form?.shape === 'worktable')!;
    let next = room;
    for (const [key, value] of Object.entries(params)) next = { ...next, entities: next.entities.map(entity => (entity.id === base.id ? withFormChange(entity, { param: [key, value] }) : entity)) };
    const after = currentRoomSchema.parse(regarnish(next, base.id, 'tidy', arrangement));
    const table = after.entities.find(entity => entity.id === base.id)!;
    return { room: after, table, items: garnishOn(after, table) };
  };
  const top = (table: { position: number[]; size: number[] }) => table.position[1]! - table.size[1]! / 2 + (table as { form?: { params: Record<string, number> } }).form!.params.h!;

  test('posée depuis l’outil : un bureau avec écran, clavier et souris sur son plateau, reconnu « Rangée »', () => {
    const { room, table, items } = placed();
    expect(table.model).toBe('block');
    expect(items.map(item => item.model)).toEqual(expect.arrayContaining(['monitor', 'keyboard', 'computer-mouse', 'desk-lamp']));
    for (const item of items) expect(Math.abs(item.position[1] - item.size[1] / 2 - top(table)), item.label).toBeLessThan(1e-3);
    expect(garnishOf(room, table)).toEqual({ garnish: 'tidy', arrangement: 0 });
  });

  test('chaque arrangement, droit ou en L, avec panneau à outils : objets sur le plateau, dans la boîte, sans chevauchement, 11 au plus', () => {
    arrangementsOf(dressings['dressed-worktable']!).forEach((arrangement, index) => {
      for (const params of [{}, { w: 2.6, l: 1.6, board: 1 }, { w: 0.8, d: 0.5 }, { w: 3, d: 1.2, l: 2 }] as Record<string, number>[]) {
        const { table, items } = placed(params, index);
        const where = `${arrangement.label} ${JSON.stringify(params)}`;
        expect(items.length, where).toBeGreaterThan(0);
        expect(items.length, where).toBeLessThanOrEqual(SHELVING_MAX_ITEMS);
        for (const item of items) {
          expect(inside(item, table, 0) && inside(item, table, 2), `${where} ${item.label}`).toBe(true);
          expect(Math.abs(item.position[1] - item.size[1] / 2 - top(table)), `${where} ${item.label}`).toBeLessThan(1e-3);
        }
        for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) expect([0, 2].every(k => Math.abs(a.position[k]! - b.position[k]!) < (a.size[k]! + b.size[k]!) / 2 - 1e-3), `${where} ${a.label} / ${b.label}`).toBe(false);
      }
    });
  });

  test('plus large ou en L : plus d’objets ; le retour en L reçoit les siens', () => {
    expect(placed({ w: 2.6 }).items.length).toBeGreaterThan(placed().items.length);
    const straight = placed({ w: 2 });
    const corner = placed({ w: 2, l: 1.6 });
    expect(corner.items.length).toBeGreaterThan(straight.items.length);
    expect(corner.table.size[2]).toBeCloseTo(1.6);
    // On the return: in front of the main top, on the right.
    expect(corner.items.some(item => item.position[2] > corner.table.position[2] - 0.8 + 0.7 && item.position[0] > 0)).toBe(true);
  });

  test('pieds, tiroirs, panneau, styles : la forme se construit ; elle bloque son plateau et son retour, pas le coin du L', () => {
    for (const legs of [0, 1, 2, 3]) for (const style of [0, 1, 2, 3]) {
      expect(buildWorktable({ w: 1.6, h: 0.9, d: 0.7, legs, drawers: legs, board: legs % 2, l: legs > 1 ? 1.5 : 0, style }).faces.length).toBeGreaterThan(0);
    }
    expect(formSize({ shape: 'worktable', params: { w: 1.6, h: 0.9, d: 0.7, board: 1 } })).toEqual([1.6, 0.9 + PEGBOARD, 0.7]);
    const colliders = worktableColliders({ w: 2, d: 0.7, l: 1.6 });
    expect(colliders).toHaveLength(2);
    // The front left corner (x 0.1, z 0.9 of the box) is in no collider.
    expect(colliders.some(box => box.min[0] <= 0.1 && box.max[0] >= 0.1 && box.min[2] <= 0.9 && box.max[2] >= 0.9)).toBe(false);
    expect(placed({ l: 1.6 }).table.colliders).toHaveLength(2);
  });
});

describe('armoire réglable (MEUBLES-4)', () => {
  const placed = (params: Record<string, number> = {}, arrangement = 0) => {
    const room = insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-cabinet', [0, 0, 0]);
    const base = room.entities.find(entity => entity.form?.shape === 'cabinet')!;
    let next = room;
    for (const [key, value] of Object.entries(params)) next = { ...next, entities: next.entities.map(entity => (entity.id === base.id ? withFormChange(entity, { param: [key, value] }) : entity)) };
    const after = currentRoomSchema.parse(regarnish(next, base.id, 'tidy', arrangement));
    const cabinet = after.entities.find(entity => entity.id === base.id)!;
    return { room: after, cabinet, items: garnishOn(after, cabinet) };
  };
  const bottom = (item: { position: number[]; size: number[] }) => item.position[1]! - item.size[1]! / 2;

  test('vitrée par défaut : objets sur ses tablettes, dans chaque colonne, reconnue « Rangée »', () => {
    const { room, cabinet, items } = placed();
    expect(cabinet.model).toBe('block');
    const floor = bottom(cabinet);
    const boards = cabinetBoards(cabinet.form!.params).map(top => floor + top);
    for (const item of items) expect(boards.some(top => Math.abs(bottom(item) - top) < 1e-3), item.label).toBe(true);
    expect(new Set(items.map(item => Math.sign(item.position[0] - cabinet.position[0]))).size).toBe(2);
    expect(garnishOf(room, cabinet)).toEqual({ garnish: 'tidy', arrangement: 0 });
  });

  test('chaque arrangement, chaque porte et taille : dans la boîte, sous le toit, sans chevauchement, 11 au plus', () => {
    arrangementsOf(dressings['dressed-cabinet']!).forEach((arrangement, index) => {
      for (const params of [{}, { cols: 4, w: 2.4, n: 6 }, { cols: 1, w: 0.4, rows: 3, style: 1 }, { doors: 2, h: 1, n: 2 }, { doors: 0 }] as Record<string, number>[]) {
        const { cabinet, items } = placed(params, index);
        const where = `${arrangement.label} ${JSON.stringify(params)}`;
        expect(items.length, where).toBeGreaterThan(0);
        expect(items.length, where).toBeLessThanOrEqual(SHELVING_MAX_ITEMS);
        for (const item of items) {
          expect(inside(item, cabinet, 0) && inside(item, cabinet, 2), `${where} ${item.label}`).toBe(true);
          // Inside (open or glazed) under the roof, or on top (solid doors).
          if (params.doors === 0) expect(bottom(item)).toBeCloseTo(cabinet.position[1] + cabinet.size[1] / 2);
          else expect(item.position[1] + item.size[1] / 2, `${where} ${item.label}`).toBeLessThanOrEqual(cabinet.position[1] + cabinet.size[1] / 2);
        }
        for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) expect([0, 1, 2].every(k => Math.abs(a.position[k]! - b.position[k]!) < (a.size[k]! + b.size[k]!) / 2 - 1e-3), `${where} ${a.label} / ${b.label}`).toBe(false);
      }
    });
  });

  test('plus de colonnes et de tablettes : plus d’objets ; portes pleines : quelques objets sur le dessus seulement', () => {
    expect(placed({ cols: 3, w: 1.6 }).items.length).toBeGreaterThan(placed({ cols: 1, w: 0.6 }).items.length);
    expect(placed({ doors: 0 }).items.length).toBeLessThanOrEqual(3);
  });

  test('colonnes, portes, styles : la forme se construit, sa boîte suit les cotes', () => {
    for (const doors of [0, 1, 2]) for (const style of [0, 1, 2, 3]) {
      expect(buildCabinet({ w: 1.2, h: 1.9, d: 0.5, cols: 3, rows: 2, doors, n: 4, style }).faces.length).toBeGreaterThan(0);
    }
    expect(formSize({ shape: 'cabinet', params: { w: 1.2, h: 1.9, d: 0.5 } })).toEqual([1.2, 1.9, 0.5]);
  });
});

describe('pupitre ou baie réglable (MEUBLES-5)', () => {
  const placed = (params: Record<string, number> = {}, arrangement = 0) => {
    const room = insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-console', [0, 0, 0]);
    const base = room.entities.find(entity => entity.form?.shape === 'console')!;
    let next = room;
    for (const [key, value] of Object.entries(params)) next = { ...next, entities: next.entities.map(entity => (entity.id === base.id ? withFormChange(entity, { param: [key, value] }) : entity)) };
    const after = currentRoomSchema.parse(regarnish(next, base.id, 'tidy', arrangement));
    const desk = after.entities.find(entity => entity.id === base.id)!;
    return { room: after, desk, items: garnishOn(after, desk) };
  };

  test('pupitre par défaut : clavier, souris et casque sur la tablette de chaque module, reconnu « Rangée »', () => {
    const { room, desk, items } = placed();
    expect(items.filter(item => item.model === 'keyboard')).toHaveLength(2);
    expect(items.map(item => item.model)).toContain('headset');
    for (const item of items) expect(item.position[1] - item.size[1] / 2).toBeCloseTo(desk.position[1] - desk.size[1] / 2 + 0.75);
    expect(garnishOf(room, desk)).toEqual({ garnish: 'tidy', arrangement: 0 });
  });

  test('chaque arrangement, pupitre ou baie, chaque taille : dans la boîte, sans chevauchement, 11 au plus', () => {
    arrangementsOf(dressings['dressed-console']!).forEach((arrangement, index) => {
      for (const params of [{}, { modules: 6 }, { modules: 1, mw: 0.5 }, { kind: 1, h: 2, modules: 3, mw: 0.6 }, { h: 0.9, d: 0.6, mw: 1.2 }] as Record<string, number>[]) {
        const { desk, items } = placed(params, index);
        const where = `${arrangement.label} ${JSON.stringify(params)}`;
        expect(items.length, where).toBeGreaterThan(0);
        expect(items.length, where).toBeLessThanOrEqual(SHELVING_MAX_ITEMS);
        for (const item of items) expect(inside(item, desk, 0) && inside(item, desk, 2), `${where} ${item.label}`).toBe(true);
        for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) expect([0, 2].every(k => Math.abs(a.position[k]! - b.position[k]!) < (a.size[k]! + b.size[k]!) / 2 - 1e-3), `${where} ${a.label} / ${b.label}`).toBe(false);
      }
    });
    expect(placed({ modules: 4 }).items.length).toBeGreaterThan(placed({ modules: 1 }).items.length);
  });

  test('modules, écrans, boutons, styles : la forme se construit, sa boîte suit les cotes', () => {
    for (const kind of [0, 1]) for (const style of [0, 1, 2, 3]) for (const screens of [0, 2]) {
      expect(buildConsole({ kind, modules: 3, mw: 0.7, h: kind ? 2 : 1.25, d: 0.8, screens, buttons: 3, style }).faces.length).toBeGreaterThan(0);
    }
    expect(formSize({ shape: 'console', params: { modules: 3, mw: 0.7, h: 1.25, d: 0.8 } })).toEqual([2.1, 1.25, 0.8]);
    expect(formSize({ shape: 'console', params: { kind: 1, modules: 2, mw: 0.6, h: 2, d: 0.8 } })).toEqual([1.2, 2, 0.8]);
  });
});

describe('comptoir réglable (MEUBLES-6)', () => {
  const placed = (params: Record<string, number> = {}, arrangement = 0) => {
    const room = insertPrefab(createClosedRoom('r', 'Salle', { width: 8, depth: 8, height: 3 }), 'dressed-counter', [0, 0, 0]);
    const base = room.entities.find(entity => entity.form?.shape === 'counter')!;
    let next = room;
    for (const [key, value] of Object.entries(params)) next = { ...next, entities: next.entities.map(entity => (entity.id === base.id ? withFormChange(entity, { param: [key, value] }) : entity)) };
    const after = currentRoomSchema.parse(regarnish(next, base.id, 'tidy', arrangement));
    const counter = after.entities.find(entity => entity.id === base.id)!;
    return { room: after, counter, items: garnishOn(after, counter) };
  };

  test('par défaut : un objet par élément, sur le plan de travail, reconnu « Rangée »', () => {
    const { room, counter, items } = placed();
    expect(items).toHaveLength(3);
    for (const item of items) expect(item.position[1] - item.size[1] / 2).toBeCloseTo(counter.position[1] - counter.size[1] / 2 + 0.9);
    expect(garnishOf(room, counter)).toEqual({ garnish: 'tidy', arrangement: 0 });
  });

  test('chaque arrangement, droit ou en L, avec évier : dans la boîte, sans chevauchement, rien sur l’évier, 11 au plus', () => {
    arrangementsOf(dressings['dressed-counter']!).forEach((arrangement, index) => {
      for (const params of [{}, { modules: 8, ret: 4, sink: 2 }, { modules: 2, ret: 2, sink: 4, mw: 1 }, { modules: 1, mw: 0.4, drawers: 1 }, { d: 1, h: 1.1, sink: 1, modules: 4 }] as Record<string, number>[]) {
        const { counter, items } = placed(params, index);
        const where = `${arrangement.label} ${JSON.stringify(params)}`;
        expect(items.length, where).toBeGreaterThan(0);
        expect(items.length, where).toBeLessThanOrEqual(SHELVING_MAX_ITEMS);
        const units = (params.modules ?? 3) + (params.ret ?? 0);
        expect(items.length, where).toBeLessThanOrEqual(units - (params.sink ? 1 : 0));
        for (const item of items) expect(inside(item, counter, 0) && inside(item, counter, 2), `${where} ${item.label}`).toBe(true);
        for (const [i, a] of items.entries()) for (const b of items.slice(i + 1)) expect([0, 2].every(k => Math.abs(a.position[k]! - b.position[k]!) < (a.size[k]! + b.size[k]!) / 2 - 1e-3), `${where} ${a.label} / ${b.label}`).toBe(false);
      }
    });
  });

  test('éléments, évier, tiroirs, styles : la forme se construit ; elle bloque le linéaire et le retour, pas le coin du L', () => {
    for (const style of [0, 1, 2, 3]) for (const drawers of [0, 1]) {
      expect(buildCounter({ modules: 3, ret: 2, sink: 4, drawers, style }).faces.length).toBeGreaterThan(0);
    }
    expect(formSize({ shape: 'counter', params: { modules: 3, mw: 0.6, h: 0.9, d: 0.62 } })).toEqual([1.8, 0.98, 0.62]);
    const colliders = counterColliders({ modules: 3, mw: 0.6, d: 0.62, ret: 2 });
    expect(colliders).toHaveLength(2);
    expect(colliders.some(box => box.min[0] <= 0.1 && box.max[0] >= 0.1 && box.min[2] <= 0.9 && box.max[2] >= 0.9)).toBe(false);
    expect(placed({ ret: 2 }).counter.colliders).toHaveLength(2);
  });
});

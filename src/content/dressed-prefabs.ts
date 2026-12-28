import { kitColors, type KitAssetId } from './asset-kit';
import { kitCollidersFor } from './kit-colliders';
import { shelvingBoards } from '../geometry/shelving';
import { worktableColliders, worktableTops } from '../geometry/worktable';
import { consoleModules, consoleTop } from '../geometry/console';
import { counterColliders, counterTop, counterUnits } from '../geometry/counter';
import { cabinetBoards, cabinetColumns, cabinetInnerFront, cabinetOpen, cabinetRoof } from '../geometry/cabinet';

import { primitiveDefaults, type PrimitiveId } from '../geometry/primitives';
import type { Prefab } from './prefabs';
import type { Entity, Room } from './room';

/*
 * Mobilier habillé (lots HABILLAGE-1 et -2, greg 2026-12-18): the kit's furniture is bare (an empty shelf, a
 * bench with nothing on it); what used to be modelled on it (cartons, books, trays, pots, a lamp)
 * is now made of other kit objects, placed on top as an assembly of the catalogue. One click in
 * Construire chooses the whole assembly, a double-click one object; « Ouvrir l'assemblage dans
 * Meshs » makes it an editable asset. Each dressing is written for any size of its base: a level
 * (or a room model) that stretches the furniture gets the objects at the right heights.
 */

type Vec3 = [number, number, number];

/** An object on the furniture: its kit model, where its bottom centre stands and its size (in the furniture's frame). */
export interface DressingItem {
  readonly model: KitAssetId;
  readonly label: string;
  /** x and z from the furniture's centre, y = height of the object's bottom above the floor. */
  readonly at: Vec3;
  readonly size: Vec3;
  readonly color?: string;
  /** Quarter turns of the object in the furniture's frame. */
  readonly yaw?: number;
  /** Free turn in degrees on top of `yaw` (set by the garnish: nothing stands perfectly straight). */
  readonly angle?: number;
  /** Standing on the floor beside the furniture (a station's cart or bottle): solid, it blocks R-01. */
  readonly solid?: boolean;
}

/** Another way to fill the same furniture (outil Déco › Garniture, « Arrangement »). */
export interface Arrangement {
  readonly label: string;
  readonly items: (size: Vec3, params?: Readonly<Record<string, number>>) => readonly DressingItem[];
}

export interface Dressing {
  /** Name of the assembly in the catalogue. */
  readonly label: string;
  /** A bare model of the kit, or a parametric form (`form:shelving`, lot MEUBLES-1). */
  readonly base: KitAssetId | `form:${string}`;
  readonly baseLabel: string;
  /** Size and colour of the furniture in the catalogue (a level may use others). */
  readonly size: Vec3;
  readonly color: string;
  /** The objects for the furniture's local size (and its form's parameters, for a parametric one). */
  readonly items: (size: Vec3, params?: Readonly<Record<string, number>>) => readonly DressingItem[];
  /** Name of `items` among the arrangements, when there are others. */
  readonly arrangement?: string;
  /** Other arrangements of the same furniture (a workbench for electronics, a welding station…). */
  readonly more?: readonly Arrangement[];
}

/** Every arrangement of a dressing, its own `items` first. */
export const arrangementsOf = (dressing: Dressing): readonly Arrangement[] => [{ label: dressing.arrangement ?? 'Standard', items: dressing.items }, ...(dressing.more ?? [])];

const r = (value: number) => Math.round(value * 1e4) / 1e4 || 0;
const kraft = '#b78a55';
const box = (model: KitAssetId, label: string, at: Vec3, size: Vec3, color?: string, yaw?: number): DressingItem => {
  const tint = color ?? (model === 'cardboard-box' ? kraft : undefined);
  return { model, label, at: at.map(r) as Vec3, size: size.map(r) as Vec3, ...(tint ? { color: tint } : {}), ...(yaw ? { yaw } : {}) };
};
/**
 * Keyboard and mouse (MEUBLES-2, greg 2026-12-21) in front of a screen: the keyboard centred at
 * `at`, at most 30 % of the furniture's width, the mouse on the right hand of the person using it
 * (+x, or −x when `yaw` 2 turns the desk toward −z).
 */
const desktop = (at: Vec3, width: number, yaw?: number): DressingItem[] => {
  const keys = Math.min(0.44, 0.3 * width);
  const side = yaw === 2 ? -1 : 1;
  return [
    box('keyboard', 'Clavier', at, [keys, 0.03, 0.14], undefined, yaw),
    box('computer-mouse', 'Souris', [at[0] + side * (keys / 2 + 0.06), at[1], at[2]], [0.06, 0.035, 0.1], undefined, yaw),
  ];
};
/** An object standing on the floor beside the furniture, solid (a station's cart, a gas bottle). */
const beside = (model: KitAssetId, label: string, at: [number, number], size: Vec3, color?: string): DressingItem =>
  ({ ...box(model, label, [at[0], 0, at[1]], size, color), solid: true });


/** An object of a shelving's arrangement at its own size, scaled down to fit a board. */
type Stock = readonly [model: KitAssetId, label: string, size: Vec3, color?: string];
/** Most objects a parametric shelving carries, whatever its size (the budget of a modest PC). */
export const SHELVING_MAX_ITEMS = 11;

/**
 * The objects of a parametric shelving (lot MEUBLES-1): on each board, as many as its width holds,
 * cycling through the arrangement's stock board by board, each scaled to the board's clearance and
 * depth; never more than `SHELVING_MAX_ITEMS` in all. The garnish follows the size and the boards.
 */
const stocked = (levels: readonly (readonly Stock[])[]) => ([w, h, d]: Vec3, params: Readonly<Record<string, number>> = {}): DressingItem[] => {
  const boards = shelvingBoards({ ...params, h });
  // The top of a low shelving takes objects too; a tall one keeps its top bare.
  const used = h <= 1.3 ? boards : boards.slice(0, -1);
  const inner = w - 0.08;
  const items: DressingItem[] = [];
  used.forEach((top, level) => {
    const clearance = (boards[level + 1] ?? top + 0.55) - top - 0.055;
    if (clearance < 0.08) return;
    const stock = levels[level % levels.length]!;
    let x = -inner / 2;
    let k = 0;
    for (;;) {
      if (items.length >= SHELVING_MAX_ITEMS) return;
      const [model, label, [sx, sy, sz], color] = stock[k % stock.length]!;
      const scale = Math.min(1, clearance / sy, (0.85 * d) / sz);
      const width = sx * scale;
      if (x + width > inner / 2 + 1e-6) return;
      items.push(box(model, label, [x + width / 2, top, 0], [width, sy * scale, sz * scale], color));
      x += width + 0.04;
      k++;
    }
  });
  return items;
};
/**
 * Lot MEUBLES-3 (docs/134): the objects of a work table, in columns across its top (one object at
 * the back, one at the front: a screen and its keyboard and mouse, a lamp and a mug…). A wider
 * table takes more columns, cycling through the arrangement's; the L return takes its own objects
 * in a row from back to front. Never more than `SHELVING_MAX_ITEMS` in all.
 */
type Column = { readonly back?: Stock; readonly front?: Stock | 'desktop' };
const onTable = (columns: readonly Column[], wing: readonly Stock[] = []) => (_size: Vec3, params: Readonly<Record<string, number>> = {}): DressingItem[] => {
  const { y, main, wing: side } = worktableTops(params);
  const items: DressingItem[] = [];
  const put = ([model, label, [sx, sy, sz], color]: Stock, x: number, z: number, room: number, deep: number) => {
    const scale = Math.min(1, room / sx, deep / sz);
    if (items.length < SHELVING_MAX_ITEMS && scale > 0.45) items.push(box(model, label, [x, y, z], [sx * scale, sy * scale, sz * scale], color));
  };
  const span = main.x1 - main.x0 - 0.1;
  const depth = main.z1 - main.z0;
  const count = Math.max(1, Math.min(2 * columns.length, Math.floor(span / 0.42)));
  const width = span / count;
  for (let i = 0; i < count; i++) {
    const { back, front } = columns[i % columns.length]!;
    const x = main.x0 + 0.05 + width * (i + 0.5);
    if (back) put(back, x, main.z0 + 0.27 * depth, 0.9 * width, 0.42 * depth);
    if (front === 'desktop') {
      const keys = Math.min(0.44, 0.9 * width - 0.12);
      if (keys >= 0.2 && items.length + 2 <= SHELVING_MAX_ITEMS) items.push(...desktop([x - 0.04, y, main.z0 + 0.72 * depth], keys / 0.3));
    } else if (front) put(front, x, main.z0 + 0.72 * depth, 0.9 * width, 0.42 * depth);
  }
  if (side) {
    // The return of the L: its objects one behind the other, from the corner to its end.
    let z = side.z0 + 0.05;
    for (const stock of wing) {
      const [, , [sx, , sz]] = stock;
      const scale = Math.min(1, (0.8 * (side.x1 - side.x0)) / sx);
      if (z + sz * scale > side.z1 - 0.03) break;
      put(stock, (side.x0 + side.x1) / 2, z + (sz * scale) / 2, 0.8 * (side.x1 - side.x0), sz * scale);
      z += sz * scale + 0.08;
    }
  }
  return items;
};
/**
 * Lot MEUBLES-4 (docs/134): the objects of a cabinet. Behind glazed doors or none, on its boards,
 * one object at a time in every column and on every board in turn (the garnish spreads over the
 * whole cabinet before the cap), scaled to the board's clearance, the column and the depth. Behind
 * solid doors nothing would show: a few objects stand on its top instead.
 */
const inCabinet = (levels: readonly (readonly Stock[])[], top: readonly Stock[]) => ([, h, d]: Vec3, params: Readonly<Record<string, number>> = {}): DressingItem[] => {
  const items: DressingItem[] = [];
  const back = -d / 2 + 0.03;
  const front = cabinetInnerFront(params) - 0.01;
  const deep = 0.9 * (front - back);
  const columns = cabinetColumns(params);
  if (!cabinetOpen(params)) {
    let x = columns[0]![0] + 0.02;
    for (const [model, label, [sx, sy, sz], color] of top) {
      const scale = Math.min(1, deep / sz, 0.5 / sy);
      if (x + sx * scale > columns.at(-1)![1]) break;
      items.push(box(model, label, [x + (sx * scale) / 2, h, 0], [sx * scale, sy * scale, sz * scale], color));
      x += sx * scale + 0.04;
    }
    return items;
  }
  const boards = cabinetBoards(params);
  const slots = boards.flatMap((board, level) => columns.map(([c0, c1]) => ({ board, level, c0, c1, x: c0 + 0.02, k: 0, full: false })));
  let added = true;
  while (added && items.length < SHELVING_MAX_ITEMS) {
    added = false;
    for (const slot of slots) {
      if (slot.full || items.length >= SHELVING_MAX_ITEMS) continue;
      const clearance = (boards[slot.level + 1] ?? cabinetRoof(params)) - slot.board - 0.04 - 0.02;
      const stock = levels[slot.level % levels.length]!;
      const [model, label, [sx, sy, sz], color] = stock[slot.k % stock.length]!;
      const scale = Math.min(1, clearance / sy, deep / sz, (slot.c1 - slot.c0 - 0.04) / sx);
      if (clearance < 0.08 || scale < 0.35 || slot.x + sx * scale > slot.c1 - 0.02 + 1e-6) { slot.full = true; continue; }
      items.push(box(model, label, [slot.x + (sx * scale) / 2, slot.board, (back + front) / 2], [sx * scale, sy * scale, sz * scale], color));
      slot.x += sx * scale + 0.04;
      slot.k++;
      added = true;
    }
  }
  return items;
};
/**
 * Lot MEUBLES-5 (docs/134): the objects of a control desk, module by module on its writing surface
 * (each module takes the next group of the arrangement: a keyboard and mouse, a headset…), or on
 * top of the racks. Never more than `SHELVING_MAX_ITEMS`.
 */
const onConsole = (groups: readonly (readonly (Stock | 'desktop')[])[], racks: readonly Stock[]) => (_size: Vec3, params: Readonly<Record<string, number>> = {}): DressingItem[] => {
  const top = consoleTop(params);
  const items: DressingItem[] = [];
  const deep = 0.8 * (top.z1 - top.z0);
  const z = (top.z0 + top.z1) / 2;
  const lay = (row: readonly (Stock | 'desktop')[], x0: number, x1: number) => {
    const widths = row.map(stock => (stock === 'desktop' ? 0.54 : Math.min(1, deep / stock[2][2]) * stock[2][0]));
    const room = x1 - x0 - 0.06;
    const scale = Math.min(1, (room - 0.05 * (row.length - 1)) / widths.reduce((sum, width) => sum + width, 0));
    let x = x0 + 0.03;
    row.forEach((stock, k) => {
      const width = widths[k]! * scale;
      if (stock === 'desktop') {
        const keys = width - 0.1;
        if (keys >= 0.2 && items.length + 2 <= SHELVING_MAX_ITEMS) items.push(...desktop([x + keys / 2, top.y, z], keys / 0.3));
      } else if (items.length < SHELVING_MAX_ITEMS) {
        const [model, label, [sx, sy, sz], color] = stock;
        const factor = width / sx;
        if (factor > 0.4) items.push(box(model, label, [x + width / 2, top.y, z], [width, sy * factor, sz * factor], color));
      }
      x += width + 0.05;
    });
  };
  if (top.kind === 0) consoleModules(params).forEach(([x0, x1], index) => lay(groups[index % groups.length]!, x0, x1));
  else lay(racks, top.x0, top.x1);
  return items;
};
/**
 * Lot MEUBLES-6 (docs/134): the objects of a counter, one on each unit's worktop but the sink's,
 * cycling through the arrangement; on the L return they face the inside of the L.
 */
const onCounter = (stocks: readonly Stock[]) => (_size: Vec3, params: Readonly<Record<string, number>> = {}): DressingItem[] => {
  const y = counterTop(params);
  const items: DressingItem[] = [];
  const run = Math.max(1, Math.round(params.modules ?? 3));
  let k = 0;
  counterUnits(params).forEach((unit, index) => {
    if (unit.sink || items.length >= SHELVING_MAX_ITEMS) return;
    const [model, label, [sx, sy, sz], color] = stocks[k++ % stocks.length]!;
    const wing = index >= run;
    const [across, deep] = wing ? [unit.z1 - unit.z0, unit.x1 - unit.x0 - 0.03] : [unit.x1 - unit.x0, unit.z1 - unit.z0 - 0.03];
    const scale = Math.min(1, (0.8 * across) / sx, (0.7 * deep) / sz);
    const at: Vec3 = wing ? [(unit.x0 + unit.x1 - 0.03) / 2 + 0.015, y, (unit.z0 + unit.z1) / 2] : [(unit.x0 + unit.x1) / 2, y, (unit.z0 + 0.03 + unit.z1) / 2];
    items.push(box(model, label, at, [sx * scale, sy * scale, sz * scale], color, wing ? 3 : undefined));
  });
  return items;
};
const HEADSET: Stock = ['headset', 'Casque-micro d’opérateur', [0.2, 0.22, 0.1]];
const MUG: Stock = ['mug', 'Tasse', [0.11, 0.1, 0.09]];
const MONITOR: Stock = ['monitor', 'Écran', [0.5, 0.4, 0.2]];
const CARTON: Stock = ['cardboard-box', 'Carton', [0.4, 0.3, 0.3]];
const ARCHIVES: Stock = ['archive-boxes', 'Boîtes d’archives', [0.4, 0.4, 0.35]];
const BIN: Stock = ['parts-bin', 'Bac de pièces détachées', [0.5, 0.25, 0.35]];

/** Every dressing of the kit, by prefab key (`dressed-<furniture>`). */
export const dressings: Readonly<Record<string, Dressing>> = {
  'dressed-shelf': {
    label: 'Étagère garnie', base: 'shelf', baseLabel: 'Étagère', size: [1, 1.8, 0.4], color: '#7c8a6c',
    arrangement: 'Atelier',
    more: [{
      label: 'Bacs de pièces',
      items: ([w, h, d]) => [0, 1, 2].flatMap(i => [-1, 1].map(side =>
        box('parts-bin', 'Bac de pièces détachées', [side * 0.24 * w, 0.06 * h + i * 0.88 * h / 3 + 0.015 * h, 0], [Math.min(0.5, 0.42 * w), Math.min(0.25, 0.13 * h), Math.min(0.35, 0.85 * d)]))),
    }],
    items: ([w, h, d]) => {
      // Tops of the boards (shelf builder: four boards 3 % of the height thick, 6 % to 94 %).
      const top = (i: number) => 0.06 * h + i * 0.88 * h / 3 + 0.015 * h;
      // Objects of the kit always loaded: a room with this shelf downloads no decor lot.
      return [
        box('cargo-crate', 'Caisse', [-0.2 * w, top(0), 0], [0.28 * w, 0.15 * h, 0.65 * d]),
        box('toolbox', 'Caisse à outils', [-0.08 * w, top(1), 0], [0.4 * w, 0.13 * h, 0.5 * d], '#e2b13c'),
        box('cable-reel', 'Touret de câble', [0.06 * w, top(2), 0], [0.26 * w, 0.15 * h, 0.6 * d], '#4a3a2a'),
      ];
    },
  },
  'dressed-storage-rack': {
    label: 'Rayonnage garni de cartons', base: 'storage-rack', baseLabel: 'Rayonnage lourd', size: [1.8, 2, 0.6], color: '#2f6db3',
    arrangement: 'Cartons',
    more: [{
      label: 'Bacs de pièces',
      items: ([w, h, d]) => [0, 1, 2].flatMap(level => [-1, 1].map(side =>
        box('parts-bin', 'Bac de pièces détachées', [side * 0.22 * w, 0.04 * h + level * 0.31 * h + 0.025 * h, 0], [Math.min(0.5, 0.27 * w), Math.min(0.25, 0.13 * h), Math.min(0.35, 0.6 * d)]))),
    }, {
      label: 'Caisses et bidons',
      items: ([w, h, d]) => {
        const top = (level: number) => 0.04 * h + level * 0.31 * h + 0.025 * h;
        const crate = Math.min(0.45, 0.25 * w, 0.17 * h, 0.8 * d);
        return [
          box('cargo-crate', 'Caisse renforcée', [-0.25 * w, top(0), 0], [crate, crate, crate]),
          box('cargo-crate', 'Caisse renforcée', [0.22 * w, top(0), 0], [crate, crate, crate]),
          ...[-0.3, 0, 0.3].map(x => box('jerrycan', 'Jerrican', [x * w, top(1), 0], [Math.min(0.36, 0.2 * w), Math.min(0.46, 0.23 * h), Math.min(0.17, 0.4 * d)], '#c0392b')),
          box('archive-boxes', 'Boîtes d’archives', [-0.2 * w, top(2), 0], [Math.min(0.4, 0.22 * w), Math.min(0.4, 0.2 * h), Math.min(0.35, 0.6 * d)]),
          box('archive-boxes', 'Boîtes d’archives', [0.2 * w, top(2), 0], [Math.min(0.4, 0.22 * w), Math.min(0.4, 0.2 * h), Math.min(0.35, 0.6 * d)]),
        ];
      },
    }],
    items: ([w, h, d]) => [0, 1, 2].flatMap(level => [0, 1, 2].map(b =>
      box('cardboard-box', 'Carton', [(-0.3 + 0.3 * b) * w, 0.04 * h + level * 0.31 * h + 0.025 * h, 0], [0.26 * w, 0.17 * h, 0.75 * d]))),
  },
  'dressed-bookcase': {
    label: 'Bibliothèque garnie', base: 'bookcase', baseLabel: 'Bibliothèque', size: [0.9, 1.9, 0.35], color: '#6e5033',
    items: ([w, h, d]) => [0, 1, 2, 3].flatMap(i => {
      const top = 0.02 * h + i * 0.24 * h + 0.015 * h;
      const z = 0.05 * d;
      const left = i % 2 === 0;
      return [
        box('book-stack', 'Pile de livres', [(left ? -0.2 : 0.2) * w, top, z], [0.38 * w, 0.13 * h, 0.75 * d], ['#8c2f39', '#2a6f97', '#3d5a40', '#6d597a'][i]),
        box('file-stack', 'Pile de dossiers', [(left ? 0.22 : -0.22) * w, top, z], [0.34 * w, 0.08 * h, 0.75 * d], ['#c9a227', '#b56576', '#2a6f97', '#c9a227'][i]),
      ];
    }),
  },
  'dressed-dry-store-shelf': {
    label: 'Étagère de réserve garnie', base: 'dry-store-shelf', baseLabel: 'Étagère de réserve', size: [1.2, 1.8, 0.5], color: '#9aa3a8',
    items: ([w, h, d]) => {
      const top = (y: number) => (y + 0.015) * h;
      // Cartons and a drum: one merged lot with the furniture's (Complexe stays in its « PC modeste »
      // budget), and no reinforced crate (a level's « Caisse à pousser » keeps its model to itself in Meshs).
      return [
        box('cardboard-box', 'Carton de farine', [0, top(0.06), -0.02 * d], [0.7 * w, 0.2 * h, 0.8 * d]),
        box('cardboard-box', 'Carton', [-0.25 * w, top(0.34), -0.02 * d], [0.4 * w, 0.19 * h, 0.8 * d]),
        box('cardboard-box', 'Carton', [0.2 * w, top(0.34), -0.02 * d], [0.36 * w, 0.16 * h, 0.8 * d]),
        box('cardboard-box', 'Carton', [0, top(0.62), -0.02 * d], [0.5 * w, 0.22 * h, 0.8 * d]),
        box('barrel', 'Bidon d’huile', [-0.25 * w, top(0.9), 0], [Math.min(0.24, 0.3 * w, 0.6 * d), 0.085 * h, Math.min(0.24, 0.3 * w, 0.6 * d)], '#d9b42f'),
      ];
    },
  },
  'dressed-grow-shelf': {
    label: 'Étagère de culture garnie', base: 'grow-shelf', baseLabel: 'Étagère de culture à LED', size: [1.2, 1.8, 0.5], color: '#c9ced2',
    items: ([w, h, d]) => [0.05, 0.38, 0.71].flatMap(s => [-1, 1].map(side =>
      box('seedling-tray', 'Plaque de semis', [side * 0.24 * w, (s + 0.02) * h, 0], [0.44 * w, Math.min(0.12, 0.08 * h), 0.84 * d]))),
  },
  'dressed-potting-bench': {
    label: 'Établi de rempotage garni', base: 'potting-bench', baseLabel: 'Établi de rempotage', size: [1.4, 1.3, 0.6], color: '#8a6440',
    items: ([w, h, d]) => [
      box('soil-bags', 'Sacs de terreau', [-0.22 * w, 0.67 * h, 0.08 * d], [0.4 * w, 0.12 * h, 0.5 * d]),
      box('terracotta-pots', 'Pots en terre cuite', [0.25 * w, 0.67 * h, 0.1 * d], [0.3 * w, 0.2 * h, 0.5 * d]),
      box('watering-can', 'Arrosoir', [0.2 * w, 0.88 * h, -0.38 * d], [0.22 * w, 0.12 * h, 0.2 * d]),
      box('terracotta-pots', 'Pots en terre cuite', [-0.22 * w, 0.15 * h, 0], [0.3 * w, 0.3 * h, 0.6 * d]),
    ],
  },
  'dressed-harvest-cart': {
    label: 'Chariot de récolte garni', base: 'harvest-cart', baseLabel: 'Chariot de récolte', size: [0.6, 1, 1.2], color: '#2a6fb8',
    items: ([w, h, d]) => {
      // Platform top: casters 2r high, then a deck 4 % of the height (harvest cart builder).
      const caster = Math.min(0.05, 0.05 * h, 0.08 * Math.min(w, d));
      const deck = 2 * caster + 0.04 * h;
      return [-0.25, 0.25].map(z => box('harvest-crates', 'Caisses de récolte', [0, deck, z * d], [0.9 * w, 0.44 * h, 0.46 * d], '#2e7d4f'));
    },
  },
  'dressed-lab-bench': {
    label: 'Paillasse garnie', base: 'lab-bench', baseLabel: 'Paillasse de laboratoire', size: [1.8, 1.5, 0.75], color: '#d9dde0',
    arrangement: 'Chimie',
    more: [{
      label: 'Biologie',
      items: ([w, h, d]) => [
        box('centrifuge', 'Centrifugeuse', [-0.3 * w, 0.6 * h, -0.15 * d], [Math.min(0.45, 0.25 * w), Math.min(0.35, 0.23 * h), Math.min(0.5, 0.6 * d)]),
        box('microscope', 'Microscope', [0.05 * w, 0.6 * h, -0.2 * d], [0.22, Math.min(0.34, 0.22 * h), Math.min(0.28, 0.37 * d)]),
        box('petri-dishes', 'Boîtes de Petri', [0.25 * w, 0.6 * h, 0.15 * d], [0.12, 0.06, 0.12]),
        box('specimen-jars', 'Bocaux d’échantillons', [0.3 * w, 0.6 * h, -0.3 * d], [Math.min(0.4, 0.22 * w), Math.min(0.25, 0.16 * h), Math.min(0.15, 0.2 * d)]),
      ],
    }],
    items: ([w, h, d]) => [
      box('specimen-jars', 'Bocaux d’échantillons', [0.24 * w, 0.8 * h, -0.4 * d], [0.3 * w, Math.min(0.18, 0.12 * h), 0.14 * d]),
      box('beaker-rack', 'Portoir à béchers', [-0.27 * w, 0.6 * h, -0.4 * d], [0.22 * w, Math.min(0.2, 0.13 * h), 0.14 * d]),
      box('test-tube-rack', 'Portoir à tubes à essai', [0.05 * w, 0.6 * h, -0.38 * d], [Math.min(0.25, 0.14 * w), Math.min(0.14, 0.09 * h), Math.min(0.08, 0.12 * d)]),
      box('researcher-notebook', 'Carnet ouvert', [-0.2 * w, 0.6 * h, 0.15 * d], [Math.min(0.3, 0.17 * w), 0.02, Math.min(0.22, 0.3 * d)]),
    ],
  },
  'dressed-conference-table': {
    label: 'Table de conférence garnie', base: 'conference-table', baseLabel: 'Table de conférence', size: [2.4, 0.75, 1.1], color: '#8a6a4a',
    items: ([w, h, d]) => [
      box('desk-phone', 'Téléphone de conférence', [0, h, 0], [0.22, 0.1, 0.2], '#2c343a'),
      box('carafe-tray', 'Plateau carafe et verres', [0.3 * w, h, 0], [0.3, 0.25, 0.3]),
      ...([[-0.3, 0.3], [0.05, 0.32], [-0.1, -0.3]] as const).map(([x, z]) =>
        box('researcher-notebook', 'Bloc-notes', [x * w, h, z * d], [0.15, 0.015, 0.2])),
    ],
  },
  'dressed-prep-table': {
    label: 'Table de préparation garnie', base: 'prep-table', baseLabel: 'Table de préparation', size: [1.4, 1, 0.7], color: '#c3ccd1',
    items: ([w, h, d]) => [
      box('stockpot', 'Marmite', [0.28 * w, 0.85 * h, 0.05 * d], [Math.min(0.3, 0.2 * w), Math.min(0.3, 0.25 * h), Math.min(0.3, 0.4 * d)]),
      box('bread-crates', 'Caisses de pain', [-0.15 * w, 0.18 * h, 0], [0.45 * w, 0.4 * h, 0.7 * d]),
    ],
  },
  'dressed-nightstand': {
    label: 'Table de chevet garnie', base: 'nightstand', baseLabel: 'Table de chevet', size: [0.45, 0.42, 0.4], color: '#9a7650',
    items: ([w, h, d]) => [
      box('desk-lamp', 'Lampe de chevet', [-0.25 * w, h, -0.1 * d], [Math.min(0.16, 0.4 * w), 0.24, Math.min(0.16, 0.4 * d)], '#e8e1cf'),
      box('book-stack', 'Livre', [0.21 * w, h, -0.1 * d], [0.4 * w, 0.05, 0.5 * d], '#3e5d82'),
      box('mug', 'Verre d’eau', [0.3 * w, h, 0.32 * d], [0.07, 0.08, 0.06], '#8cc4dc'),
    ],
  },
  'dressed-dresser': {
    label: 'Commode garnie', base: 'dresser', baseLabel: 'Commode', size: [1, 0.72, 0.5], color: '#b08a5c',
    items: ([w, h, d]) => [
      box('alarm-clock', 'Réveil', [-0.28 * w, h, -0.22 * d], [0.12, 0.14, 0.06]),
      box('instant-photo', 'Photo', [-0.05 * w, h, -0.05 * d], [0.088, 0.006, 0.107]),
      box('book-stack', 'Livres', [0.22 * w, h, -0.05 * d], [0.24 * w, 0.08, 0.5 * d], '#9a9fa3'),
    ],
  },
  // Lot HABILLAGE-2.
  'dressed-detergent-shelf': {
    label: 'Étagère à lessive garnie', base: 'detergent-shelf', baseLabel: 'Étagère à produits de lessive', size: [0.9, 1.6, 0.4], color: '#a9b3b8',
    items: ([w, h, d]) => {
      const top = (y: number) => (y + 0.02) * h;
      return [
        box('jerrycan', 'Bidon de lessive', [-0.28 * w, top(0.04), 0], [0.2 * w, 0.2 * h, 0.4 * d], '#2a6fb8'),
        box('jerrycan', 'Bidon de lessive', [-0.04 * w, top(0.04), 0.05 * d], [0.2 * w, 0.2 * h, 0.4 * d], '#e8742a'),
        box('cardboard-box', 'Baril de poudre', [0.3 * w, top(0.04), -0.05 * d], [0.26 * w, 0.17 * h, 0.55 * d]),
        box('cardboard-box', 'Boîte de lessive', [-0.3 * w, top(0.34), -0.05 * d], [0.2 * w, 0.18 * h, 0.5 * d]),
        box('cardboard-box', 'Boîte de lessive', [-0.06 * w, top(0.34), -0.05 * d], [0.2 * w, 0.18 * h, 0.5 * d]),
        box('jerrycan', 'Assouplissant', [0.3 * w, top(0.34), 0], [0.16 * w, 0.14 * h, 0.35 * d], '#c94d8a'),
        box('folded-linen', 'Chiffons pliés', [-0.2 * w, top(0.64), 0], [0.4 * w, 0.14 * h, 0.7 * d], '#5f8fb8'),
      ];
    },
  },
  'dressed-cleaning-cart': {
    label: 'Chariot de ménage garni', base: 'cleaning-cart', baseLabel: 'Chariot de ménage', size: [0.9, 1, 0.5], color: '#2a6f97',
    items: ([w, h, d]) => [
      box('jerrycan', 'Bidon de détergent', [0.2 * w, 0.15 * h, 0], [0.2 * w, 0.3 * h, 0.34 * d], '#2a6fb8'),
      box('pill-bottles', 'Flacons de produit', [0.08 * w, 0.66 * h, 0.1 * d], [0.12 * w, 0.18 * h, 0.16 * d], '#2a6fb8'),
      box('pill-bottles', 'Flacons de produit', [0.28 * w, 0.66 * h, 0.1 * d], [0.12 * w, 0.18 * h, 0.16 * d], '#3f8f4a'),
    ],
  },
  'dressed-treatment-cart': {
    label: 'Chariot de soins garni', base: 'treatment-cart', baseLabel: 'Chariot de soins', size: [0.65, 1, 0.48], color: '#5a8fb0',
    items: ([w, h, d]) => [
      box('cardboard-box', 'Boîte de gants', [-0.25 * w, 0.91 * h, -0.175 * d], [0.3 * w, 0.06 * h, 0.25 * d]),
      box('stethoscope', 'Stéthoscope', [0.15 * w, 0.91 * h, -0.15 * d], [Math.min(0.22, 0.4 * w), 0.03, Math.min(0.18, 0.4 * d)]),
      box('pill-bottles', 'Flacons de médicaments', [0.2 * w, 0.91 * h, 0.25 * d], [0.16, 0.11, 0.07]),
    ],
  },
  'dressed-plant-trolley': {
    label: 'Chariot à plantes garni', base: 'plant-trolley', baseLabel: 'Chariot à plantes', size: [0.56, 1.8, 1.3], color: '#a9b3b8',
    items: ([w, h, d]) => {
      // Levels (plant trolley builder): deck over the casters, then two wire shelves.
      const caster = Math.min(0.05, 0.03 * h, 0.08 * Math.min(w, d));
      const deck = 2 * caster / h + 0.025;
      const levels: [number, number, number[]][] = [[deck, 0.4, [-0.25, 0.25]], [0.412, 0.68, [-0.25, 0.25]], [0.692, 1, [0]]];
      return levels.flatMap(([from, to, zs], k) => [-1, 1].flatMap(sx => zs.map(z => {
        const size = Math.min(0.26, 0.42 * w, 0.4 * d);
        return box(k === 1 && sx > 0 ? 'plant-cactus' : 'plant', 'Plante en pot', [sx * 0.22 * w, from * h, z * d], [size, Math.min(0.45, 0.85 * (to - from) * h), size]);
      })));
    },
  },
  'dressed-tray-return': {
    label: 'Chariot de débarrassage garni', base: 'tray-return', baseLabel: 'Chariot de débarrassage', size: [0.7, 1.6, 0.6], color: '#c3ccd1',
    items: ([w, h, d]) => {
      const caster = Math.min(0.04, 0.08 * Math.min(w, d), 0.03 * h);
      const yb = 2 * caster / h;
      const span = 0.97 - yb - 0.03;
      return [0, 2, 4, 6].map(i => box('meal-tray', 'Plateau-repas', [0, (yb + 0.03 + span * (i + 0.5) / 8) * h, 0], [0.86 * w, Math.min(0.08, 0.5 * span * h / 8), 0.94 * d]));
    },
  },
  'dressed-changing-bench': {
    label: 'Banc de vestiaire garni', base: 'changing-bench', baseLabel: 'Banc de vestiaire à patères', size: [1.2, 1.8, 0.45], color: '#c9ced2',
    items: ([w, h, d]) => [
      box('backpack', 'Sac à dos', [0.3 * w, 0.26 * h, 0.1 * d], [Math.min(0.32, 0.27 * w), Math.min(0.42, 0.25 * h), Math.min(0.2, 0.45 * d)]),
      box('folded-linen', 'Serviettes pliées', [-0.25 * w, 0.97 * h, -0.2 * d], [0.33 * w, Math.min(0.15, 0.08 * h), 0.55 * d]),
    ],
  },
  'dressed-laundry-sink': {
    label: 'Bac à laver garni', base: 'laundry-sink', baseLabel: 'Bac à laver', size: [0.7, 0.9, 0.6], color: '#a9b3b8',
    items: ([w, h, d]) => [
      box('jerrycan', 'Bidon de lessive', [0.15 * w, 0.18 * h, 0], [0.3 * w, 0.3 * h, 0.3 * d], '#2a6fb8'),
      box('folded-linen', 'Linge plié', [-0.24 * w, 0.18 * h, 0], [0.28 * w, Math.min(0.08, 0.1 * h), 0.55 * d], '#e8eef0'),
    ],
  },
  'dressed-ebb-flow-table': {
    label: 'Table à marée garnie', base: 'ebb-flow-table', baseLabel: 'Table à marée', size: [1.6, 0.72, 1], color: '#2c343a',
    items: ([w, h, d]) => [-0.3, 0, 0.3].flatMap(x => [-0.22, 0.22].map(z => {
      const size = Math.min(0.18, 0.12 * w, 0.2 * d);
      return box('plant', 'Plante en pot', [x * w, 0.925 * h, z * d], [size, Math.min(0.3, 0.4 * h), size]);
    })),
  },
  // ASSETS-3 (docs/116): furniture already bare, dressed with objects of the kit an author used to
  // place one by one (the front of each piece of furniture is +z, where the person stands).
  'dressed-desk': {
    label: 'Bureau garni', base: 'desk', baseLabel: 'Bureau à caisson', size: [1.4, 0.75, 0.7], color: '#c8b08a',
    arrangement: 'Administratif',
    more: [{
      label: 'Informatique',
      items: ([w, h, d]) => [
        box('monitor', 'Écran', [-0.2 * w, h, -0.22 * d], [Math.min(0.5, 0.32 * w), Math.min(0.4, 0.55 * h), Math.min(0.2, 0.28 * d)]),
        box('monitor', 'Écran', [0.15 * w, h, -0.22 * d], [Math.min(0.5, 0.32 * w), Math.min(0.4, 0.55 * h), Math.min(0.2, 0.28 * d)]),
        box('computer-tower', 'Unité centrale', [0.42 * w, h, 0], [Math.min(0.2, 0.13 * w), Math.min(0.45, 0.6 * h), Math.min(0.45, 0.64 * d)]),
        box('headset', 'Casque-micro d’opérateur', [-0.35 * w, h, 0.2 * d], [0.2, 0.22, 0.1]),
        box('mug', 'Tasse', [0.28 * w, h, 0.25 * d], [0.11, 0.1, 0.09]),
        ...desktop([-0.02 * w, h, 0.12 * d], w),
      ],
    }, {
      label: 'Chercheur',
      items: ([w, h, d]) => [
        box('book-stack', 'Pile de livres', [-0.32 * w, h, -0.15 * d], [Math.min(0.3, 0.21 * w), Math.min(0.26, 0.35 * h), Math.min(0.22, 0.31 * d)], '#8c2f39'),
        box('desk-globe', 'Globe terrestre', [0.35 * w, h, -0.2 * d], [Math.min(0.3, 0.21 * w), Math.min(0.45, 0.6 * h), Math.min(0.3, 0.43 * d)]),
        box('researcher-notebook', 'Carnet ouvert', [0, h, 0.15 * d], [Math.min(0.22, 0.16 * w), 0.02, Math.min(0.16, 0.23 * d)]),
        box('instant-photo', 'Photo instantanée', [-0.12 * w, h, 0.25 * d], [0.088, 0.006, 0.107]),
        box('desk-lamp', 'Lampe de bureau', [0.05 * w, h, -0.3 * d], [Math.min(0.2, 0.14 * w), Math.min(0.4, 0.55 * h), Math.min(0.2, 0.28 * d)]),
      ],
    }],
    items: ([w, h, d]) => [
      box('monitor', 'Écran', [-0.05 * w, h, -0.22 * d], [Math.min(0.5, 0.36 * w), Math.min(0.4, 0.55 * h), Math.min(0.2, 0.28 * d)]),
      box('desk-lamp', 'Lampe de bureau', [-0.4 * w, h, -0.25 * d], [Math.min(0.2, 0.14 * w), Math.min(0.4, 0.55 * h), Math.min(0.2, 0.28 * d)]),
      box('desk-phone', 'Téléphone de bureau', [0.3 * w, h, -0.2 * d], [Math.min(0.22, 0.15 * w), 0.1, Math.min(0.2, 0.28 * d)]),
      box('file-stack', 'Pile de dossiers', [0.3 * w, h, 0.2 * d], [Math.min(0.32, 0.22 * w), Math.min(0.18, 0.24 * h), Math.min(0.25, 0.35 * d)]),
      box('mug', 'Tasse', [-0.38 * w, h, 0.25 * d], [0.11, 0.1, 0.09]),
      ...desktop([-0.05 * w, h, 0.1 * d], w),
    ],
  },
  'dressed-workbench': {
    label: 'Établi garni', base: 'workbench', baseLabel: 'Établi', size: [1.2, 0.9, 0.6], color: '#8a6440',
    arrangement: 'Mécanique',
    more: [{
      label: 'Électronique',
      items: ([w, h, d]) => [
        box('soldering-station', 'Station de soudage', [-0.3 * w, h, -0.1 * d], [Math.min(0.25, 0.21 * w), 0.12, Math.min(0.18, 0.3 * d)]),
        box('circuit-card', 'Carte électronique', [0, h, 0.2 * d], [0.16, 0.012, 0.1]),
        box('circuit-card', 'Carte électronique', [0.12 * w, h, 0.25 * d], [0.16, 0.012, 0.1], '#1f6f43'),
        box('power-strip', 'Multiprise', [0.15 * w, h, -0.3 * d], [Math.min(0.35, 0.29 * w), 0.04, 0.07]),
        box('desk-lamp', 'Lampe de bureau', [0.4 * w, h, -0.2 * d], [0.2, Math.min(0.4, 0.45 * h), 0.2]),
      ],
    }, {
      label: 'Réparation de robot',
      items: ([w, h, d]) => [
        box('robot-head', 'Tête de robot démontée', [-0.3 * w, h, 0], [Math.min(0.3, 0.25 * w), 0.28, Math.min(0.3, 0.5 * d)]),
        box('spare-track', 'Chenille de rechange', [0.05 * w, h, 0.05 * d], [0.12, 0.08, Math.min(0.4, 0.66 * d)]),
        box('servo-motor', 'Servomoteur', [0.22 * w, h, 0.25 * d], [0.07, 0.055, 0.04]),
        box('battery-pack', 'Pack batterie de robot', [0.32 * w, h, -0.25 * d], [Math.min(0.3, 0.25 * w), 0.15, Math.min(0.2, 0.33 * d)]),
        box('servo-motor', 'Servomoteur', [0.3 * w, h, 0.1 * d], [0.07, 0.055, 0.04]),
      ],
    }, {
      label: 'Poste de soudure',
      // A station: the bench, its cart of bottles on the right, a gas bottle and an extinguisher on the left.
      items: ([w, h, d]) => [
        box('bench-vise', 'Étau', [-0.3 * w, h, 0.25 * d], [Math.min(0.22, 0.18 * w), Math.min(0.18, 0.2 * h), Math.min(0.3, 0.5 * d)]),
        box('hammer', 'Marteau', [0.1 * w, h, 0.1 * d], [Math.min(0.3, 0.25 * w), 0.035, Math.min(0.11, 0.18 * d)]),
        box('pipe-flange', 'Bride de conduite', [0.3 * w, h, -0.15 * d], [0.2, 0.36, Math.min(0.36, 0.6 * d)]),
        beside('welding-cart', 'Chariot de soudure', [w / 2 + 0.3, 0], [0.5, 1.1, 0.6]),
        beside('gas-bottle', 'Bouteille de gaz', [-w / 2 - 0.2, -0.1 * d], [0.3, 0.6, 0.3]),
        beside('fire-extinguisher', 'Extincteur', [-w / 2 - 0.15, 0.3 * d], [0.18, 0.55, 0.16]),
      ],
    }],
    items: ([w, h, d]) => [
      box('bench-vise', 'Étau', [-0.38 * w, h, 0.25 * d], [Math.min(0.22, 0.18 * w), Math.min(0.18, 0.2 * h), Math.min(0.3, 0.5 * d)]),
      box('toolbox', 'Caisse à outils', [0.25 * w, h, -0.25 * d], [Math.min(0.4, 0.33 * w), Math.min(0.25, 0.28 * h), Math.min(0.2, 0.33 * d)]),
      box('hammer', 'Marteau', [-0.05 * w, h, 0.15 * d], [Math.min(0.3, 0.25 * w), 0.035, Math.min(0.11, 0.18 * d)]),
      box('adjustable-wrench', 'Clé à molette', [0.3 * w, h, 0.2 * d], [Math.min(0.25, 0.2 * w), 0.02, Math.min(0.07, 0.12 * d)]),
      box('screwdriver', 'Tournevis', [-0.1 * w, h, -0.2 * d], [Math.min(0.2, 0.17 * w), 0.025, 0.025]),
    ],
  },
  'dressed-kitchen-counter': {
    label: 'Plan de cuisine garni', base: 'kitchen-counter', baseLabel: 'Plan de travail', size: [1.2, 0.9, 0.6], color: '#9fb0b8',
    // The sink is on the right (x 0.06 to 0.42 of the width): everything stays clear of it.
    items: ([w, h, d]) => [
      box('coffee-machine', 'Machine à café', [-0.4 * w, h, -0.15 * d], [Math.min(0.25, 0.2 * w), Math.min(0.35, 0.39 * h), Math.min(0.3, 0.5 * d)]),
      box('thermos', 'Thermos', [-0.18 * w, h, -0.25 * d], [0.09, Math.min(0.3, 0.33 * h), 0.09]),
      box('mug', 'Tasse', [-0.18 * w, h, 0.15 * d], [0.11, 0.1, 0.09]),
      box('mug', 'Tasse', [0.42 * w, h, 0.1 * d], [0.11, 0.1, 0.09], '#c0392b'),
    ],
  },
  'dressed-coffee-table': {
    label: 'Table basse garnie', base: 'coffee-table', baseLabel: 'Table basse', size: [1, 0.42, 0.55], color: '#6e5033',
    items: ([w, h, d]) => [
      box('book-stack', 'Pile de livres', [-0.28 * w, h, -0.1 * d], [Math.min(0.26, 0.26 * w), 0.12, Math.min(0.2, 0.36 * d)]),
      box('playing-cards', 'Jeu de cartes étalé', [0.12 * w, h, 0.05 * d], [Math.min(0.36, 0.36 * w), 0.012, Math.min(0.16, 0.29 * d)]),
      box('mug', 'Tasse', [0.38 * w, h, -0.2 * d], [0.11, 0.1, 0.09]),
    ],
  },
  'dressed-canteen-table': {
    label: 'Table de cantine garnie', base: 'canteen-table', baseLabel: 'Table de cantine à bancs', size: [1.8, 0.75, 1.4], color: '#e8d9a8',
    // The top spans the middle half of the depth; the benches are on either side.
    items: ([w, h, d]) => [
      box('meal-tray', 'Plateau-repas', [-0.25 * w, h, -0.1 * d], [Math.min(0.45, 0.25 * w), 0.08, Math.min(0.35, 0.25 * d)]),
      box('meal-tray', 'Plateau-repas', [0.22 * w, h, 0.1 * d], [Math.min(0.45, 0.25 * w), 0.08, Math.min(0.35, 0.25 * d)], undefined, 2),
      box('mug', 'Tasse', [0, h, 0], [0.11, 0.1, 0.09]),
    ],
  },
  'dressed-reception-counter': {
    label: 'Comptoir d’accueil garni', base: 'reception-counter', baseLabel: 'Comptoir d’accueil', size: [1.6, 1.1, 0.7], color: '#7a5c3e',
    // On the staff's desk behind the ledge (back half, 70 % of the height), turned to the staff.
    items: ([w, h, d]) => [
      box('monitor', 'Écran', [0.2 * w, 0.7 * h, -0.15 * d], [Math.min(0.5, 0.31 * w), Math.min(0.4, 0.36 * h), Math.min(0.2, 0.28 * d)], undefined, 2),
      box('desk-phone', 'Téléphone de bureau', [-0.4 * w, 0.7 * h, -0.25 * d], [Math.min(0.22, 0.14 * w), 0.1, Math.min(0.2, 0.28 * d)], undefined, 2),
      box('mug', 'Tasse', [-0.05 * w, 0.7 * h, -0.4 * d], [0.11, 0.1, 0.09]),
      ...desktop([0.2 * w, 0.7 * h, -0.38 * d], w, 2),
    ],
  },
  // Outil Déco (greg 2026-12-21, « couvrir tous les besoins industriels »): more bare furniture of
  // the kit, each with several arrangements.
  'dressed-pallet': {
    label: 'Palette chargée', base: 'pallet', baseLabel: 'Palette', size: [1.2, 0.15, 0.8], color: '#b08a5c', arrangement: 'Cartons',
    items: ([w, h, d]) => [
      box('stacked-boxes', 'Pile de cartons', [-0.15 * w, h, 0], [Math.min(0.8, 0.66 * w), 0.9, Math.min(0.6, 0.75 * d)]),
      box('cardboard-box', 'Carton', [0.33 * w, h, 0.1 * d], [Math.min(0.4, 0.28 * w), 0.3, Math.min(0.3, 0.4 * d)]),
    ],
    more: [{
      label: 'Caisses',
      items: ([w, h, d]) => {
        const crate = Math.min(0.45, 0.38 * w, 0.56 * d);
        return [
          box('cargo-crate', 'Caisse renforcée', [-0.24 * w, h, 0], [crate, crate, crate]),
          box('cargo-crate', 'Caisse renforcée', [0.24 * w, h, 0], [crate, crate, crate]),
          box('robot-crate', 'Caisse d’expédition de robot', [-0.05 * w, h + crate, 0], [0.9 * crate, 0.75 * crate, 0.9 * crate]),
        ];
      },
    }, {
      label: 'Fûts',
      items: ([w, h, d]) => [-1, 1].flatMap(x => [-1, 1].map(z =>
        box('barrel', 'Fût', [x * 0.25 * w, h, z * 0.25 * d], [Math.min(0.38, 0.32 * w), 0.6, Math.min(0.38, 0.47 * d)], ['#2a6f97', '#c0392b'][(x + z + 2) / 2 % 2]))),
    }, {
      label: 'Bidons',
      items: ([w, h, d]) => [-0.33, 0, 0.33].flatMap(x => [-1, 1].map(z =>
        box('jerrycan', 'Jerrican', [x * w, h, z * 0.22 * d], [Math.min(0.36, 0.3 * w), 0.46, Math.min(0.17, 0.25 * d)], z < 0 ? '#c0392b' : '#3d5a40'))),
    }],
  },
  'dressed-table': {
    label: 'Table d’atelier garnie', base: 'table', baseLabel: 'Table', size: [1.2, 0.75, 0.7], color: '#8a6a4a', arrangement: 'Atelier',
    items: ([w, h, d]) => [
      box('parts-bin', 'Bac de pièces détachées', [-0.25 * w, h, 0], [Math.min(0.5, 0.4 * w), 0.25, Math.min(0.35, 0.5 * d)]),
      box('toolbox', 'Caisse à outils', [0.25 * w, h, -0.15 * d], [Math.min(0.4, 0.33 * w), 0.25, Math.min(0.2, 0.28 * d)], '#c0392b'),
      box('hammer', 'Marteau', [0.2 * w, h, 0.2 * d], [Math.min(0.3, 0.25 * w), 0.035, 0.11]),
      box('screwdriver', 'Tournevis', [0, h, -0.25 * d], [Math.min(0.2, 0.17 * w), 0.025, 0.025]),
    ],
    more: [{
      label: 'Électronique',
      items: ([w, h, d]) => [
        box('monitor', 'Écran', [-0.2 * w, h, -0.25 * d], [Math.min(0.5, 0.4 * w), 0.4, Math.min(0.2, 0.28 * d)]),
        box('soldering-station', 'Station de soudage', [0.3 * w, h, -0.2 * d], [Math.min(0.25, 0.2 * w), 0.12, Math.min(0.18, 0.26 * d)]),
        box('circuit-card', 'Carte électronique', [0.1 * w, h, 0.2 * d], [0.16, 0.012, 0.1]),
        box('screwdriver', 'Tournevis', [-0.25 * w, h, 0.25 * d], [Math.min(0.2, 0.17 * w), 0.025, 0.025]),
        ...desktop([-0.2 * w, h, 0.05 * d], w),
      ],
    }, {
      label: 'Pause',
      items: ([w, h, d]) => [
        box('boombox', 'Radio-cassette portable', [-0.25 * w, h, -0.25 * d], [Math.min(0.5, 0.4 * w), 0.25, 0.14]),
        box('thermos', 'Thermos', [0.05 * w, h, -0.25 * d], [0.09, 0.3, 0.09]),
        box('meal-tray', 'Plateau-repas abandonné', [0.3 * w, h, 0.15 * d], [Math.min(0.45, 0.37 * w), 0.08, Math.min(0.35, 0.5 * d)]),
        box('playing-cards', 'Jeu de cartes étalé', [-0.15 * w, h, 0.22 * d], [Math.min(0.4, 0.33 * w), 0.012, Math.min(0.18, 0.26 * d)]),
      ],
    }],
  },
  'dressed-chemical-cabinet': {
    label: 'Armoire à produits garnie', base: 'chemical-cabinet', baseLabel: 'Armoire à produits inflammables', size: [0.6, 1, 0.5], color: '#e2b13c',
    items: ([w, h, d]) => [
      box('jerrycan', 'Jerrican', [-0.2 * w, h, 0], [Math.min(0.36, 0.45 * w), 0.46, Math.min(0.17, 0.34 * d)], '#c0392b'),
      box('jerrycan', 'Jerrican', [0.25 * w, h, 0.1 * d], [Math.min(0.36, 0.45 * w), 0.46, Math.min(0.17, 0.34 * d)], '#3d5a40', 1),
      beside('fire-extinguisher', 'Extincteur', [w / 2 + 0.13, 0.1 * d], [0.18, 0.55, 0.16]),
    ],
  },
  'dressed-locker': {
    label: 'Casier garni', base: 'locker', baseLabel: 'Casier', size: [0.6, 1.8, 0.45], color: '#5a7d8c',
    items: ([w, h, d]) => [
      box('cardboard-box', 'Carton', [-0.1 * w, h, 0], [Math.min(0.4, 0.66 * w), 0.3, Math.min(0.3, 0.66 * d)]),
      box('backpack', 'Sac à dos', [0.2 * w, h, 0.05 * d], [Math.min(0.32, 0.5 * w), 0.45, Math.min(0.2, 0.44 * d)]),
    ],
  },
  'dressed-tambour-cabinet': {
    label: 'Armoire à rideau garnie', base: 'tambour-cabinet', baseLabel: 'Armoire à rideau', size: [1, 1, 0.45], color: '#9aa3a8', arrangement: 'Bureau',
    items: ([w, h, d]) => [
      box('archive-boxes', 'Boîtes d’archives', [-0.25 * w, h, 0], [Math.min(0.4, 0.4 * w), 0.4, Math.min(0.35, 0.78 * d)]),
      box('fax-machine', 'Télécopieur', [0.22 * w, h, 0], [Math.min(0.36, 0.36 * w), 0.14, Math.min(0.32, 0.7 * d)]),
    ],
    more: [{
      label: 'Atelier',
      items: ([w, h, d]) => [
        box('toolbox', 'Caisse à outils', [-0.22 * w, h, 0], [Math.min(0.4, 0.4 * w), 0.25, Math.min(0.2, 0.44 * d)], '#e2b13c'),
        box('cable-reel', 'Touret de câble', [0.25 * w, h, 0], [Math.min(0.36, 0.36 * w), 0.6, Math.min(0.6, 0.9 * d)], '#4a3a2a'),
      ],
    }],
  },
  // Outil Déco (greg 2026-12-21 11 h 39, « plus de meubles, adaptés au contexte de la pièce »).
  'dressed-site-map-table': {
    label: 'Table à plans garnie', base: 'site-map-table', baseLabel: 'Table à plans du site', size: [1.4, 0.95, 1], color: '#6b5a45',
    items: ([w, h, d]) => [
      box('researcher-notebook', 'Carnet ouvert', [-0.3 * w, h, 0.3 * d], [0.22, 0.02, 0.16]),
      box('instant-photo', 'Photo instantanée', [0.1 * w, h, 0.05 * d], [0.088, 0.006, 0.107]),
      box('instant-photo', 'Photo instantanée', [0.18 * w, h, -0.1 * d], [0.088, 0.006, 0.107]),
      box('desk-lamp', 'Lampe de bureau', [0.4 * w, h, -0.35 * d], [0.2, 0.4, 0.2]),
      box('mug', 'Tasse', [-0.4 * w, h, -0.35 * d], [0.11, 0.1, 0.09]),
    ],
  },
  'dressed-optical-table': {
    label: 'Table optique garnie', base: 'optical-table', baseLabel: 'Table optique', size: [1.4, 0.8, 0.9], color: '#2c343a',
    items: ([w, h, d]) => [
      box('microscope', 'Microscope', [-0.3 * w, h, -0.2 * d], [0.22, 0.34, 0.28]),
      box('precision-balance', 'Balance de précision', [0, h, -0.25 * d], [0.2, 0.06, 0.26]),
      box('researcher-notebook', 'Carnet ouvert', [0.25 * w, h, 0.2 * d], [0.22, 0.02, 0.16]),
      box('petri-dishes', 'Boîtes de Petri', [-0.05 * w, h, 0.25 * d], [0.12, 0.06, 0.12]),
      box('desk-lamp', 'Lampe de bureau', [0.4 * w, h, -0.3 * d], [0.2, 0.4, 0.2]),
    ],
  },
  'dressed-card-catalog': {
    label: 'Meuble à fiches garni', base: 'card-catalog', baseLabel: 'Meuble à fiches', size: [0.8, 1.1, 0.5], color: '#8a6440',
    items: ([w, h, d]) => [
      box('file-stack', 'Pile de dossiers', [-0.2 * w, h, 0], [Math.min(0.32, 0.4 * w), 0.18, Math.min(0.25, 0.5 * d)], '#c9a227'),
      box('rubber-stamp', 'Tampon et encreur', [0.15 * w, h, 0.2 * d], [0.12, 0.1, 0.08]),
      box('desk-lamp', 'Lampe de bureau', [0.3 * w, h, -0.15 * d], [0.2, 0.4, 0.2]),
    ],
  },
  'dressed-office-safe': {
    label: 'Coffre-fort garni', base: 'office-safe', baseLabel: 'Coffre-fort', size: [0.55, 0.75, 0.55], color: '#5a6066',
    items: ([w, h, d]) => [
      box('file-stack', 'Pile de dossiers', [-0.1 * w, h, 0], [Math.min(0.32, 0.58 * w), 0.18, Math.min(0.25, 0.45 * d)], '#b56576'),
      box('alarm-clock', 'Réveil mécanique', [0.25 * w, h, 0.25 * d], [0.12, 0.14, 0.06]),
    ],
  },
  'dressed-binder-shelf': {
    label: 'Étagère de classeurs garnie', base: 'binder-shelf', baseLabel: 'Étagère de classeurs', size: [1, 1.2, 0.35], color: '#9aa3a8',
    items: ([w, h, d]) => [
      box('archive-boxes', 'Boîtes d’archives', [-0.25 * w, h, 0], [Math.min(0.4, 0.4 * w), 0.4, Math.min(0.35, 0.95 * d)]),
      box('archive-boxes', 'Boîtes d’archives', [0.2 * w, h, 0], [Math.min(0.4, 0.4 * w), 0.4, Math.min(0.35, 0.95 * d)]),
    ],
  },
  'dressed-mobile-shelving': {
    label: 'Rayonnages d’archives garnis', base: 'mobile-shelving', baseLabel: 'Rayonnages mobiles d’archives', size: [1.8, 2, 1.2], color: '#9aa3a8',
    items: ([w, h, d]) => [-0.3, 0, 0.3].map((x, i) =>
      box('archive-boxes', 'Boîtes d’archives', [x * w, h, (i - 1) * 0.15 * d], [Math.min(0.4, 0.22 * w), 0.4, Math.min(0.35, 0.3 * d)])),
  },
  'dressed-wardrobe': {
    label: 'Armoire penderie garnie', base: 'wardrobe', baseLabel: 'Armoire penderie', size: [1, 2, 0.6], color: '#b08a5c',
    items: ([w, h, d]) => [
      box('cardboard-box', 'Carton', [-0.2 * w, h, 0], [Math.min(0.4, 0.4 * w), 0.3, Math.min(0.3, 0.5 * d)]),
      box('cardboard-box', 'Carton', [0.25 * w, h, 0.05 * d], [Math.min(0.4, 0.36 * w), 0.25, Math.min(0.3, 0.5 * d)]),
      beside('laundry-hamper', 'Panier à linge', [w / 2 + 0.25, 0.1 * d], [0.45, 0.6, 0.35]),
    ],
  },
  'dressed-seed-cabinet': {
    label: 'Meuble à graines garni', base: 'seed-cabinet', baseLabel: 'Meuble à graines', size: [0.8, 1, 0.4], color: '#8a6440',
    items: ([w, h, d]) => [
      box('watering-can', 'Arrosoir', [-0.2 * w, h, 0], [Math.min(0.45, 0.5 * w), 0.3, Math.min(0.18, 0.45 * d)], '#3d5a40'),
      box('microgreens-trays', 'Plateaux de micro-pousses', [0.2 * w, h, 0], [Math.min(0.55, 0.45 * w), 0.3, Math.min(0.3, 0.75 * d)]),
    ],
  },
  'dressed-shoe-rack': {
    label: 'Meuble à chaussures garni', base: 'shoe-rack', baseLabel: 'Meuble à chaussures', size: [0.8, 0.55, 0.3], color: '#c9ced2',
    items: ([w, h, d]) => [
      box('backpack', 'Sac à dos', [-0.2 * w, h, 0], [Math.min(0.32, 0.4 * w), 0.45, Math.min(0.2, 0.66 * d)], '#2a6f97'),
      box('headset', 'Casque-micro d’opérateur', [0.25 * w, h, 0], [0.2, 0.22, Math.min(0.1, 0.33 * d)]),
    ],
  },
  'dressed-battery-rack': {
    label: 'Rack de batteries garni', base: 'battery-rack', baseLabel: 'Rack de batteries', size: [0.8, 0.45, 0.4], color: '#2c343a',
    items: ([w, h, d]) => [
      box('battery-pack', 'Pack batterie de robot', [-0.2 * w, h, 0], [Math.min(0.3, 0.37 * w), 0.15, Math.min(0.2, 0.5 * d)]),
      box('battery-pack', 'Pack batterie de robot', [0.2 * w, h, 0.05 * d], [Math.min(0.3, 0.37 * w), 0.15, Math.min(0.2, 0.5 * d)]),
      box('power-strip', 'Multiprise', [0, h, -0.35 * d], [Math.min(0.35, 0.44 * w), 0.04, 0.07]),
    ],
  },
  'dressed-server-rack': {
    label: 'Baie serveur garnie', base: 'server-rack', baseLabel: 'Baie serveur', size: [0.6, 2, 0.7], color: '#2c343a',
    items: ([w, h, d]) => [
      box('cardboard-box', 'Carton', [0, h, 0.05 * d], [Math.min(0.4, 0.66 * w), 0.3, Math.min(0.3, 0.43 * d)]),
      box('computer-tower', 'Unité centrale', [0.1 * w, h, -0.25 * d], [0.2, 0.45, Math.min(0.45, 0.3 * d)]),
      beside('fire-extinguisher', 'Extincteur', [w / 2 + 0.13, 0.3 * d], [0.18, 0.55, 0.16]),
    ],
  },
  'dressed-robot-lockers': {
    label: 'Casiers de robots garnis', base: 'robot-lockers', baseLabel: 'Casiers de robots', size: [1.2, 1, 0.5], color: '#5a7d8c',
    items: ([w, h, d]) => [
      box('robot-head', 'Tête de robot démontée', [-0.3 * w, h, 0], [Math.min(0.3, 0.25 * w), 0.28, Math.min(0.3, 0.6 * d)]),
      box('battery-pack', 'Pack batterie de robot', [0.05 * w, h, 0.1 * d], [Math.min(0.3, 0.25 * w), 0.15, Math.min(0.2, 0.4 * d)]),
      box('spare-track', 'Chenille de rechange', [0.35 * w, h, 0], [0.12, 0.08, Math.min(0.4, 0.8 * d)]),
    ],
  },
  'dressed-sink-counter': {
    label: 'Meuble vasque garni', base: 'sink-counter', baseLabel: 'Meuble vasque double', size: [1.4, 0.95, 0.55], color: '#d9dde0',
    items: ([w, h, d]) => [
      box('soap-dispenser', 'Distributeur de savon', [-0.25 * w, h, -0.4 * d], [0.12, 0.2, 0.1]),
      box('soap-dispenser', 'Distributeur de savon', [0.25 * w, h, -0.4 * d], [0.12, 0.2, 0.1]),
      box('mug', 'Gobelet', [0, h, -0.38 * d], [0.11, 0.1, 0.09], '#7fd4ff'),
    ],
  },
  // Lot MEUBLES-1 (docs/134): one parametric shelving, its width, height, boards, back and style in
  // the inspector; the garnish follows them.
  'dressed-shelving': {
    label: 'Étagère réglable garnie', base: 'form:shelving', baseLabel: 'Étagère réglable', size: [1.2, 1.8, 0.45], color: '#8a949c', arrangement: 'Cartons',
    items: stocked([[CARTON, ARCHIVES], [ARCHIVES, CARTON]]),
    more: [
      { label: 'Bacs de pièces', items: stocked([[BIN]]) },
      { label: 'Capsules', items: stocked([[['capsule-crate', 'Capsule fermée', [0.57, 0.48, 0.6]]]]) },
      { label: 'Caisses et bidons', items: stocked([[['cargo-crate', 'Caisse renforcée', [0.45, 0.45, 0.45]]], [['jerrycan', 'Jerrican', [0.36, 0.46, 0.17], '#c0392b'], ['jerrycan', 'Jerrican', [0.36, 0.46, 0.17], '#3d5a40']], [CARTON]]) },
      { label: 'Atelier', items: stocked([[['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#e2b13c'], BIN], [['cable-reel', 'Touret de câble', [0.36, 0.6, 0.6], '#4a3a2a'], CARTON]]) },
      { label: 'Archives', items: stocked([[ARCHIVES], [['file-stack', 'Pile de dossiers', [0.32, 0.18, 0.25], '#c9a227'], ['book-stack', 'Pile de livres', [0.3, 0.26, 0.22], '#2a6f97']]]) },
    ],
  },
  // Lot MEUBLES-6 (docs/134): the adjustable counter (kitchen run, lab bench, work counter).
  'dressed-counter': {
    label: 'Comptoir réglable garni', base: 'form:counter', baseLabel: 'Comptoir réglable', size: [1.8, 0.98, 0.62], color: '#e8eef0', arrangement: 'Cuisine',
    items: onCounter([['coffee-machine', 'Machine à café', [0.25, 0.35, 0.3]], ['microwave', 'Micro-ondes', [0.5, 0.3, 0.38]], MUG, ['carafe-tray', 'Plateau carafe et verres', [0.4, 0.3, 0.4]], ['stockpot', 'Marmite de soupe', [0.45, 0.45, 0.45]]]),
    more: [
      { label: 'Laboratoire', items: onCounter([['microscope', 'Microscope', [0.22, 0.34, 0.28]], ['beaker-rack', 'Portoir à béchers', [0.4, 0.24, 0.12]], ['specimen-jars', 'Bocaux d’échantillons', [0.4, 0.25, 0.15]], ['bunsen-burner', 'Bec Bunsen', [0.12, 0.18, 0.24]]]) },
      { label: 'Atelier', items: onCounter([['bench-vise', 'Étau', [0.22, 0.18, 0.3]], ['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#c0392b'], BIN, ['multimeter', 'Multimètre', [0.13, 0.04, 0.17]]]) },
      { label: 'Accueil', items: onCounter([['desk-phone', 'Téléphone de bureau', [0.22, 0.1, 0.2]], ['letter-tray', 'Corbeille à courrier', [0.34, 0.24, 0.26]], ['file-stack', 'Pile de dossiers', [0.32, 0.18, 0.25], '#c9a227'], MUG]) },
    ],
  },
  // Lot MEUBLES-5 (docs/134): the adjustable control desk or rack and what stands on it.
  'dressed-console': {
    label: 'Pupitre réglable garni', base: 'form:console', baseLabel: 'Pupitre ou baie réglable', size: [1.6, 1.25, 0.8], color: '#8f989f', arrangement: 'Contrôle',
    items: onConsole([['desktop', HEADSET], ['desktop', MUG]], [CARTON, ['patch-panel', 'Panneau de brassage', [0.5, 0.2, 0.1]]]),
    more: [
      { label: 'Sécurité', items: onConsole([[['desk-phone', 'Téléphone de bureau', [0.22, 0.1, 0.2]], 'desktop'], [['file-stack', 'Pile de dossiers', [0.32, 0.18, 0.25], '#c9a227'], HEADSET]], [ARCHIVES, CARTON]) },
      { label: 'Maintenance', items: onConsole([[['multimeter', 'Multimètre', [0.13, 0.04, 0.17]], ['screwdriver', 'Tournevis', [0.2, 0.025, 0.025]], MUG], ['desktop', ['circuit-card', 'Carte électronique', [0.16, 0.012, 0.1]]]], [['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#c0392b'], BIN]) },
    ],
  },
  // Lot MEUBLES-4 (docs/134): the adjustable cabinet, locker bank or display case and its contents.
  'dressed-cabinet': {
    label: 'Armoire réglable garnie', base: 'form:cabinet', baseLabel: 'Armoire réglable', size: [1, 1.9, 0.45], color: '#8a949c', arrangement: 'Archives',
    items: inCabinet([[ARCHIVES], [['file-stack', 'Pile de dossiers', [0.32, 0.18, 0.25], '#c9a227'], ['book-stack', 'Pile de livres', [0.3, 0.26, 0.22], '#2a6f97']], [['book-stack', 'Pile de livres', [0.3, 0.26, 0.22], '#8c2f39']]], [ARCHIVES, CARTON]),
    more: [
      { label: 'Atelier', items: inCabinet([[BIN], [['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#c0392b'], CARTON], [['jerrycan', 'Jerrican', [0.36, 0.46, 0.17], '#c0392b']]], [CARTON, ['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#e2b13c']]) },
      { label: 'Laboratoire', items: inCabinet([[['specimen-jars', 'Bocaux d’échantillons', [0.4, 0.25, 0.15]]], [['beaker-rack', 'Portoir à béchers', [0.4, 0.24, 0.12]], ['test-tube-rack', 'Portoir à tubes à essai', [0.25, 0.14, 0.08]]], [['pill-bottles', 'Flacons', [0.16, 0.11, 0.07]], ['petri-dishes', 'Boîtes de Petri', [0.12, 0.06, 0.12]]]], [CARTON]) },
      { label: 'Vestiaire', items: inCabinet([[['backpack', 'Sac à dos', [0.32, 0.45, 0.2], '#3d5a40']], [['folded-linen', 'Piles de linge plié', [0.5, 0.4, 0.4]]], [['backpack', 'Sac à dos', [0.32, 0.45, 0.2], '#8c2f39']]], [['backpack', 'Sac à dos', [0.32, 0.45, 0.2], '#2a6f97'], CARTON]) },
    ],
  },
  // Lot MEUBLES-3 (docs/134): the adjustable table, desk or workbench and what stands on it.
  'dressed-worktable': {
    label: 'Table réglable garnie', base: 'form:worktable', baseLabel: 'Table réglable', size: [1.4, 0.75, 0.7], color: '#c8b08a', arrangement: 'Bureau',
    items: onTable([
      { back: ['desk-lamp', 'Lampe de bureau', [0.2, 0.4, 0.2]], front: ['mug', 'Tasse', [0.11, 0.1, 0.09]] },
      { back: MONITOR, front: 'desktop' },
      { back: ['desk-phone', 'Téléphone de bureau', [0.22, 0.1, 0.2]], front: ['file-stack', 'Pile de dossiers', [0.32, 0.18, 0.25], '#c9a227'] },
    ], [['letter-tray', 'Corbeille à courrier', [0.34, 0.24, 0.26]], ['book-stack', 'Pile de livres', [0.3, 0.26, 0.22], '#8c2f39']]),
    more: [{
      label: 'Informatique',
      items: onTable([
        { back: MONITOR, front: 'desktop' },
        { back: MONITOR, front: ['headset', 'Casque-micro d’opérateur', [0.2, 0.22, 0.1]] },
        { back: ['computer-tower', 'Unité centrale', [0.2, 0.45, 0.45]] },
      ], [['computer-tower', 'Unité centrale', [0.2, 0.45, 0.45]], ['mug', 'Tasse', [0.11, 0.1, 0.09]]]),
    }, {
      label: 'Atelier',
      items: onTable([
        { back: ['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#c0392b'], front: ['hammer', 'Marteau', [0.3, 0.035, 0.11]] },
        { back: ['parts-bin', 'Bac de pièces détachées', [0.5, 0.25, 0.35]], front: ['bench-vise', 'Étau', [0.22, 0.18, 0.3]] },
        { back: ['power-strip', 'Multiprise', [0.35, 0.04, 0.07]], front: ['screwdriver', 'Tournevis', [0.2, 0.025, 0.025]] },
      ], [CARTON, ['toolbox', 'Caisse à outils', [0.4, 0.25, 0.2], '#e2b13c']]),
    }, {
      label: 'Électronique',
      items: onTable([
        { back: MONITOR, front: 'desktop' },
        { back: ['soldering-station', 'Station de soudage', [0.25, 0.12, 0.18]], front: ['circuit-card', 'Carte électronique', [0.16, 0.012, 0.1]] },
        { back: ['power-strip', 'Multiprise', [0.35, 0.04, 0.07]], front: ['multimeter', 'Multimètre', [0.13, 0.04, 0.17]] },
      ], [['parts-bin', 'Bac de pièces détachées', [0.5, 0.25, 0.35]], ['circuit-card', 'Carte électronique', [0.16, 0.012, 0.1], '#1f6f43']]),
    }, {
      label: 'Laboratoire',
      items: onTable([
        { back: ['microscope', 'Microscope', [0.22, 0.34, 0.28]], front: ['petri-dishes', 'Boîtes de Petri', [0.12, 0.06, 0.12]] },
        { back: ['beaker-rack', 'Portoir à béchers', [0.4, 0.24, 0.12]], front: ['bunsen-burner', 'Bec Bunsen', [0.12, 0.18, 0.24]] },
        { back: ['pipette-stand', 'Support de micropipettes', [0.2, 0.3, 0.12]], front: ['test-tube-rack', 'Portoir à tubes à essai', [0.25, 0.14, 0.08]] },
      ], [['specimen-jars', 'Bocaux d’échantillons', [0.4, 0.25, 0.15]], ['microscope', 'Microscope', [0.22, 0.34, 0.28]]]),
    }],
  },
};

/**
 * Garnitures (outil Déco › Garniture, greg 2026-12-21): one piece of furniture, several ways of
 * filling it, chosen in the inspector after the furniture is dropped in the view. « Rangée » is
 * the dressing written above; the others are drawn from it, so a new piece of furniture gets them
 * all for free and no level stores which one it has (the objects on it say so, `garnishOf`).
 */
export type Garnish = 'none' | 'tidy' | 'sparse' | 'messy';
export const GARNISHES: readonly { readonly key: Garnish; readonly label: string; readonly help: string }[] = [
  { key: 'none', label: 'Nue', help: 'le meuble seul, sans objet dessus' },
  { key: 'tidy', label: 'Rangée', help: 'tous les objets, bien alignés' },
  { key: 'sparse', label: 'Clairsemée', help: 'un objet sur deux : moins d’objets à dessiner' },
  { key: 'messy', label: 'En désordre', help: 'objets décalés, le dernier tombé par terre devant le meuble' },
];

/** Where each piece of furniture is found, the headings of the tool « Garniture ». */
export const DRESSING_ROOMS: readonly (readonly [string, readonly string[]])[] = [
  ['Bureau et accueil', ['dressed-worktable', 'dressed-desk', 'dressed-conference-table', 'dressed-reception-counter', 'dressed-coffee-table', 'dressed-office-safe']],
  ['Salle de contrôle', ['dressed-console', 'dressed-site-map-table', 'dressed-bookcase']],
  ['Archives', ['dressed-mobile-shelving', 'dressed-binder-shelf', 'dressed-card-catalog', 'dressed-tambour-cabinet']],
  ['Atelier', ['dressed-workbench', 'dressed-table', 'dressed-shelf', 'dressed-chemical-cabinet']],
  ['Stockage', ['dressed-shelving', 'dressed-cabinet', 'dressed-storage-rack', 'dressed-pallet', 'dressed-dry-store-shelf', 'dressed-locker']],
  ['Robotique', ['dressed-robot-lockers']],
  ['Électricité et serveurs', ['dressed-server-rack', 'dressed-battery-rack']],
  ['Labo et soins', ['dressed-lab-bench', 'dressed-optical-table', 'dressed-treatment-cart']],
  ['Serre', ['dressed-grow-shelf', 'dressed-potting-bench', 'dressed-harvest-cart', 'dressed-plant-trolley', 'dressed-ebb-flow-table', 'dressed-seed-cabinet']],
  ['Cuisine et cantine', ['dressed-counter', 'dressed-kitchen-counter', 'dressed-prep-table', 'dressed-canteen-table', 'dressed-tray-return']],
  ['Chambre et vestiaire', ['dressed-nightstand', 'dressed-dresser', 'dressed-wardrobe', 'dressed-changing-bench', 'dressed-shoe-rack']],
  ['Entretien et sanitaires', ['dressed-detergent-shelf', 'dressed-cleaning-cart', 'dressed-laundry-sink', 'dressed-sink-counter']],
];

/**
 * Nothing stands perfectly straight (greg 2026-12-21): each object turned a few degrees, a fixed
 * pattern so a garnish is the same every time; three times more when it is in a mess. Objects
 * standing beside the furniture (solid) stay square to it: their collisions stay simple.
 */
const LEAN = [3, -4, 1, 5, -2, -5, 2, 4, -3, 6, -1];

/** The objects of a garnish, in the furniture's frame (`size` = its local size). */
export function garnishItems(dressing: Dressing, size: Vec3, garnish: Garnish = 'tidy', arrangement = 0, params?: Readonly<Record<string, number>>): readonly DressingItem[] {
  if (garnish === 'none') return [];
  const chosen = arrangementsOf(dressing)[arrangement] ?? arrangementsOf(dressing)[0]!;
  const lean = (item: DressingItem, index: number, factor: number): DressingItem => {
    const angle = item.solid ? 0 : Math.max(-20, Math.min(20, LEAN[index % LEAN.length]! * factor));
    return angle ? { ...item, angle } : item;
  };
  const items = chosen.items(size, params);
  if (garnish === 'tidy') return items.map((item, index) => lean(item, index, 1));
  if (garnish === 'sparse') return (items.length < 2 ? items : items.filter((_, index) => index % 2 === 0)).map((item, index) => lean(item, index, 1));
  // En désordre: each object slid sideways (a fixed pattern, the same every time), kept on its
  // board, turned more; with three objects or more, the last one on the furniture fell on the
  // floor in front of it.
  const [w, , d] = size;
  const last = items.reduce((found, item, index) => (item.solid ? found : index), -1);
  return items.map((item, index) => {
    if (item.solid) return item;
    const fallen = items.length >= 3 && index === last;
    if (fallen) {
      // Turned a quarter on the floor, in front (+z), its long side along the furniture.
      return lean({ ...item, at: [r(Math.max(-w / 2 + item.size[2] / 2, Math.min(w / 2 - item.size[2] / 2, item.at[0]))), 0, r(d / 2 + item.size[0] / 2 + 0.04)] as Vec3, yaw: ((item.yaw ?? 0) + 1) % 4 }, index, 3);
    }
    const room = Math.max(0, w / 2 - item.size[0] / 2 - Math.abs(item.at[0]));
    const shift = [0.6, -0.8, 0.3, -0.4, 0.9][index % 5]! * Math.min(0.08 * w, room);
    return lean({ ...item, at: [r(item.at[0] + Math.sign(item.at[0] || 1) * shift), item.at[1], item.at[2]] as Vec3 }, index, 3);
  });
}

export interface DressedPlacement {
  /** Ids: `<prefix>-base` for the furniture (or `baseId`), `<prefix>-<n>` for the objects. */
  readonly prefix: string;
  /** The furniture's own id, when a level keeps the one it had before it was dressed. */
  readonly baseId?: string;
  /** Centre of the furniture's box, in the room. */
  readonly position: Vec3;
  /** Size of the furniture in the room (world axes, as entities store it); the catalogue's by default. */
  readonly size?: Vec3;
  readonly yaw?: number;
  readonly color?: string;
  readonly label?: string;
  /** The assembly the entities belong to (`<prefab>-<n>`, lot OU-3). */
  readonly assembly?: string;
  /** How the furniture is filled (outil Déco › Garniture); « Rangée » by default. */
  readonly garnish?: Garnish;
  /** Which of its arrangements (`arrangementsOf`), the first by default. */
  readonly arrangement?: number;
  /** The parameters of a parametric furniture (its form's), its defaults when absent. */
  readonly params?: Readonly<Record<string, number>>;
}

const turn = ([x, z]: [number, number], yaw: number): [number, number] => {
  // A quarter turn takes the local front (+z) to +x, like the view's rotation.y = yaw · π/2.
  let [a, b] = [x, z];
  for (let k = 0; k < ((yaw % 4) + 4) % 4; k++) [a, b] = [b, -a];
  return [r(a), r(b)];
};

/**
 * The furniture and its objects as entities of a room: the furniture solid, the objects not (decor
 * on top of it, like a paper on a table, `parent` the furniture so the Studio moves them together).
 */
export function dressedEntities(key: string, placement: DressedPlacement): Entity[] {
  const dressing = dressings[key];
  if (!dressing) throw new Error(`Habillage inconnu : ${key}`);
  const yaw = placement.yaw ?? 0;
  const world = placement.size ?? dressing.size;
  const local: Vec3 = yaw % 2 ? [world[2], world[1], world[0]] : [...world];
  const [cx, cy, cz] = placement.position;
  const floor = cy - world[1] / 2;
  const baseId = placement.baseId ?? `${placement.prefix}-base`;
  // A parametric furniture (lot MEUBLES-1) is a form: its parameters, the kit's block as its model.
  const shape = dressing.base.startsWith('form:') ? dressing.base.slice(5) : undefined;
  const params = shape ? { ...primitiveDefaults(shape as PrimitiveId), ...placement.params } : undefined;
  const colliders = shape === 'worktable' ? worktableColliders(params!) : shape === 'counter' ? counterColliders(params!) : shape ? undefined : kitCollidersFor(dressing.base as KitAssetId, local);
  const base = {
    id: baseId, label: placement.label ?? dressing.baseLabel, position: [...placement.position], size: [...world],
    color: placement.color ?? dressing.color, solid: true, model: shape ? 'block' : dressing.base,
    ...(shape ? { form: { shape, params } } : {}),
    ...(yaw ? { yaw } : {}), ...(colliders ? { colliders } : {}), ...(placement.assembly ? { assembly: placement.assembly } : {}),
  } as Entity;
  const items = garnishItems(dressing, local, placement.garnish, placement.arrangement, params).map((item, index) => {
    const [dx, dz] = turn([item.at[0], item.at[2]], yaw);
    const itemYaw = (yaw + (item.yaw ?? 0)) % 4;
    const size: Vec3 = itemYaw % 2 ? [item.size[2], item.size[1], item.size[0]] : [...item.size];
    return {
      id: `${placement.prefix}-${index + 1}`, label: item.label, position: [r(cx + dx), r(floor + item.at[1] + item.size[1] / 2), r(cz + dz)], size,
      // Not solid (decor on the furniture) but casting its shadow like the furniture: it was part of
      // its mesh before, and it joins the furniture's merged batches instead of opening new ones.
      color: item.color ?? kitColors[item.model] ?? '#8fa3ad', solid: item.solid === true, castShadow: true, model: item.model, parent: baseId,
      ...(itemYaw ? { yaw: itemYaw } : {}), ...(item.angle ? { angle: item.angle } : {}), ...(placement.assembly ? { assembly: placement.assembly } : {}),
      ...(item.solid ? (colliders => (colliders ? { colliders } : {}))(kitCollidersFor(item.model, item.size)) : {}),
    } as Entity;
  });
  return [base, ...items];
}

/** The dressings as prefabs of the catalogue (« Assemblages › Mobilier garni »), standing on the floor at the origin. */
export const dressedPrefabs: Readonly<Record<string, Prefab>> = Object.fromEntries(Object.entries(dressings).map(([key, dressing]) => {
  const entities = dressedEntities(key, { prefix: 'x', position: [0, dressing.size[1] / 2, 0] });
  // Prefab ids are local (insertPrefab scopes them): drop the placeholder prefix.
  const local = (id: string) => id.slice(2);
  return [key, { label: dressing.label, entities: entities.map(entity => ({ ...entity, id: local(entity.id), ...(entity.parent ? { parent: local(entity.parent) } : {}) })) }];
}));

/** The dressing of a piece of furniture of the kit (its bare model), if it has one. */
export function dressingKeyOf(model: string | undefined) {
  return model ? Object.keys(dressings).find(key => dressings[key]!.base === model) : undefined;
}

/** The dressing of an entity: its parametric form's (lot MEUBLES-1), else its kit model's. */
export function dressingKeyFor(entity: Pick<Entity, 'model' | 'form'> | undefined) {
  if (!entity) return undefined;
  return entity.form ? dressingKeyOf(`form:${entity.form.shape}`) : dressingKeyOf(entity.model);
}

/** The objects of `base`'s garnish: on it (`parent`), decor, of the same assembly. */
export const garnishOn = (room: Pick<Room, 'entities'>, base: Entity) => base.assembly
  ? room.entities.filter(entity => entity.parent === base.id && entity.assembly === base.assembly)
  : [];

/**
 * The furniture whose garnish `entity` belongs to: itself when it is a dressed model of the kit,
 * or the furniture it stands on when it is one of its objects.
 */
export function garnishBase(room: Pick<Room, 'entities'>, entity: Entity | undefined): Entity | undefined {
  if (!entity) return undefined;
  if (dressingKeyFor(entity)) return entity;
  const parent = entity.parent ? room.entities.find(other => other.id === entity.parent) : undefined;
  return parent && dressingKeyFor(parent) && garnishOn(room, parent).includes(entity) ? parent : undefined;
}

const placementOf = (base: Entity, prefix: string, garnish: Garnish, assembly: string, arrangement = 0): DressedPlacement => ({
  prefix, baseId: base.id, position: [...base.position] as Vec3, size: [...base.size] as Vec3, assembly, garnish, arrangement,
  ...(base.yaw ? { yaw: base.yaw } : {}), ...(base.form ? { params: base.form.params } : {}),
});

/**
 * The garnish on `base` now: one of `GARNISHES` and the arrangement it is drawn from, or `custom`
 * when its objects were moved or changed by hand (the arrangement then the nearest by its objects).
 */
export function garnishOf(room: Pick<Room, 'entities'>, base: Entity): { readonly garnish: Garnish | 'custom'; readonly arrangement: number } {
  const key = dressingKeyFor(base);
  const on = garnishOn(room, base);
  if (!key || !on.length) return { garnish: 'none', arrangement: 0 };
  const same = (a: readonly number[], b: readonly number[]) => a.every((value, axis) => Math.abs(value - b[axis]!) < 2e-3);
  const arrangements = arrangementsOf(dressings[key]!);
  let nearest = 0;
  let best = -1;
  for (let arrangement = 0; arrangement < arrangements.length; arrangement++) {
    for (const { key: garnish } of GARNISHES) {
      if (garnish === 'none') continue;
      const items = dressedEntities(key, placementOf(base, 'x', garnish, base.assembly!, arrangement)).slice(1);
      if (items.length === on.length && items.every((item, index) => item.model === on[index]!.model && same(item.position, on[index]!.position) && same(item.size, on[index]!.size))) return { garnish, arrangement };
      const shared = new Set(items.map(item => item.model)).size && on.filter(entity => items.some(item => item.model === entity.model)).length;
      if (shared > best) [best, nearest] = [shared, arrangement];
    }
  }
  return { garnish: 'custom', arrangement: nearest };
}

/**
 * The room with `garnish` on the furniture `baseId` (outil Déco › Garniture): its old objects
 * removed (only those of its garnish, never what was put on it by hand), the new ones added; the
 * furniture itself keeps its id, place, size, colour and links. A bare piece of the kit gets an
 * assembly of its own (`dressed-<meuble>-<n>`), so one click chooses it with its objects.
 */
export function regarnish(room: Room, baseId: string, garnish: Garnish, arrangement = 0): Room {
  const base = room.entities.find(entity => entity.id === baseId);
  const key = dressingKeyFor(base);
  if (!base || !key) throw new Error(`Pas de garniture pour cet objet : ${baseId}`);
  const removed = new Set(garnishOn(room, base).map(entity => entity.id));
  const kept = room.entities.filter(entity => !removed.has(entity.id));
  const taken = new Set(kept.flatMap(entity => [entity.id, entity.assembly ?? '']));
  let assembly = base.assembly;
  if (!assembly) {
    let serial = 1;
    while (taken.has(`${key}-${serial}`)) serial++;
    assembly = `${key}-${serial}`;
  }
  // The objects' ids: `<furniture>-g-<n>`, or a short free prefix when the furniture's id is long.
  let prefix = `${baseId}-g`;
  if (prefix.length > 58) {
    let serial = 1;
    while (kept.some(entity => entity.id.startsWith(`deco-${serial}-`))) serial++;
    prefix = `deco-${serial}`;
  }
  while (kept.some(entity => entity.id.startsWith(`${prefix}-`))) prefix += 'g';
  const items = garnish === 'none' ? [] : dressedEntities(key, placementOf(base, prefix, garnish, assembly, arrangement)).slice(1);
  const furniture: Entity = garnish === 'none' && !base.assembly ? base : { ...base, assembly };
  return {
    ...room,
    entities: kept.flatMap(entity => (entity.id === baseId ? [furniture, ...items] : [entity])),
    links: room.links.filter(link => !removed.has(link.from) && !removed.has(link.to)),
  };
}

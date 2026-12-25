/*
 * Lot TABLES-1: the view of each puzzle table, loaded with the first table of its kind opened (the
 * game window, the Lab's sheet). One small file per kind: a level downloads only what it plays.
 */
import type { Puzzle } from '../../content/tables/bench';
import type { TableKind } from '../../content/tables/kinds';
import type { TableView } from './bench-game';

type Loaded = { readonly view: unknown };
const VIEWS: Readonly<Record<TableKind, () => Promise<Loaded>>> = {
  optics: () => import('./optics'),
  'mirror-box': () => import('./mirror-box'),
  shadows: () => import('./shadows'),
  colors: () => import('./colors'),
  'light-table': () => import('./light-table'),
  electric: () => import('./electric'),
  relay: () => import('./relay'),
  grafcet: () => import('./grafcet'),
  program: () => import('./program'),
  gears: () => import('./gears'),
  neural: () => import('./neural'),
};
/** The shared window and the view of a kind, together. */
export const loadTable = (kind: TableKind) => Promise.all([import('./bench-game'), VIEWS[kind]()])
  .then(([shell, { view }]) => ({ shell, view: view as TableView<Puzzle> }));

import type { MiniGameWindow } from '../mini-games';
import { TABLE_COLORS, type TableKind } from './kinds';

/* Lot TABLES-1: the little the game window says of a puzzle table by itself: its name, its frame. The rest is the author's (words.ts). */
export const TABLE_LABELS: Readonly<Record<TableKind, string>> = {
  optics: 'Table optique', 'mirror-box': 'Boîte à miroirs', shadows: 'Théâtre d’ombres', colors: 'Table des couleurs', 'light-table': 'Table lumineuse', electric: 'Table électrique',
  relay: 'Table à relais', grafcet: 'Table Grafcet', program: 'Table de programmation', gears: 'Table à engrenages', neural: 'Table neuronale',
};

/** The window of a table: a console in the colours of its board. */
export const tableWindow = (kind: TableKind): MiniGameWindow => ({ frame: 'console', size: 'large', background: '#0c1215', frameColor: TABLE_COLORS[kind], accent: '#ffcf5a' });

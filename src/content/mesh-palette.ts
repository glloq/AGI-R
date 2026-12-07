import { colorDistance } from '../geometry/operations';
import { LANGUAGE_COLORS } from './light-language';
import { industrialPalette } from './mesh-asset';
import { MAX_LEVEL_PALETTE, type Room } from './room';

/**
 * The palette of the level for the Meshs atelier's « Peinture » (docs/49 § 7.5): a level reads as
 * one place when its objects share a few colours. Pure: from the room being edited.
 *
 * - `level`: the colours the room already uses (entity colours and surface tints), the most used
 *   first, near-identical shades merged, at most `limit` (12);
 * - `signals`: the light language's colours (R-01, Validé, Manipulable, Défaut), **reserved**
 *   for indicators: a body painted with them would be read as a signal by the player;
 * - `industrial`: the atelier's base materials (steel, safety yellow…).
 */
export interface PaletteSwatch {
  readonly color: number;
  readonly label: string;
  /** How many entities or faces of the room use it (`level` only). */
  readonly uses?: number;
}

export interface LevelPalette {
  readonly level: readonly PaletteSwatch[];
  /** The level colours are the ones the author fixed (`room.palette`, v48), not computed. */
  readonly fixed: boolean;
  readonly signals: readonly PaletteSwatch[];
  readonly industrial: readonly PaletteSwatch[];
}

/** Shades closer than this (redmean distance, 0–765) count as one colour (about 4 % of the range). */
export const SAME_SHADE = 30;
export const LEVEL_SWATCHES = 12;

const hex = (value: string) => Number.parseInt(value.slice(1), 16);
export const SIGNAL_SWATCHES: readonly PaletteSwatch[] = LANGUAGE_COLORS.map(item => ({ color: hex(item.color), label: `${item.label} (signal)` }));
const INDUSTRIAL: readonly PaletteSwatch[] = industrialPalette.map(item => ({ color: item.color, label: item.label }));

/** The signal colour a colour would be read as, if any (same shade). */
export function signalOf(color: number): PaletteSwatch | undefined {
  return SIGNAL_SWATCHES.find(item => colorDistance(item.color, color) < SAME_SHADE);
}

export function levelPalette(room: Pick<Room, 'entities'> & { readonly palette?: readonly string[] | undefined } | undefined, limit = LEVEL_SWATCHES): LevelPalette {
  const counts = new Map<number, number>();
  const count = (value: string | undefined) => {
    if (!value) return;
    const color = hex(value);
    counts.set(color, (counts.get(color) ?? 0) + 1);
  };
  for (const entity of room?.entities ?? []) {
    count(entity.color);
    count(entity.surface?.tint);
    for (const face of Object.values(entity.surface?.faces ?? {})) count(face?.tint);
  }
  // Fixed by the author (v48): those colours, in the author's order, each with the uses of its shade.
  if (room?.palette?.length) {
    const level = room.palette.map(hex).filter(color => !signalOf(color)).map(color => {
      let uses = 0;
      for (const [used, times] of counts) if (colorDistance(used, color) < SAME_SHADE) uses += times;
      return { color, uses, label: `${colorName(color)} · palette fixée · ${uses} usage(s) dans le niveau` };
    });
    return { level, fixed: true, signals: SIGNAL_SWATCHES, industrial: INDUSTRIAL };
  }
  // Most used first (then by value, for a stable order); a shade close to one already kept joins it.
  const ordered = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const kept: { color: number; uses: number }[] = [];
  for (const [color, uses] of ordered) {
    if (signalOf(color)) continue;
    const near = kept.find(item => colorDistance(item.color, color) < SAME_SHADE);
    if (near) near.uses += uses;
    else kept.push({ color, uses });
  }
  const level = kept.slice(0, limit).map(item => ({ color: item.color, uses: item.uses, label: `${colorName(item.color)} · ${item.uses} usage(s) dans le niveau` }));
  return { level, fixed: false, signals: SIGNAL_SWATCHES, industrial: INDUSTRIAL };
}

/** `#rrggbb` of a colour (the form of `room.palette`). */
export const colorName = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** The outcome of a change to the fixed palette: the new `room.palette` (undefined: released), or why not. */
export type PaletteEdit = { readonly ok: true; readonly palette: string[] | undefined } | { readonly ok: false; readonly reason: string };

/** « Fixer la palette »: the level colours as they are become the room's palette. */
export function fixPalette(palette: LevelPalette): PaletteEdit {
  if (!palette.level.length) return { ok: false, reason: 'Le niveau n’a encore aucune couleur à fixer : ajoutez-en une.' };
  return { ok: true, palette: palette.level.slice(0, MAX_LEVEL_PALETTE).map(item => colorName(item.color)) };
}

/**
 * « Ajouter à la palette »: one more colour in the fixed palette (fixing it first when it was
 * computed). Refused: a signal colour (reserved for indicators), a shade already there, a full palette.
 */
export function addToPalette(palette: LevelPalette, color: number): PaletteEdit {
  const signal = signalOf(color);
  if (signal) return { ok: false, reason: `${signal.label} : couleur réservée aux témoins, pas pour la palette du niveau.` };
  const colors = palette.level.map(item => item.color);
  const near = colors.find(item => colorDistance(item, color) < SAME_SHADE);
  if (near !== undefined) return { ok: false, reason: `${colorName(color)} est déjà dans la palette (nuance de ${colorName(near)}).` };
  if (colors.length >= MAX_LEVEL_PALETTE) return { ok: false, reason: `La palette du niveau a déjà ${MAX_LEVEL_PALETTE} couleurs : retirez-en une d’abord.` };
  return { ok: true, palette: [...colors, color].map(colorName) };
}

/** « Retirer de la palette »: the colour (or its shade) leaves the fixed palette; the last one gone releases it. */
export function removeFromPalette(palette: LevelPalette, color: number): PaletteEdit {
  const colors = palette.level.map(item => item.color);
  const index = colors.findIndex(item => colorDistance(item, color) < SAME_SHADE);
  if (index < 0) return { ok: false, reason: `${colorName(color)} n’est pas dans la palette du niveau.` };
  const rest = colors.filter((_, at) => at !== index);
  return { ok: true, palette: rest.length ? rest.map(colorName) : undefined };
}

/**
 * Every colour of a palette the « palette du niveau » allows (level, then industrial; never
 * signals). A palette the author fixed is strict: its colours only.
 */
export function allowedColors(palette: LevelPalette): number[] {
  if (palette.fixed && palette.level.length) return [...new Set(palette.level.map(item => item.color))];
  return [...new Set([...palette.level, ...palette.industrial].map(item => item.color))];
}

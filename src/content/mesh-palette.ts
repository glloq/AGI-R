import { colorDistance } from '../geometry/operations';
import { LANGUAGE_COLORS } from './light-language';
import { industrialPalette } from './mesh-asset';
import type { Room } from './room';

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

export function levelPalette(room: Pick<Room, 'entities'> | undefined, limit = LEVEL_SWATCHES): LevelPalette {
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
  // Most used first (then by value, for a stable order); a shade close to one already kept joins it.
  const ordered = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const kept: { color: number; uses: number }[] = [];
  for (const [color, uses] of ordered) {
    if (signalOf(color)) continue;
    const near = kept.find(item => colorDistance(item.color, color) < SAME_SHADE);
    if (near) near.uses += uses;
    else kept.push({ color, uses });
  }
  const level = kept.slice(0, limit).map(item => ({ color: item.color, uses: item.uses, label: `#${item.color.toString(16).padStart(6, '0')} · ${item.uses} usage(s) dans le niveau` }));
  return { level, signals: SIGNAL_SWATCHES, industrial: INDUSTRIAL };
}

/** Every colour of a palette the « palette du niveau » allows (level, then industrial; never signals). */
export function allowedColors(palette: LevelPalette): number[] {
  return [...new Set([...palette.level, ...palette.industrial].map(item => item.color))];
}

/**
 * Designs of a moving belt (lot TAPIS-2; greg 2026-12-21 « plusieurs choix de rendu/design dans les
 * options »): its surface (`mechanism.look`) and the colour of its marks (`mechanism.tint`). Look
 * only: the simulation never reads them. Absent: rubber with chevrons in the design's own colour.
 */
import type { Entity } from './room';

type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;
export type BeltLook = NonNullable<Conveyor['look']>;
export type BeltDesign = BeltLook | 'chevron';
export interface BeltStyle { readonly look?: BeltLook | undefined; readonly tint?: string | undefined }

/** Colour of the marks of each design when the author chose none. */
export const BELT_TINTS: Readonly<Record<BeltDesign, string>> = {
  chevron: '#e2b13c', ribs: '#c9cfd2', slats: '#e2b13c', rollers: '#e07a2f', links: '#3f86c4', arrows: '#39d98a',
};

/** `from` with another design or colour; `undefined` puts the default back (the field goes). */
export function withBeltStyle<T extends BeltStyle>(from: T, change: BeltStyle): T {
  const next = { ...from, ...change } as Record<string, unknown>;
  for (const key of ['look', 'tint']) if (next[key] === undefined) delete next[key];
  return next as T;
}

/**
 * Settings of the 3D view of « Construire » kept in this browser (lot C2): cut away the near
 * walls (on by default), hide the ceilings (on by default) and how the camera slides (on the ground by default, or in the plane of
 * the screen as in Meshs). Storage unavailable: the defaults, not remembered.
 */
import { descendants } from '../content/hierarchy';
import type { Entity } from '../content/room';

const KEY = 'agi-r-view-aids';

/** The ceilings of a room (floor-plan ceilings, or large thin slabs up high). */
export function ceilingsOf(entities: readonly Entity[]): string[] {
  const ceilings = entities.filter(entity => entity.structure === 'ceiling' || entity.id === 'ceiling' ||
    (entity.solid && entity.size[1] <= 0.25 && Math.min(entity.size[0], entity.size[2]) >= 1.5 && entity.position[1] >= 1.8));
  // With what hangs from them (ceiling lights): the inside of the rooms is seen from above.
  return [...new Set([...ceilings.map(entity => entity.id), ...descendants(entities, ceilings.map(entity => entity.id))])];
}

export interface ViewAids {
  readonly cutaway: boolean;
  readonly camera: 'ground' | 'free';
  /** Ceilings hidden when a room is opened (on by default, greg's choice of 2026-12-09). */
  readonly ceilings: boolean;
}

const DEFAULTS: ViewAids = { cutaway: true, camera: 'ground', ceilings: true };

export function viewAids(): ViewAids {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ViewAids>;
    return { cutaway: saved.cutaway !== false, camera: saved.camera === 'free' ? 'free' : 'ground', ceilings: saved.ceilings !== false };
  } catch {
    return DEFAULTS;
  }
}

export function setViewAids(change: Partial<ViewAids>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...viewAids(), ...change }));
  } catch {
    // Not remembered: the choice holds for this page.
  }
}

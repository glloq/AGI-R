/**
 * Settings of the 3D view of « Construire » kept in this browser (lot C2): cut away the near
 * walls (on by default) and how the camera slides (on the ground by default, or in the plane of
 * the screen as in Meshs). Storage unavailable: the defaults, not remembered.
 */
const KEY = 'agi-r-view-aids';

export interface ViewAids {
  readonly cutaway: boolean;
  readonly camera: 'ground' | 'free';
}

const DEFAULTS: ViewAids = { cutaway: true, camera: 'ground' };

export function viewAids(): ViewAids {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ViewAids>;
    return { cutaway: saved.cutaway !== false, camera: saved.camera === 'free' ? 'free' : 'ground' };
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

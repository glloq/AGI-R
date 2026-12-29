/**
 * Settings of the 3D view of « Construire » kept in this browser (lot C2): cut away the near
 * walls (on by default), hide the ceilings (on by default) and how the camera slides (on the ground by default, or in the plane of
 * the screen as in Meshs). Storage unavailable: the defaults, not remembered.
 */
import { descendants } from '../content/hierarchy';
import type { Entity } from '../content/room';
import { unseenVolume } from '../content/unseen-volumes';
import { isDuctRoof } from '../content/floor-plan-ducts';

const KEY = 'agi-r-view-aids';

/** The ceilings of a room (floor-plan ceilings, or large thin slabs up high). */
export function ceilingsOf(entities: readonly Entity[]): string[] {
  // A duct's roof too (CONDUITS-13c, greg 2026-12-21): its inside is seen from above with the rooms'.
  const ceilings = entities.filter(entity => entity.structure === 'ceiling' || entity.id === 'ceiling' || isDuctRoof(entity.id) ||
    (entity.solid && entity.size[1] <= 0.25 && Math.min(entity.size[0], entity.size[2]) >= 1.5 && entity.position[1] >= 1.8));
  // With what hangs from them (ceiling lights): the inside of the rooms is seen from above. A lamp of
  // the plan is on its ceiling, even once the plan was redrawn and lost the link (FINITION-6).
  const lamps = entities.filter(entity => entity.structure === 'light' && entity.id.startsWith('plan-light-'));
  return [...new Set([...ceilings.map(entity => entity.id), ...lamps.map(entity => entity.id), ...descendants(entities, ceilings.map(entity => entity.id))])];
}

/**
 * A volume that detects R-01 (doors, screens, announcements, ducts), drawn as a translucent box in
 * the editor only (« Zones de détection »), and where a production line merges or takes its parts
 * away (docs/169). Holes and checkpoints are drawn in play too: not here; teleports and the
 * end of the level stay shown.
 */
export function isDetectionZone(entity: Pick<Entity, 'mechanism' | 'model' | 'importedModel'>) {
  return unseenVolume(entity) && entity.mechanism?.type !== 'teleport' && entity.mechanism?.type !== 'exit';
}

export interface ViewAids {
  readonly cutaway: boolean;
  readonly camera: 'ground' | 'free';
  /** Ceilings hidden when a room is opened (on by default, greg's choice of 2026-12-09). */
  readonly ceilings: boolean;
  /** Labels of the selection in the view (jump aid…): shown by default (greg, 2026-12-11). */
  readonly info: boolean;
  /** Lines of links, logic, jump aid and animation in the view: shown by default. */
  readonly lines: boolean;
  /** Glows round the lit lamps and indicators: hidden by default, and never in the game (greg, 2026-12-21). */
  readonly glows: boolean;
  /** « Étage seul »: only the storey the camera turns in is shown (greg, 2026-12-22); off by default. */
  readonly storey: boolean;
  /** Detection zones drawn in the view (greg, 2026-12-23): shown by default. */
  readonly zones: boolean;
  /** Notes of the authors pinned in the view (docs/234): shown by default. */
  readonly notes: boolean;
}

const DEFAULTS: ViewAids = { cutaway: true, camera: 'ground', ceilings: true, info: true, lines: true, glows: false, storey: false, zones: true, notes: true };

export function viewAids(): ViewAids {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ViewAids>;
    return { cutaway: saved.cutaway !== false, camera: saved.camera === 'free' ? 'free' : 'ground', ceilings: saved.ceilings !== false, info: saved.info !== false, lines: saved.lines !== false, glows: saved.glows === true, storey: saved.storey === true, zones: saved.zones !== false, notes: saved.notes !== false };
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

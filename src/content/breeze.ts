import type { KitAssetId } from './asset-kit';
import type { Entity } from './room';
import { atlasPoster } from './static-entity';

/**
 * The air a grille blows (GRAPHISME-10, docs/257): what is light and hangs or stands in front of it
 * moves a little, in the game. A picture only: nothing of the play depends on it. The author turns
 * it off on the grille, or ties ribbons to it (`breeze` of the object).
 */
export const BLOWERS = ['wall-ac', 'vent-cover', 'extractor-fan', 'centrifugal-fan', 'pedestal-fan', 'greenhouse-fan'] as const satisfies readonly KitAssetId[];
export const BREEZES = ['off', 'ribbons'] as const;

/** How far the air is felt (m). */
export const BREEZE_REACH = 3;

/** How a light thing moves: what it turns about (share of its height from its centre) and how far (rad). */
interface Sway { readonly pivot: number; readonly angle: number }
const LIGHT: Partial<Record<KitAssetId, Sway>> = {
  plant: { pivot: -0.5, angle: 0.06 }, 'plant-snake': { pivot: -0.5, angle: 0.05 }, 'tomato-plant': { pivot: -0.5, angle: 0.05 }, 'weeds-tuft': { pivot: -0.5, angle: 0.08 },
  'hanging-cables': { pivot: 0.5, angle: 0.04 }, 'balloon-bunch': { pivot: -0.5, angle: 0.05 },
};
/** Hanging cables swing a little everywhere, with or without a grille (GRAPHISME-24). */
export const HANGING = 'hanging-cables' satisfies KitAssetId;
const STILL_AIR = 0.25;

/** A sheet on a wall, held by its top edge: it only lifts away from the wall. */
const SHEET: Sway = { pivot: 0.5, angle: 0.17 };

export interface Swaying extends Sway {
  /** 0 to 1: full against the grille, nothing at the end of its reach. */
  readonly force: number;
  /** Where the air comes from, seen from the thing (unit, in the plan). */
  readonly from: readonly [number, number];
  /** Lifts off its wall one way only, towards this (unit, in the plan). */
  readonly off?: readonly [number, number];
}

export const blows = (entity: Entity) => (BLOWERS as readonly string[]).includes(entity.model ?? '') && !entity.mechanism && entity.breeze !== 'off';

const AWAY: Readonly<Record<string, readonly [number, number]>> = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };

/** What can move in the air, and how; undefined: too heavy, part of the play, or moved by something else. */
function lightness(entity: Entity): (Sway & { off?: readonly [number, number] }) | undefined {
  if (entity.grippable || entity.tilt || entity.backstage || entity.route || entity.mount !== undefined) return undefined;
  const marking = entity.mechanism;
  if (marking?.type === 'decal') {
    const off = AWAY[marking.facing];
    return off && atlasPoster(entity) && (marking.content === 'artwork' || marking.content === 'texture' || marking.content === 'document') && !marking.support ? { ...SHEET, off } : undefined;
  }
  return entity.mechanism || entity.surface ? undefined : LIGHT[entity.model as KitAssetId];
}

/** The light things of a level that a grille moves, by id. */
export function swayings(entities: readonly Entity[]): ReadonlyMap<string, Swaying> {
  const moved = new Map<string, Swaying>();
  const sources = entities.filter(blows);
  for (const entity of entities) {
    const sway = lightness(entity);
    if (!sway) continue;
    if (entity.model === HANGING) moved.set(entity.id, { ...sway, force: STILL_AIR, from: [Math.sin(entity.position[0] * 3), Math.cos(entity.position[0] * 3)] });
    for (const grille of sources) {
      const [dx, dy, dz] = [0, 1, 2].map(k => entity.position[k]! - grille.position[k]!) as [number, number, number];
      const away = Math.hypot(dx, dy, dz);
      if (away >= BREEZE_REACH) continue;
      const flat = Math.hypot(dx, dz) || 1, yaw = (grille.yaw ?? 0) * Math.PI / 2 + (grille.angle ?? 0) * Math.PI / 180;
      // Behind the grille, on the other side of its wall: no air. One laid flat blows all round.
      if (!grille.tilt && dx * Math.sin(yaw) + dz * Math.cos(yaw) < -Math.min(grille.size[0], grille.size[2]) / 2 - 0.05) continue;
      const force = 1 - away / BREEZE_REACH;
      if (force <= (moved.get(entity.id)?.force ?? 0)) continue;
      moved.set(entity.id, { ...sway, force, from: [-dx / flat, -dz / flat] });
    }
  }
  return moved;
}

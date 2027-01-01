import { doorBase, planSegments } from './floor-plan';
import { storeyCount, storeyElevation, storeyPlan } from './floor-plan-storeys';
import type { Entity, FloorPlan, Room } from './room';

/*
 * Openings of the floor plan chosen in the view (PIECES-21, greg 2026-12-22: « une porte/ouverture
 * que je ne peux pas modifier »). A passage or an arch has no leaf to click: it is found by its
 * frame, its lintel or the hole itself, and removed by the same rule everywhere.
 */

type PlanDoor = FloorPlan['doors'][number];
type Vec3 = readonly number[];

/** The opening of the plan a generated part belongs to (its leaf, frame, lintel, sill, steps or zone). */
export function planDoorOf(plan: Pick<FloorPlan, 'doors'>, id: string): PlanDoor | undefined {
  const match = /^plan-(door|leaf|frame|lintel|sill|zone|step|rail)-(.+)$/.exec(id);
  if (!match) return undefined;
  // A step and a guard rail end with their side (« plan-step-<door>-1 »); every other part with the door's id.
  return match[1] === 'step' || match[1] === 'rail' ? plan.doors.find(item => match[2]!.startsWith(`${item.id}-`)) : plan.doors.find(item => item.id === match[2]);
}

/** The part that stands for an opening in the view and the inspector: its leaf, else its frame, lintel or sill (an arch has none). */
export function openingPart(entities: readonly Pick<Entity, 'id'>[], doorId: string): string | undefined {
  return ['door', 'frame', 'lintel', 'sill'].map(part => `plan-${part}-${doorId}`).find(id => entities.some(entity => entity.id === id));
}

/** The openings nothing stands for in the view (an arch, a hole without frame nor lintel): the scene tree lists them apart. */
export function bareOpenings(room: Pick<Room, 'entities' | 'floorPlan'>): PlanDoor[] {
  return (room.floorPlan?.doors ?? []).filter(door => !openingPart(room.entities, door.id));
}

/**
 * The opening whose hole a ray goes through first on a storey `shown`, and how far (m along a unit
 * direction): the caller compares it with the first solid thing hit.
 * `shown` is asked for a storey, then for each opening of it the ray goes through.
 */
export function openingThrough(plan: FloorPlan, origin: Vec3, direction: Vec3, shown: (storey: number, door?: string) => boolean = () => true): { door: string; storey: number; distance: number } | undefined {
  let best: { door: string; storey: number; distance: number } | undefined;
  for (let storey = 0; storey < storeyCount(plan); storey++) {
    if (!shown(storey)) continue;
    const own = storeyPlan(plan, storey);
    const segments = planSegments(own);
    const floor = storeyElevation(plan, storey);
    for (const segment of segments) {
      if (!segment.door) continue;
      const [across, along] = segment.axis === 'x' ? [2, 0] : [0, 2];
      if (Math.abs(direction[across]!) < 1e-6) continue;
      const distance = (segment.line - origin[across]!) / direction[across]!;
      if (distance <= 0 || (best && best.distance <= distance)) continue;
      const at = origin[along]! + direction[along]! * distance;
      const y = origin[1]! + direction[1]! * distance - floor - doorBase(segment.door, segments);
      if (at >= segment.from && at <= segment.to && y >= 0 && y <= segment.door.height && shown(storey, segment.door.id)) best = { door: segment.door.id, storey, distance };
    }
  }
  return best;
}

/**
 * Whether the author commands an opening (a reaction, or a wire of their own). The wires the plan
 * makes itself (its approach volume, its second leaf) go with it and do not hold it back.
 */
export function openingCommanded(room: Pick<Room, 'links' | 'reactions'>, doorId: string): boolean {
  const [leaf, second, zone] = [`plan-door-${doorId}`, `plan-leaf-${doorId}`, `plan-zone-${doorId}`];
  const links = room.links.filter(link => link.from !== zone && !(link.from === leaf && link.to === second));
  const used = JSON.stringify([room.reactions ?? [], links]);
  return used.includes(`"${leaf}"`) || used.includes(`"${second}"`);
}

/** Whether a choice leaves the opening without a leaf (a passage, an arch, an open low passage): nothing to command then. */
export const leafless = (pick: { readonly kind: PlanDoor['kind']; readonly look?: PlanDoor['look'] }): boolean => pick.kind === 'passage' || pick.kind === 'arch' || (pick.kind === 'crawl' && !pick.look);
export const OPENING_NEEDS_LEAF = 'Cette porte est commandée dans « Orchestrer » (une réaction ou un fil) : elle garde son vantail. Retirez d’abord cette commande.';

/** The plan without an opening: its wall is whole again. */
export const withoutOpening = (plan: FloorPlan, doorId: string): FloorPlan => ({ ...plan, doors: plan.doors.filter(item => item.id !== doorId) });

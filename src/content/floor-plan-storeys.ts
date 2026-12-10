import type { Entity, FloorPlan } from './room';

/*
 * Storeys of a floor plan (lot PL-5, docs/57 § 2.6; greg's answers of 2026-12-10): up to 3 storeys
 * in one file, each standing on the one under it. A storey is drawn and generated as a plan of its
 * own (`storeyPlan`): the rooms, walls, pillars, lamps, openings and ducts that name it. Its
 * entities are then raised to its elevation, and the ids that two storeys would share are told
 * apart (`plan-wall-3` of the first storey becomes `plan-wall-3-e1`).
 */

/** Thickness of a ceiling slab (as `SLAB` of floor-plan.ts), and the gap that keeps two slabs apart. */
const SLAB = 0.15;
const GAP = 0.01;
const round = (value: number) => Math.round(value * 10000) / 10000;

type Storeyed = { readonly storey?: number | undefined };
const storeyOf = (item: Storeyed) => item.storey ?? 0;

/** Number of storeys of a plan (1 without `storeys`). */
export const storeyCount = (plan: Pick<FloorPlan, 'storeys'>) => plan.storeys?.length ?? 1;

/** Name of a storey: its own, or « Rez-de-chaussée », « Étage 1 »… */
export function storeyLabel(plan: Pick<FloorPlan, 'storeys'>, storey: number) {
  return plan.storeys?.[storey]?.label ?? (storey ? `Étage ${storey}` : 'Rez-de-chaussée');
}

/**
 * Height of the floor of a storey above the ground: each storey stands on the ceiling of the one
 * under it, above its tallest room (its slab, then a centimetre so that no two faces meet).
 */
export function storeyElevation(plan: Pick<FloorPlan, 'height' | 'rooms'> & Partial<Pick<FloorPlan, 'storeys'>>, storey: number): number {
  let elevation = 0;
  for (let below = 0; below < storey; below++) {
    const rooms = plan.rooms.filter(room => storeyOf(room) === below);
    const tallest = Math.max(plan.height, ...rooms.map(room => (room.height ?? plan.height) + (room.raise ?? 0)));
    elevation += tallest + SLAB + GAP;
  }
  return round(elevation);
}

/** The plan of one storey: its own rooms, walls, pillars, lamps, openings, ducts, and the teleports between its ducts. */
export function storeyPlan(plan: FloorPlan, storey: number): FloorPlan {
  const mine = <T extends Storeyed>(items: readonly T[]) => items.filter(item => storeyOf(item) === storey).map(item => {
    const copy = { ...item } as T & { storey?: number };
    delete copy.storey;
    return copy as T;
  });
  const ducts = mine(plan.ducts);
  const ids = new Set(ducts.map(duct => duct.id));
  const rest = { ...plan };
  delete rest.storeys;
  return {
    ...rest, rooms: mine(plan.rooms), pillars: mine(plan.pillars), lamps: mine(plan.lamps), partitions: mine(plan.partitions),
    ducts, doors: mine(plan.doors), portals: plan.portals.filter(portal => ids.has(portal.from) && ids.has(portal.to)),
  };
}

/**
 * The plan with one storey replaced by `edited` (a plan of that storey alone, as the plan's
 * window edits it): the other storeys stay as they are. New ids that another storey already uses
 * get a suffix; teleports that join two storeys stay.
 */
export function withStorey(plan: FloorPlan, storey: number, edited: FloorPlan): FloorPlan {
  const others = <T extends Storeyed>(items: readonly T[]) => items.filter(item => storeyOf(item) !== storey);
  const taken = new Set([...others(plan.rooms), ...others(plan.pillars), ...others(plan.lamps), ...others(plan.partitions), ...others(plan.ducts), ...others(plan.doors)].map(item => (item as unknown as { id: string }).id));
  const renamed = new Map<string, string>();
  const tag = <T extends { readonly id: string }>(items: readonly T[]) => items.map(item => {
    let id = item.id;
    if (taken.has(id)) {
      let next = 2;
      while (taken.has(`${item.id}-e${storey}${next > 2 ? `-${next}` : ''}`)) next++;
      id = `${item.id}-e${storey}${next > 2 ? `-${next}` : ''}`;
      renamed.set(item.id, id);
    }
    taken.add(id);
    return { ...item, id, ...(storey ? { storey } : {}) };
  });
  const ducts = tag(edited.ducts);
  const mineBefore = new Set(storeyPlan(plan, storey).ducts.map(duct => duct.id));
  // Teleports: those of the edited storey (renamed with their ducts), and those joining two storeys.
  const across = plan.portals.filter(portal => !(mineBefore.has(portal.from) && mineBefore.has(portal.to)));
  const inside = edited.portals.map(portal => ({ ...portal, from: renamed.get(portal.from) ?? portal.from, to: renamed.get(portal.to) ?? portal.to }));
  const ductIds = new Set([...others(plan.ducts).map(duct => duct.id), ...ducts.map(duct => duct.id)]);
  return {
    ...plan, height: edited.height, wall: edited.wall, ambience: edited.ambience,
    rooms: [...others(plan.rooms), ...tag(edited.rooms)], pillars: [...others(plan.pillars), ...tag(edited.pillars)],
    lamps: [...others(plan.lamps), ...tag(edited.lamps)], partitions: [...others(plan.partitions), ...tag(edited.partitions)],
    ducts: [...others(plan.ducts), ...ducts], doors: [...others(plan.doors), ...tag(edited.doors)],
    portals: [...across, ...inside].filter(portal => ductIds.has(portal.from) && ductIds.has(portal.to)),
  } as FloorPlan;
}

/**
 * The entities of every storey (`build` makes those of one storey's plan): raised to their
 * storey's elevation, an id that a lower storey already has suffixed with its storey.
 */
export function storeyEntities(plan: FloorPlan, build: (plan: FloorPlan) => Entity[]): Entity[] {
  if (storeyCount(plan) <= 1) return build(plan);
  const seen = new Set<string>();
  const all: Entity[] = [];
  for (let storey = 0; storey < storeyCount(plan); storey++) {
    const rise = storeyElevation(plan, storey);
    for (const entity of build(storeyPlan(plan, storey))) {
      const id = seen.has(entity.id) ? `${entity.id}-e${storey}` : entity.id;
      seen.add(id);
      all.push(rise ? { ...entity, id, position: [entity.position[0], round(entity.position[1] + rise), entity.position[2]] } : { ...entity, id });
    }
  }
  return all;
}

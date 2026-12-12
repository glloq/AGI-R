import { presetMaterial } from '../surface-presets';

/*
 * Lots MS-1 and MS-2 (docs/78): the floors, walls and ceilings of the rooms take their presets.
 * The finishes of each room of the plan and the slabs, walls, lintels, interior walls, pillars and
 * ceilings it drew change a material left out of their list for the closest one; pictures (imported
 * textures, bundled images) never change, ducts, frames, skirting and stairs keep their own look.
 */

/** The floors of the rooms take their preset (12 floors), keeping tint and settings; pictures never change. */
function presetFloors(document: Record<string, unknown>) {
  const floor = (finish: unknown) => finish && typeof finish === 'object' && typeof (finish as { material?: unknown }).material === 'string'
    ? { ...finish, material: presetMaterial('floor', (finish as { material: string }).material) } : finish;
  const plan = document.floorPlan as { rooms?: unknown[] } | undefined;
  const floorPlan = plan && Array.isArray(plan.rooms)
    ? { ...plan, rooms: plan.rooms.map(room => room && typeof room === 'object' ? { ...room, floor: floor((room as { floor?: unknown }).floor) } : room) }
    : document.floorPlan;
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    // Only the slabs of the rooms (their floor, sills, ramps), never a duct's shell (its own look).
    const item = entity as { id?: unknown; structure?: unknown; surface?: unknown } | null;
    if (!item || item.structure !== 'floor' || !item.surface || typeof item.id !== 'string' || !/^plan-(floor|sill|step)-/.test(item.id)) return entity;
    return { ...item, surface: floor(item.surface) };
  }) : document.entities;
  return { ...document, ...(floorPlan === undefined ? {} : { floorPlan }), ...(entities === undefined ? {} : { entities }), };
}

/** The walls and ceilings of the rooms take their presets (13 walls, 8 ceilings), each face; ducts, frames, skirting, stairs untouched. */
function presetWallsAndCeilings(document: Record<string, unknown>) {
  const preset = (use: 'walls' | 'ceiling', finish: unknown): unknown => {
    if (!finish || typeof finish !== 'object') return finish;
    const record = finish as { material?: unknown; faces?: Record<string, unknown> };
    const faces = record.faces && typeof record.faces === 'object'
      ? Object.fromEntries(Object.entries(record.faces).map(([face, value]) => [face, preset(use, value)])) : undefined;
    return {
      ...record,
      ...(typeof record.material === 'string' ? { material: presetMaterial(use, record.material) } : {}),
      ...(faces ? { faces } : {}),
    };
  };
  const plan = document.floorPlan as { rooms?: unknown[] } | undefined;
  const floorPlan = plan && Array.isArray(plan.rooms)
    ? { ...plan, rooms: plan.rooms.map(room => {
      if (!room || typeof room !== 'object') return room;
      const item = room as { walls?: unknown; ceiling?: unknown };
      return { ...room, walls: preset('walls', item.walls), ceiling: preset('ceiling', item.ceiling) };
    }) }
    : document.floorPlan;
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    const item = entity as { id?: unknown; surface?: unknown } | null;
    if (!item || !item.surface || typeof item.id !== 'string') return entity;
    const use = /^plan-(wall|lintel|partition|pillar)-/.test(item.id) ? 'walls' as const : /^plan-ceiling-/.test(item.id) ? 'ceiling' as const : undefined;
    return use ? { ...item, surface: preset(use, item.surface) } : entity;
  }) : document.entities;
  return { ...document, ...(floorPlan === undefined ? {} : { floorPlan }), ...(entities === undefined ? {} : { entities }), };
}

export default (document: Record<string, unknown>) => presetWallsAndCeilings(presetFloors(document));

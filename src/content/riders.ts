import type { Entity } from './room';

type Carried = Pick<Entity, 'id' | 'solid' | 'position' | 'size'> & { readonly parent?: string | undefined; readonly mechanism?: Entity['mechanism']; readonly grippable?: unknown; readonly structure?: unknown; readonly mount?: unknown; readonly route?: unknown; readonly projection?: unknown };

/** Whether R-01 moves the entity itself: it pushes, drags or takes it. */
export const handled = (entity: Pick<Carried, 'mechanism' | 'grippable'>) => entity.grippable === true || entity.mechanism?.type === 'push-block';

/**
 * What goes along with something R-01 moves (PORTER-1, docs/193): the decor linked to it as its
 * parent (the screen of a desk, the books of a shelf) and the small mechanisms that work anywhere
 * (`WORKS_ANYWHERE`), as the child → the thing moved. What blocks R-01, can be taken apart or is
 * tied to a place of the level stays by itself.
 */
export function ridersOf(entities: readonly Carried[]): Map<string, string> {
  const found = new Map<string, string>();
  if (!entities.some(handled)) return found;
  const byId = new Map(entities.map(entity => [entity.id, entity]));
  for (const entity of entities) {
    if (!entity.parent || !rides(entity)) continue;
    const seen = new Set([entity.id]);
    for (let up = byId.get(entity.parent); up && !seen.has(up.id); up = up.parent ? byId.get(up.parent) : undefined) {
      seen.add(up.id);
      if (handled(up)) { found.set(entity.id, up.id); break; }
      if (!rides(up)) break;
    }
  }
  return found;
}

/**
 * Mechanisms whose place is only where they are seen, reached or lit from (PORTER-2): moved with
 * the furniture, they work there. The others depend on a place set once: optics and projectors
 * (their beams), cameras, plates and zones, doors, lifts, conveyors, machines and printers.
 */
const WORKS_ANYWHERE: ReadonlySet<string> = new Set([
  'decal', 'light', 'lamp', 'light-sensor', 'speaker', 'counter', 'item', 'socket', 'terminal', 'ai-console',
  'switch', 'timed-button', 'step-button', 'keypad', 'selector', 'lever', 'crank',
]);

/** Whether an entity goes along with what it is laid on, once it blocks nothing. */
export const ridable = (entity: Omit<Carried, 'solid' | 'id' | 'position' | 'size'>) => (!entity.mechanism || WORKS_ANYWHERE.has(entity.mechanism.type)) &&
  !entity.grippable && !entity.structure && entity.mount === undefined && !entity.route && !entity.projection;

const rides = (entity: Carried) => !entity.solid && ridable(entity);

/** Turn a block R-01 moves is authored with (radians): its free angle, on top of its quarter turns. */
export const homeYaw = (entity: Pick<Entity, 'angle' | 'mechanism'>) => (entity.mechanism?.type === 'push-block' ? (entity.angle ?? 0) * Math.PI / 180 : 0);

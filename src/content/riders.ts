import type { Entity } from './room';

type Carried = Pick<Entity, 'id' | 'solid' | 'position' | 'size'> & { readonly parent?: string | undefined; readonly mechanism?: Entity['mechanism']; readonly grippable?: unknown; readonly structure?: unknown; readonly mount?: unknown; readonly route?: unknown };

/** Whether R-01 moves the entity itself: it pushes, drags or takes it. */
export const handled = (entity: Pick<Carried, 'mechanism' | 'grippable'>) => entity.grippable === true || entity.mechanism?.type === 'push-block';

/**
 * What goes along with something R-01 moves (PORTER-1, docs/193): the decor linked to it as its
 * parent (the screen of a desk, the books of a shelf), as the child → the thing moved. What has a
 * role of its own, blocks R-01 or can be taken apart stays by itself.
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

const rides = (entity: Carried) => !entity.solid && !entity.mechanism && !entity.grippable && !entity.structure && entity.mount === undefined && !entity.route;

/** Turn a block R-01 moves is authored with (radians): its free angle, on top of its quarter turns. */
export const homeYaw = (entity: Pick<Entity, 'angle' | 'mechanism'>) => (entity.mechanism?.type === 'push-block' ? (entity.angle ?? 0) * Math.PI / 180 : 0);

import type { Entity } from './room';

/**
 * Static props never move, change state nor disappear: the view merges them into shared batches
 * and the level manifest counts them with this same rule. Kept in its own module so that the
 * Player's view does not load the level compiler for it.
 */
export function staticEntity(entity: Pick<Entity, 'mechanism' | 'grippable' | 'angle'> & { readonly zia?: unknown; readonly shape?: Entity['shape'] }) {
  // A screen where ZIA shows (lot Z-2) is its own object: her face is drawn on it.
  return (!entity.mechanism || beltSlope(entity)) && !entity.grippable && !entity.angle && !entity.zia;
}

/**
 * Stairs or a ramp that carry a moving belt (ES-5): their steps never move, only the belt's
 * surface scrolls over them (its own quad), so they merge with the static decor all the same.
 */
export function beltSlope(entity: Pick<Entity, 'mechanism'> & { readonly shape?: Entity['shape'] }) {
  return entity.mechanism?.type === 'conveyor' && (entity.shape === 'stairs' || entity.shape === 'ramp');
}

/**
 * A plain poster: a bundled artwork or a picture (bundled or imported), always shown, that
 * neither glows (clue) nor serves as a projection screen. Such posters share the pages of one
 * picture atlas, each picture reduced to its size in the world.
 */
export function atlasPoster(entity: Pick<Entity, 'mechanism'>) {
  const marking = entity.mechanism;
  return marking?.type === 'decal' && (marking.content === 'artwork' ? marking.artwork !== undefined : marking.content === 'texture' && marking.texture !== undefined)
    && marking.reveal === 'always' && !marking.clue && !marking.match;
}

/**
 * The plain posters that never change: not turned, not hidden backstage, and named nowhere else
 * in the room (no link, reaction, animation, printer or logic can show, hide or move them). The
 * game merges them like static props, all in one draw call; the manifest and the resource
 * analysis count them with this same rule.
 */
export function fixedPosters(room: { readonly entities: readonly Entity[] }): ReadonlySet<string> {
  const candidates = room.entities.filter(entity => atlasPoster(entity) && !entity.angle && !entity.grippable && !entity.backstage && !entity.tilt);
  if (!candidates.length) return new Set();
  const named = new Set<string>();
  const walk = (value: unknown) => {
    if (typeof value === 'string') named.add(value);
    else if (Array.isArray(value)) for (const item of value) walk(item);
    else if (value && typeof value === 'object') for (const item of Object.values(value)) walk(item);
  };
  for (const [key, value] of Object.entries(room)) {
    if (key !== 'entities') walk(value);
  }
  // Other entities may name one (a printer's sheet, a mirror's target…); an entity's own id is not a mention.
  for (const entity of room.entities) for (const [key, value] of Object.entries(entity)) if (key !== 'id') walk(value);
  return new Set(candidates.filter(entity => !named.has(entity.id)).map(entity => entity.id));
}

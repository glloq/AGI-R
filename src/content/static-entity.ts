import { textMemories } from './live-text';
import type { Entity } from './room';

/** Faces painted in the frame of the room: turned by a free angle, such a box stays its own object. */
const painted = (entity: Pick<Entity, 'surface' | 'finish' | 'model'>) => Boolean(entity.surface || (entity.finish && !entity.model));

/**
 * Static props never move, change state nor disappear: the view merges them into shared batches
 * and the level manifest counts them with this same rule. Kept in its own module so that the
 * Player's view does not load the level compiler for it.
 */
export function staticEntity(entity: { readonly slime?: unknown; readonly jacks?: unknown; readonly companion?: unknown; readonly courier?: unknown } & Pick<Entity, 'mechanism' | 'grippable' | 'angle' | 'surface' | 'finish' | 'model'> & { readonly zia?: unknown; readonly screen?: unknown; readonly shape?: Entity['shape'] }) {
  // A screen where ZIA shows (lot Z-2), or that shows its own pictures or the scores (EC-1, Z-13),
  // is its own object: its glass is drawn on it.
  return (!entity.mechanism || standing(entity)) && !entity.grippable && !entity.slime && !entity.jacks && !entity.companion && !entity.courier && !(entity.angle && painted(entity)) && !entity.zia && !entity.screen;
}

/**
 * What has a mechanism but never moves by it: a conveyor (stairs and ramps that carry a belt, ES-5,
 * and since USINE-1 the flat ones), whose belt alone scrolls over its bed. It merges with the
 * static decor all the same.
 */
function standing({ mechanism }: Pick<Entity, 'mechanism'>) {
  return mechanism?.type === 'conveyor';
}

/**
 * A plain poster: a bundled artwork, a picture (bundled or imported), a text, a symbol or a
 * paper, always shown, that neither glows (clue) nor serves as a projection screen. Such posters share the pages of one
 * picture atlas, each picture reduced to its size in the world. A text that shows a memory
 * (VALEURS-1) is painted again as it changes: it keeps its own picture.
 */
export function atlasPoster(entity: Pick<Entity, 'mechanism'>) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal' || marking.reveal !== 'always' || marking.clue || marking.match) return false;
  switch (marking.content) {
    case 'artwork': return marking.artwork !== undefined;
    case 'texture': return marking.texture !== undefined;
    // Lot AF-2 (docs/77): plain texts, symbols and papers are painted once in the atlas too. A
    // large control board (`panel`) keeps its own sharper picture.
    case 'text': return !textMemories(marking.text).length && (marking.text !== undefined || marking.board !== undefined);
    case 'symbol': return marking.symbol !== undefined;
    case 'document': return marking.document !== undefined && marking.document.style !== 'panel';
  }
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

import { overlapping } from './placement';
import { kitAssetFor } from '../content/asset-kit';
import { catalogFamilies, functionalDefault, itemValues } from '../content/catalog-sections';
import { freshLabel } from '../content/fresh-label';
import { kitAssets } from '../content/kit-catalog';
import { createPiece, pieceMount, pieceOptions } from '../content/pieces';
import { ports, type Entity, type Room } from '../content/room';
import { freelyTurnable, rotateEntity, turnEntity } from '../content/room-edit';
import { boxOf } from '../content/stick-to-surface';
import { isRoomWall, isShell } from './tidy-objects';

/**
 * « Remplacer » (docs/233): another object in the place of one, which keeps its id. Its wires, its
 * reactions, its path, what is attached to it and what it is attached to therefore stay. Pure.
 */

/** What belongs to the old object's look and shape: never carried to the new one. */
const OWN = new Set(['position', 'size', 'solid', 'shape', 'slope', 'riser', 'open', 'yaw', 'tilt', 'shear', 'angle', 'surface', 'colliders', 'finish', 'color', 'model', 'importedModel',
  'modelGrain', 'modelGrainZones', 'form', 'mechanism', 'physics', 'grippable', 'hold', 'fittings', 'label', 'assembly']);
const TOUCH = 0.03;

/** The catalogue value an object was made from, as far as its model tells. */
export const valueOf = (entity: Entity) => `kit:${kitAssetFor(entity)}`;

/** Why this object is not replaced here; undefined when it can be. */
export function replaceRefusal(entity: Entity): string | undefined {
  if (isShell(entity)) return 'Il appartient au plan : ses outils le changent.';
  if (entity.mechanism?.type === 'decal') return 'Une affiche change de contenu dans « Fonctionnement ».';
  if (entity.mechanism?.type === 'capsule') return 'La capsule de R-01 ne se remplace pas.';
  if (entity.tilt || entity.shear) return 'Il est couché sur le côté : relevez-le d’abord.';
  return undefined;
}

/** What a catalogue value makes, as far as the choice goes: always the same, so worked out once per visit. */
interface Made { readonly mount: ReturnType<typeof pieceMount>; readonly mechanism: Entity['mechanism']; /** Posters, sockets, the capsule and the plan's own parts never take a place. */ readonly never: boolean }
const made = new Map<string, Made>();
function madeBy(value: string): Made {
  let facts = made.get(value);
  if (!facts) {
    const piece = createPiece({ entities: [] }, value);
    const type = piece.mechanism?.type;
    facts = { mount: pieceMount(value), mechanism: piece.mechanism, never: Boolean(piece.structure) || type === 'decal' || type === 'socket' || type === 'capsule' };
    // An imported model can change while the Lab is open.
    if (!value.startsWith('model:')) made.set(value, facts);
  }
  return facts;
}

/**
 * Whether `value` can take the place of `old`, without working out where: asked of the whole
 * catalogue when the window opens, while finding a free place tests every object of the level.
 */
function fits(room: Pick<Room, 'links'>, old: Entity, value: string): boolean {
  if (replaceRefusal(old)) return false;
  const facts = madeBy(value);
  if (facts.never || (facts.mount !== 'any' && pieceMount(valueOf(old)) !== facts.mount)) return false;
  return keepsWires(room, old, facts);
}

/** Whether the wires of `old` still have their plugs on a mechanism of this type. */
function keepsWires(room: Pick<Room, 'links'>, old: Entity, next: Pick<Entity, 'mechanism'>): boolean {
  const mine = room.links.filter(link => link.from === old.id || link.to === old.id);
  if (next.mechanism?.type === old.mechanism?.type) return true;
  const had = old.mechanism && ports[old.mechanism.type];
  const has = next.mechanism && ports[next.mechanism.type];
  // A working object stays one: a button does not become a plant by mistake.
  if (had && (!has || has.output !== had.output)) return false;
  return mine.every(link => link.from === old.id ? has?.output !== undefined : has?.inputs?.[link.input] !== undefined && has.inputs[link.input] === had?.inputs?.[link.input]);
}

/** The new object for `value` in the place of `old`; undefined when the value cannot take it. */
export function replacement(room: Pick<Room, 'entities' | 'links'> & Partial<Pick<Room, 'robotScale'>>, old: Entity, value: string): Entity | undefined {
  if (!fits(room, old, value)) return undefined;
  const mount = pieceMount(value);
  let piece = createPiece({ ...room, entities: [] } as unknown as Room, value);
  // The same way round.
  piece = rotateEntity(piece, old.yaw ?? 0);
  if (old.angle && freelyTurnable(piece)) piece = turnEntity(piece, old.angle);
  // The same work: its settings are kept as they are.
  if (old.mechanism && piece.mechanism?.type === old.mechanism.type) piece = { ...piece, mechanism: old.mechanism };
  const kept = Object.fromEntries(Object.entries(old).filter(([key]) => !OWN.has(key)));
  const next = { ...piece, ...kept, id: old.id, label: nameFor(room, old, piece.label) } as Entity;
  return { ...next, position: placeFor(room, old, next, mount) };
}

/** A name the author chose stays; the catalogue's own name follows the object. */
function nameFor(room: Pick<Room, 'entities'>, old: Entity, label: string): string {
  const base = old.label.replace(/ \d+$/, '');
  if (base !== kitAssets[kitAssetFor(old)].label && !catalogueNames().has(base)) return old.label;
  return old.mechanism ? freshLabel(new Set(room.entities.filter(item => item.id !== old.id).map(item => item.label)), label) : label;
}
let names: Set<string> | undefined;
const catalogueNames = () => names ??= new Set(pieceOptions().map(([, label]) => label.replace(/^Décor · /, '')));

/** Same foot (floor), top (ceiling) or middle (wall); flush with the walls the old one touched. */
function placeFor(room: Pick<Room, 'entities'>, old: Entity, next: Entity, mount: string): Entity['position'] {
  const was = boxOf(old);
  const box = boxOf({ ...next, position: [0, 0, 0] });
  const y = mount === 'ceiling' ? was.max[1] - next.size[1] / 2 : mount === 'wall' ? old.position[1] : was.min[1] + next.size[1] / 2;
  const others = { entities: room.entities.filter(item => item.id !== old.id && item.parent !== old.id) };
  const walls = others.entities.filter(isRoomWall).map(boxOf);
  /** Places along one axis: against the wall touched first, then centred, then flush with either side. */
  const spots = (axis: 0 | 2) => {
    const other = axis === 0 ? 2 : 0;
    const low = was.min[axis] - box.min[axis], high = was.max[axis] - box.max[axis];
    const near = walls.filter(wall => wall.max[1] > was.min[1] && wall.min[1] < was.max[1] && wall.max[other] > was.min[other] && wall.min[other] < was.max[other]);
    const touched = [...(near.some(wall => Math.abs(wall.max[axis] - was.min[axis]) < TOUCH) ? [low] : []), ...(near.some(wall => Math.abs(wall.min[axis] - was.max[axis]) < TOUCH) ? [high] : [])];
    return [...touched, old.position[axis], low, high];
  };
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const places = spots(0).flatMap(x => spots(2).map(z => [round(x), round(y), round(z)] as Entity['position']));
  return places.find(position => !overlapping(others, { ...next, position })) ?? places[0]!;
}

/** The room with `ids` replaced; what stood on an object stands on the new one. */
export function withReplaced(room: Room, ids: readonly string[], value: string): { room: Room; done: string[] } {
  let next = room;
  const done: string[] = [];
  for (const id of ids) {
    const old = next.entities.find(entity => entity.id === id);
    const piece = old && replacement(next, old, value);
    if (!old || !piece) continue;
    const top = old.position[1] + old.size[1] / 2;
    const rise = piece.position[1] + piece.size[1] / 2 - top;
    const shift = [0, 2].map(axis => piece.position[axis]! - old.position[axis]!);
    next = { ...next, entities: next.entities.map(entity => {
      if (entity.id === id) return piece;
      if (entity.parent !== id || Math.abs(entity.position[1] - entity.size[1] / 2 - top) > TOUCH) return entity;
      return { ...entity, position: [entity.position[0] + shift[0]!, entity.position[1] + rise, entity.position[2] + shift[1]!].map(value => Math.round(value * 1000) / 1000) as Entity['position'] };
    }) };
    done.push(id);
  }
  return { room: next, done };
}

export interface ReplaceChoice { readonly value: string; readonly label: string; /** From the same shelf of the catalogue. */ readonly near: boolean }

/** What can take the place of all of these objects: the same shelf of the catalogue first. */
export function replaceChoices(room: Room, olds: readonly Entity[]): ReplaceChoice[] {
  const first = olds[0];
  if (!first) return [];
  const labels = new Map(pieceOptions().map(([value, label]) => [value, label.replace(/^Décor · /, '')]));
  const sections = catalogFamilies.flatMap(family => family.sections.map(section => section.items.flatMap(itemValues)));
  const value = valueOf(first);
  const shelf = new Set(sections.filter(items => items.includes(value)).flat());
  const sorted = [...new Set([...shelf, ...sections.flat()])].filter(item => labels.has(item) && item !== value);
  const work = first.mechanism?.type;
  const near = (item: string) => shelf.has(item) || (work !== undefined && item.startsWith('kit:') && functionalDefault(item.slice(4) as Parameters<typeof functionalDefault>[0])?.type === work);
  return sorted.filter(item => olds.every(old => fits(room, old, item)))
    .map(item => ({ value: item, label: labels.get(item)!, near: near(item) })).sort((a, b) => Number(b.near) - Number(a.near));
}

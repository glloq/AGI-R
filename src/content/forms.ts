import { bounds } from '../geometry/mesh';
import { buildPrimitive, primitiveDefaults, primitives, type Axis, type PrimitiveId, type PrimitiveParam } from '../geometry/primitives';
import type { Entity, Room } from './room';
import { localSize, orientationMatrix } from './room-edit';
import { platformBase, platformColliders } from '../geometry/platform';
import { stairRailColliders } from '../geometry/stair-rail';
import { worktableColliders } from '../geometry/worktable';
import { counterColliders } from '../geometry/counter';

/**
 * Parametric forms of Construire (lot FP-1, docs/61): the Meshs library's primitives, profiles and
 * mechanical parts placed straight in the room, their parameters kept in the entity (`form`) and
 * editable at any time. The box (`size`) follows the shape's bounds when a parameter changes; the
 * author may still stretch the box, which stretches the shape. Studio only: the game builds the
 * shape from the key (rendering/form-models), lazily.
 */

export type Form = NonNullable<Entity['form']>;

export const FORM_FAMILIES = [
  { id: 'primitives', label: 'Volumes simples' },
  { id: 'profiles', label: 'Profilés et poutres' },
  { id: 'mechanical', label: 'Pièces mécaniques' },
  { id: 'stage', label: 'Socles et rideaux' },
] as const;

/** Shapes offered in the catalogue, by family, in the library's order. */
export function formShapes(family: (typeof FORM_FAMILIES)[number]['id']): PrimitiveId[] {
  return (Object.keys(primitives) as PrimitiveId[]).filter(id => primitives[id].family === family);
}

export const isFormShape = (shape: string): shape is PrimitiveId => Object.hasOwn(primitives, shape);

/** The parameters of a form's shape (label, range, step), or none for an unknown shape. */
export function formParams(shape: string): readonly PrimitiveParam[] {
  return isFormShape(shape) ? primitives[shape].params : [];
}

/**
 * A numbered parameter read as words: its label « Style (gris, bois) » names one word per value.
 * Undefined for a real number, or when the words are not as many as the values.
 */
export function paramChoices(param: PrimitiveParam): { readonly label: string; readonly words: readonly string[] } | undefined {
  const found = param.step === 1 ? /^(.+?) \((.+)\)$/.exec(param.label) : null;
  const words = found?.[2]!.split(', ') ?? [];
  return words.length > 1 && words.length === param.max - param.min + 1
    ? { label: found![1]!, words: words.map(word => word[0]!.toUpperCase() + word.slice(1)) } : undefined;
}

/** A yes / no parameter of a parametric furniture (0 or 1): a box to tick, not a number. */
export const paramToggle = (shape: string, param: PrimitiveParam) =>
  isFormShape(shape) && ['furniture', 'stage'].includes(primitives[shape].family) && param.step === 1 && param.min === 0 && param.max === 1;

/** The axis the shape's main axis lies along (its own when the form names none). */
export const formAxis = (form: Form): Axis => (form.axis as Axis | undefined) ?? (isFormShape(form.shape) ? primitives[form.shape].axis : 'y');

export const formLabel = (shape: string) => isFormShape(shape) ? primitives[shape].label : shape;

const round = (value: number) => Math.round(value * 1000) / 1000;
type Vec3 = [number, number, number];

/** A local box (the shape's axes) as the world box of the entity, after its quarter turns. */
function worldSize(entity: Pick<Entity, 'yaw' | 'tilt'>, [w, h, d]: Vec3): Vec3 {
  if (!entity.tilt) return (entity.yaw ?? 0) % 2 ? [d, h, w] : [w, h, d];
  const m = orientationMatrix(entity);
  return [0, 1, 2].map(row => Math.abs(m[row * 3]!) * w + Math.abs(m[row * 3 + 1]!) * h + Math.abs(m[row * 3 + 2]!) * d) as Vec3;
}

/** Parameters clamped to their range (counts whole), unknown keys dropped. */
export function cleanParams(shape: PrimitiveId, values: Readonly<Record<string, number>>) {
  const out: Record<string, number> = {};
  for (const param of primitives[shape].params) {
    const raw = values[param.key];
    const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : param.value;
    out[param.key] = round(Math.min(param.max, Math.max(param.min, param.step === 1 ? Math.round(value) : value)));
  }
  return out;
}

/** The box of a form at rest, in metres (at least 1 cm per side, the entity's minimum). */
export function formSize(form: Form): [number, number, number] {
  if (!isFormShape(form.shape)) return [0.4, 0.4, 0.4];
  const box = bounds(buildPrimitive(form.shape, form.params, form.axis ? { axis: form.axis as Axis } : {}));
  if (!box) return [0.4, 0.4, 0.4];
  return box.max.map((value, k) => Math.max(0.01, round(value - box.min[k]!))) as [number, number, number];
}

/**
 * Height of a form's lowest point over the floor it stands on (lot PF-1): a floating or hung
 * platform's deck is that high; every other form touches the floor (0).
 */
export const formBase = (form: Form) => form.shape === 'platform' ? platformBase(form.params) : 0;

function freeId(room: Pick<Room, 'entities'>, prefix: string) {
  let serial = 1;
  while (room.entities.some(entity => entity.id === `${prefix}-${serial}`)) serial++;
  return `${prefix}-${serial}`;
}

/** A new solid form standing on the floor at (x, z), with the shape's default parameters. */
export function createFormPiece(room: Pick<Room, 'entities'>, shape: string, x = 0.6, z = -0.6): Entity {
  if (!isFormShape(shape)) throw new Error(`Forme inconnue : ${shape}`);
  const form: Form = { shape, params: cleanParams(shape, primitiveDefaults(shape)) };
  const size = formSize(form);
  return {
    id: freeId(room, `forme-${shape}`), label: primitives[shape].label, position: [x, round(formBase(form) + size[1] / 2), z], size,
    color: shape === 'curtain' ? '#a8433f' : '#8fa3ad', solid: shape !== 'curtain', model: 'block', form, ...collidersOf(form),
  } as Entity;
}

/**
 * Collision boxes of a form whose shape has holes or several parts (a platform, lot P-0: its
 * decks and railings), as fractions of its box; none for the others (they collide as their box).
 */
export function collidersOf(form: Form): Pick<Entity, 'colliders'> {
  if (form.shape === 'stair-rail') {
    const colliders = stairRailColliders(form.params);
    return colliders.length ? { colliders } : {};
  }
  if (form.shape === 'worktable') return { colliders: worktableColliders(form.params) };
  if (form.shape === 'counter') return { colliders: counterColliders(form.params) };
  if (form.shape !== 'platform') return {};
  return { colliders: platformColliders(form.params) };
}

/**
 * The entity with one parameter (or the axis) changed: the box takes the new bounds, scaled like
 * the author stretched the old one, and stays on what it stands on (same bottom, same centre).
 */
export function withFormChange(entity: Entity, change: { param?: [key: string, value: number]; axis?: Axis }): Entity {
  const form = entity.form;
  if (!form || !isFormShape(form.shape)) return entity;
  const before = formSize(form);
  const params = change.param ? cleanParams(form.shape, { ...form.params, [change.param[0]]: change.param[1] }) : form.params;
  const axis = change.axis ?? form.axis;
  const next: Form = { shape: form.shape, ...(axis ? { axis } : {}), params };
  const natural = formSize(next);
  // Stretch kept per axis when only parameters change; a new axis starts from the natural box.
  const local = localSize(entity);
  const stretch = change.axis ? [1, 1, 1] : local.map((value, k) => value / before[k]!);
  const size = worldSize(entity, natural.map((value, k) => Math.max(0.01, round(value * stretch[k]!))) as Vec3);
  // The floor it stands on is kept: a deck lifted off the floor (lot PF-1) keeps its height.
  const bottom = entity.position[1] - entity.size[1] / 2 - formBase(form) + formBase(next);
  const { colliders: old, ...rest } = entity;
  // Boxes drawn by hand stay (docs/208).
  const boxes = old && entity.mesh?.lod === 'drawn' ? { colliders: old } : collidersOf(next);
  return { ...rest, form: next, ...boxes, size, position: [entity.position[0], round(bottom + size[1] / 2), entity.position[2]] };
}

/** The entity at the natural size of its form (stretch removed, bottom kept). */
export function withNaturalSize(entity: Entity): Entity {
  if (!entity.form) return entity;
  const size = worldSize(entity, formSize(entity.form));
  const bottom = entity.position[1] - entity.size[1] / 2;
  return { ...entity, size, position: [entity.position[0], round(bottom + size[1] / 2), entity.position[2]] };
}

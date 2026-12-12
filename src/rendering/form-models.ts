import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { compileMesh, parseColor } from '../geometry/compile';
import { bounds } from '../geometry/mesh';
import { buildPrimitive, primitives, type Axis, type PrimitiveId } from '../geometry/primitives';

/**
 * Parametric forms of a room (lot FP-1, docs/61): the shape a `form:` key names, built from the
 * Studio's primitives (`geometry/primitives`) and compiled like a Meshs asset. Loaded only when a
 * room shows a form, like imported models; the game's first bundle never carries it.
 */

/** Reads a key written by `formKey` (content/model-pieces): shape, axis, parameters, colour. */
export function parseFormKey(key: string) {
  try {
    const [form, color] = JSON.parse(key.slice(5)) as [{ shape: string; axis?: Axis; params: Record<string, number> }, string];
    if (!Object.hasOwn(primitives, form.shape)) return undefined;
    return { shape: form.shape as PrimitiveId, axis: form.axis, params: form.params, color: parseColor(color) ?? 0x8fa3ad };
  } catch {
    return undefined;
  }
}

/** The one look of every form: painted by its vertex colours, so all forms can share a material. */
export const formMaterial = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 });

/**
 * The template of a form: one mesh (one draw call) painted its colour, and its box at rest (size
 * and centre), which the library fits to each entity box. Undefined for an unknown key.
 * `material`: the forms of one level share one (OP-10: a room of platforms and steps counted one
 * material per form, the « PC modeste » budget allows 40).
 */
export function buildFormTemplate(key: string, material = formMaterial()) {
  const parsed = parseFormKey(key);
  if (!parsed) return undefined;
  const mesh = buildPrimitive(parsed.shape, parsed.params, parsed.axis ? { axis: parsed.axis } : {});
  const box = bounds(mesh);
  if (!box) return undefined;
  const compiled = compileMesh(mesh, { materialColor: () => parsed.color });
  const scene = new Group();
  for (const group of compiled.groups) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(group.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(group.normals, 3));
    geometry.setAttribute('color', new BufferAttribute(group.colors, 3));
    geometry.setIndex(new BufferAttribute(group.indices, 1));
    geometry.computeBoundingSphere();
    scene.add(new Mesh(geometry, material));
  }
  const size = box.max.map((value, k) => Math.max(1e-3, value - box.min[k]!)) as [number, number, number];
  const center = box.max.map((value, k) => (value + box.min[k]!) / 2) as [number, number, number];
  return { scene, box: { size, center }, triangles: compiled.triangles };
}

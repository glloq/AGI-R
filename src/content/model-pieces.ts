import type { ModelManifest } from './model-manifest';
import type { Entity, Room } from './room';

/**
 * Imported models known to the editor (docs/37): filled by the Studio from the browser store, read
 * synchronously by the catalogue and by `createPiece` (`model:<id>` entries).
 */
const known = new Map<string, { readonly label: string; readonly manifest: ModelManifest; readonly picture?: string }>();

export function setKnownModels(models: readonly { id: string; label: string; manifest: ModelManifest; picture?: string }[]) {
  known.clear();
  for (const { id, ...model } of models) known.set(id, model);
}

export function knownModels() {
  return [...known.entries()].map(([id, model]) => ({ id, ...model }));
}

export function knownModel(id: string) {
  return known.get(id);
}

/**
 * The key of a parametric form (lot FP-1): shape, parameters and colour. Entities with the same
 * key share one built geometry, loaded like an imported model (rendering/form-models).
 */
export const formKey = (entity: Pick<Entity, 'form' | 'color'>) => entity.form && `form:${JSON.stringify([entity.form, entity.color])}`;

/** Imported model ids a room names. */
export function modelIdsOf(room: Pick<Room, 'entities'>): string[] {
  return [...new Set(room.entities.flatMap(entity => entity.importedModel ? [entity.importedModel] : []))].sort();
}

/** What the view draws instead of the kit: imported model ids, then the keys of forms without one. */
export const visualIdsOf = (room: Pick<Room, 'entities'>) => [...new Set(room.entities.flatMap(entity => entity.importedModel ?? formKey(entity) ?? []))];

function freeId(room: Pick<Room, 'entities'>, prefix: string) {
  let serial = 1;
  while (room.entities.some(entity => entity.id === `${prefix}-${serial}`)) serial++;
  return `${prefix}-${serial}`;
}

/** An entity id prefix from a label: `Coffre à outils` → `coffre-a-outils`. */
function prefixOf(label: string) {
  const clean = label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (/^[a-z]/.test(clean) ? clean : `modele-${clean}`).slice(0, 40).replace(/-+$/, '') || 'modele';
}

/**
 * A new entity for an imported model, at its real size, standing on the floor at (x, z). Its
 * role gives the engine mechanism; the model is only its visual (docs/37 § 3). The entity stays
 * a normal entity: the inspector edits it, and without the model the kit draws it.
 */
export function createModelPiece(room: Pick<Room, 'entities'>, id: string, manifest: ModelManifest, x = 0.6, z = -0.6): Entity {
  const size = [...manifest.size] as [number, number, number];
  const base = {
    id: freeId(room, prefixOf(manifest.label)), label: manifest.label, position: [x, size[1] / 2, z] as [number, number, number],
    size, color: '#8fa3ad', importedModel: id, ...(manifest.particles?.length ? { particles: structuredClone(manifest.particles) } : {}),
  };
  // Moving or carried things are never solid where the engine forbids it.
  switch (manifest.role) {
    case 'item':
      return { ...base, solid: false, mechanism: { type: 'item' } };
    case 'switch':
      return { ...base, solid: false, mechanism: { type: 'switch', initial: false } };
    case 'door':
      return { ...base, solid: true, mechanism: { type: 'door', travel: [0, Number((size[1] * 0.95).toFixed(3)), 0] } };
    case 'slider':
      return { ...base, solid: manifest.solid, mechanism: { type: 'slider', travel: [Number(size[0].toFixed(3)), 0, 0], positions: { start: 0, step: 50 }, blocksLight: false } };
    case 'lever':
      return { ...base, solid: false, mechanism: { type: 'lever', axis: manifest.axis, detents: [-0.6, 0, 0.6] } };
    case 'crank':
      return { ...base, solid: false, mechanism: { type: 'crank', axis: manifest.axis, stops: 8 } };
    case 'articulated':
      return { ...base, solid: manifest.solid, mechanism: { type: 'articulated' } };
    case 'decor':
      return { ...base, solid: manifest.solid, ...(manifest.solid && manifest.colliders.length ? { colliders: manifest.colliders.map(box => ({ min: [...box.min], max: [...box.max] })) } : {}) } as Entity;
  }
}

import { ports, type Entity } from './room';

/**
 * Why an entity cannot carry a textured material, or undefined when it can. A material turns the
 * entity into a textured box: walls, floors, ceilings, blocks and plates. Furniture and
 * mechanisms keep their kit model (only their colour changes), slopes keep their treads, and a
 * marking has its own content. An entity that already has a material stays editable.
 */
export function materialRefusal(entity: Entity): string | undefined {
  if (entity.surface) return undefined;
  if (entity.mechanism?.type === 'decal') return 'Un marquage se règle par son contenu, pas par un matériau.';
  if (entity.shape === 'ramp' || entity.shape === 'stairs') return 'Une rampe ou un escalier garde ses marches du kit.';
  if (entity.model) return 'Cet objet garde son modèle du kit : réglez sa couleur.';
  if (entity.mechanism) return 'Un mécanisme garde son apparence du kit : réglez sa couleur.';
  return undefined;
}

/** What the inspector shows for one selected entity: only the settings that apply to it. */
export interface InspectorProfile {
  /** Textured material by face: texture, tint, pattern, roughness, emission, metal. */
  readonly material: boolean;
  /** Plain body colour (kit models, mechanisms, boxes without a material). */
  readonly color: boolean;
  /** Painted marking: content, facing, reveal. */
  readonly marking: boolean;
  /** Signal wiring: the entity has an input or an output. */
  readonly signals: boolean;
}

export function inspectorProfile(entity: Entity): InspectorProfile {
  const type = entity.mechanism?.type;
  const descriptor = type ? ports[type] : undefined;
  return {
    material: materialRefusal(entity) === undefined,
    // A light's colour is its light (light section); a marking's colour comes from its content.
    color: type !== 'decal' && type !== 'light' && !entity.surface,
    marking: type === 'decal',
    signals: Boolean(descriptor && (descriptor.output || Object.keys(descriptor.inputs ?? {}).length)),
  };
}

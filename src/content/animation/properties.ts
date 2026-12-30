import { hasKitJoints } from '../jointed-models';

/**
 * Central registry of what an animation may change. A track names a property by its id: never a
 * script path, never code. Each entry says what the value is, how the Studio edits it, whether
 * the simulation (`functional`) or only the picture (`visual`) depends on it, and which entities
 * accept it. The adapters that read and write the values live with their layer: the simulation
 * (runtime/animation) for functional properties, the view (rendering/animation) for visual ones.
 * tests/animation-schema.test.ts checks the registry is closed and coherent.
 */
export const valueTypes = ['number', 'boolean', 'vec2', 'vec3', 'color'] as const;
export type ValueType = typeof valueTypes[number];
export type AnimationValue = number | boolean | readonly number[] | string;

/** `visual`: picture only. `functional`: simulated. `by-solidity`: functional on a solid, visual otherwise. */
export type PropertyDomain = 'visual' | 'functional' | 'by-solidity';

/** What the registry needs to know of an entity (a structural view of a room entity: no import cycle with the room schema). */
export interface AnimationTarget {
  readonly id: string;
  readonly solid: boolean;
  readonly mechanism?: { readonly type: string } | undefined;
  readonly structure?: string | undefined;
  readonly grippable?: boolean | undefined;
  readonly mount?: string | undefined;
  readonly importedModel?: string | undefined;
  readonly model?: string | undefined;
  readonly parent?: string | undefined;
  readonly slime?: object | undefined;
}
type Target = AnimationTarget;

export interface PropertyDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly type: ValueType;
  readonly unit?: string;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  /** Control the inspector builds for a value of this property. */
  readonly control: 'slider' | 'toggle' | 'color' | 'vector' | 'angles';
  readonly keyframes: boolean;
  readonly procedural: boolean;
  /** `step`: values change at once (booleans); `all`: every interpolation of easing.ts. */
  readonly easings: 'all' | 'step';
  readonly domain: PropertyDomain;
  /** What a change can touch: collisions, shadow maps, what a puzzle reads. */
  readonly impact: { readonly physics: boolean; readonly shadows: boolean; readonly puzzles: boolean };
  /** Value when nothing animates the property (an additive track adds to it). */
  readonly neutral: AnimationValue;
  /** Several tracks may add up instead of replacing each other. */
  readonly additive: boolean;
  /** Undefined when the entity accepts the property, else why not (shown in the Studio). */
  readonly unavailable: (entity: Target, linked: boolean) => string | undefined;
}

const hasVisual = (entity: Target) => entity.mechanism?.type !== 'zone' && entity.mechanism?.type !== 'animation' &&
  entity.mechanism?.type !== 'animation-state' && entity.mechanism?.type !== 'animation-value';
const visualOnly = (entity: Target) => (hasVisual(entity) ? undefined : 'Cet objet n’a pas de visuel.');
const plainProp = (entity: Target) => {
  if (entity.structure) return 'Les murs, sols et plafonds du plan ne s’animent pas.';
  if (entity.mechanism) return 'Cet objet a déjà un mécanisme qui décide de sa position.';
  if (entity.grippable) return 'Un objet que la pince saisit ne s’anime pas.';
  if (entity.mount) return 'Cet objet suit déjà son chariot.';
  return undefined;
};
const turnable = (entity: Target) => {
  if (entity.structure) return 'Les murs, sols et plafonds du plan ne s’animent pas.';
  const type = entity.mechanism?.type;
  if (type && type !== 'light' && type !== 'articulated' && type !== 'decal' && type !== 'conveyor') return 'Ce mécanisme oriente déjà son visuel.';
  if (entity.grippable) return 'Un objet que la pince saisit ne s’anime pas.';
  return undefined;
};
const lightOnly = (entity: Target) => (entity.mechanism?.type === 'light' ? undefined : 'Réservé aux lumières.');

const definitions = [
  {
    id: 'motion.offset', label: 'Déplacement', type: 'vec3', unit: 'm', min: -50, max: 50, step: 0.05, control: 'vector',
    description: 'Décalage par rapport à la position posée dans le niveau. Sur un objet solide, le déplacement est simulé : il s’arrête devant le robot et le porte.',
    keyframes: true, procedural: true, easings: 'all', domain: 'by-solidity',
    impact: { physics: true, shadows: true, puzzles: true }, neutral: [0, 0, 0], additive: true, unavailable: plainProp,
  },
  {
    id: 'transform.rotation', label: 'Rotation', type: 'vec3', unit: '°', min: -36000, max: 36000, step: 1, control: 'angles',
    description: 'Rotation autour de son pivot (X, Y, Z en degrés). L’obstacle d’un objet solide simple tourne avec lui : il s’arrête devant le robot, porte celui qui est dessus et pousse les caisses.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: true, shadows: true, puzzles: false }, neutral: [0, 0, 0], additive: true, unavailable: turnable,
  },
  {
    id: 'transform.scale', label: 'Échelle', type: 'vec3', unit: '×', min: 0.01, max: 20, step: 0.05, control: 'vector',
    description: 'Facteur d’échelle du visuel. Visuelle : la collision ne change pas.',
    keyframes: true, procedural: false, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: true, puzzles: false }, neutral: [1, 1, 1], additive: false, unavailable: turnable,
  },
  {
    id: 'light.on', label: 'Lumière allumée', type: 'boolean', control: 'toggle',
    description: 'Allume ou éteint la lumière pour la simulation : capteurs de lumière et marquages révélés la suivent.',
    keyframes: true, procedural: false, easings: 'step', domain: 'functional',
    impact: { physics: false, shadows: false, puzzles: true }, neutral: false, additive: false,
    unavailable: (entity, linked) => lightOnly(entity) ?? (linked ? 'Cette lumière est déjà commandée par un signal.' : undefined),
  },
  {
    id: 'light.intensity', label: 'Intensité lumineuse', type: 'number', unit: '×', min: 0, max: 4, step: 0.05, control: 'slider',
    description: 'Facteur appliqué à l’intensité de la lumière allumée. Décoratif : les capteurs ne le lisent pas, les ombres ne sont pas recalculées.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: 1, additive: false, unavailable: lightOnly,
  },
  {
    id: 'light.color', label: 'Couleur de la lumière', type: 'color', control: 'color',
    description: 'Couleur de la lumière. Décoratif : les ombres ne sont pas recalculées.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: '#ffffff', additive: false, unavailable: lightOnly,
  },
  {
    id: 'material.emission', label: 'Émission', type: 'number', unit: '×', min: 0, max: 4, step: 0.05, control: 'slider',
    description: 'Lueur propre du matériau (voyant, néon, écran) : aucun éclairage ni ombre supplémentaire.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: 0, additive: false, unavailable: visualOnly,
  },
  {
    id: 'material.color', label: 'Couleur', type: 'color', control: 'color',
    description: 'Teinte du matériau de l’objet.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: '#ffffff', additive: false, unavailable: visualOnly,
  },
  {
    id: 'material.opacity', label: 'Opacité', type: 'number', min: 0, max: 1, step: 0.05, control: 'slider',
    description: 'Transparence du visuel (1 : opaque). Visuelle : un objet solide reste un obstacle.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: 1, additive: false, unavailable: visualOnly,
  },
  {
    id: 'visible', label: 'Visible', type: 'boolean', control: 'toggle',
    description: 'Montre ou cache le visuel. Visuelle : ne cachez jamais ainsi un indice nécessaire.',
    keyframes: true, procedural: false, easings: 'step', domain: 'visual',
    impact: { physics: false, shadows: true, puzzles: false }, neutral: true, additive: false, unavailable: visualOnly,
  },
  {
    id: 'uv.offset', label: 'Défilement de texture', type: 'vec2', unit: 'tour', min: -1000, max: 1000, step: 0.05, control: 'vector',
    description: 'Décalage de la texture du matériau (bande de convoyeur, écran, flux). Aucun mouvement de géométrie.',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: [0, 0], additive: true, unavailable: visualOnly,
  },
  {
    id: 'particles.flow', label: 'Débit des particules', type: 'number', min: 0, max: 1, step: 0.05, control: 'slider',
    description: 'Part des particules de l’objet qui sortent (0 : rien, 1 : tout). Leur aspect et l’endroit d’où elles sortent se règlent dans Construire, « Particules ».',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: false, puzzles: false }, neutral: 1, additive: false, unavailable: () => undefined,
  },
  {
    id: 'model.part', label: 'Pièce articulée', type: 'number', min: -1, max: 1, step: 0.01, control: 'slider',
    description: 'Course d’une pièce ou d’un clip du modèle (0 : repos, 1 : bout de course, négatif : l’autre sens, pour une liaison qui tourne des deux côtés du repos).',
    keyframes: true, procedural: true, easings: 'all', domain: 'visual',
    impact: { physics: false, shadows: true, puzzles: false }, neutral: 0, additive: false,
    unavailable: entity => (entity.importedModel || entity.slime || hasKitJoints(entity.model) ? undefined : 'Réservé aux modèles articulés.'),
  },
] as const satisfies readonly PropertyDefinition[];

export type PropertyId = typeof definitions[number]['id'];
export const propertyIds = definitions.map(definition => definition.id) as [PropertyId, ...PropertyId[]];
export const properties: Readonly<Record<PropertyId, PropertyDefinition>> =
  Object.fromEntries(definitions.map(definition => [definition.id, definition])) as Record<PropertyId, PropertyDefinition>;

/** Whether the simulation evaluates this property on this entity (else the view does, at draw time). */
export function functionalOn(property: PropertyId, entity: { readonly solid: boolean }): boolean {
  const domain = properties[property].domain;
  return domain === 'functional' || (domain === 'by-solidity' && entity.solid);
}

/** Whether `value` has the shape and range of the property (the Studio and the schema both ask). */
export function validValue(property: PropertyId, value: unknown): value is AnimationValue {
  const { type, min = -Infinity, max = Infinity } = properties[property];
  const inRange = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  switch (type) {
    case 'number': return inRange(value);
    case 'boolean': return typeof value === 'boolean';
    case 'color': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    case 'vec2': return Array.isArray(value) && value.length === 2 && value.every(inRange);
    case 'vec3': return Array.isArray(value) && value.length === 3 && value.every(inRange);
  }
}

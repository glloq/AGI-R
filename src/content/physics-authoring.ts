import type { Entity } from './room';
import {
  hasSurface, PHYSICS_MATERIALS, SURFACE_KEYS, type PhysicsConfig, type PhysicsEntity, type PhysicsMaterialId,
} from './physics-materials';

/**
 * What the Lab needs to author physical materials (ADR 0132) and the game never loads: names,
 * tooltips, the settings an object accepts, the stored form of a change, the material a kit
 * object arrives with. The values themselves and their resolution are in physics-materials.ts.
 */
export const PHYSICS_LABELS: Readonly<Record<PhysicsMaterialId, string>> = {
  concrete: 'Béton (référence)',
  metal: 'Métal',
  polished: 'Métal poli',
  oily: 'Métal huileux',
  wood: 'Bois',
  rubber: 'Caoutchouc',
  ice: 'Glace',
  plastic: 'Plastique',
  gravel: 'Gravier',
  custom: 'Surface personnalisée',
};

/** Writes `physics` back without the values equal to the preset or to the defaults (pure). */
export function withPhysics<T extends { physics?: PhysicsConfig | undefined }>(entity: T, patch: Partial<Record<keyof PhysicsConfig, unknown>>): T {
  const next = { ...entity.physics, ...patch } as Record<string, unknown>;
  const preset = PHYSICS_MATERIALS[(next.material as PhysicsMaterialId | undefined) ?? 'concrete'];
  for (const key of SURFACE_KEYS) if (next[key] === preset[key]) delete next[key];
  if (next.material === 'concrete') delete next.material;
  if (next.support !== false) delete next.support;
  if (next.carry !== false) delete next.carry;
  if (next.gravity !== true) delete next.gravity;
  if (next.slide !== true) delete next.slide;
  if (!next.resistance) delete next.resistance;
  if (!next.threshold) delete next.threshold;
  if (!next.inertia) delete next.inertia;
  for (const [key, value] of Object.entries(next)) if (value === undefined || value === null) delete next[key];
  const copy = { ...entity };
  if (Object.keys(next).length) copy.physics = next as PhysicsConfig;
  else delete copy.physics;
  return copy;
}

/** Which settings of « Propriétés physiques » apply to an entity (the panel shows these only). */
export function physicsSettings(entity: PhysicsEntity & Pick<Entity, 'solid' | 'shape'>) {
  // Of the plan's structure only floors are driven on: walls, ceilings and lintels have no use for it.
  const surface = hasSurface(entity) && (!entity.structure || entity.structure === 'floor');
  const type = entity.mechanism?.type;
  return {
    /** Preset, adherence, friction, resistance, damping, roughness. */
    surface,
    /** « Sert de support »: a solid box that neither moves nor is pushed. */
    support: surface && entity.solid && (!entity.shape || entity.shape === 'box') && type !== 'push-block',
    /** Mass and dynamics of a pushed block. */
    block: type === 'push-block',
    /** A support that moves by its mechanism: its motion is set there, only its surface here. */
    moving: type === 'elevator' || type === 'conveyor' ? type : undefined,
  };
}

/** What each value does in play: the tooltips of the inspector (one source for the panel and the guide). */
export const PHYSICS_HELP = {
  material: 'Matériau physique de la surface, indépendant de son apparence. « Béton » est la référence : le robot y roule exactement comme avant.',
  grip: 'Adhérence (1 = béton). Plus bas : R-01 démarre moins vite, ses chenilles patinent, il dérape en virage et glisse sur une pente trop raide. Un bloc y démarre plus facilement.',
  friction: 'Friction (1 = béton). Plus bas : R-01 freine sur une plus longue distance, et un bloc lâché glisse plus loin.',
  drag: 'Résistance (0 = aucune). Part de la vitesse de pointe perdue sur cette surface ; un bloc y est poussé plus lentement.',
  damping: 'Amortissement (0 à 1). Présentation : rebond de la coque à la réception et vibrations, plus secs quand il est bas.',
  rough: 'Rugosité mécanique (0 à 1), sans rapport avec la rugosité du matériau graphique. Présentation : la coque vibre en roulant au-delà de 0,25.',
  support: 'Décoché : un solide bas (moins de 7 cm) n’est plus franchi en roulant, ni par R-01 ni par un bloc poussé. Il arrête, comme un rail.',
  mass: 'Masse physique en kg, distincte du poids logique des plaques. Vide : tous les modes du robot le poussent. Renseignée : compact pousse 60 kg, debout 40 kg, humanoïde 25 kg (sur béton) ; un bloc lourd avance plus lentement.',
  resistance: 'Part de la vitesse de poussée perdue par le bloc lui-même (roulettes grippées, dessous rugueux).',
  threshold: 'Effort ajouté pour le décoller de l’arrêt, en kg, en plus de masse × adhérence.',
  gravity: 'Coché : le bloc bascule quand son centre dépasse un bord, puis tombe progressivement. Décoché : il est posé d’un coup, comme avant.',
  slide: 'Coché : le bloc repose sur les rampes et les dévale si la pente dépasse son adhérence.',
  inertia: 'Part de sa vitesse gardée quand R-01 le lâche (0 : il s’arrête net). Il glisse ensuite selon la friction du sol.',
  carry: 'Décoché : ce qui est posé dessus reste sur place quand le bloc part.',
} as const;

/**
 * Physical material a kit object takes when it is added from the catalogue (like `kitColors` for
 * its colour): metal platforms and cabinets, wooden crates and pallets. The author changes it in
 * the inspector; objects already in a room, and the scenes built by code, are left as they are.
 */
export const kitPhysics: Readonly<Record<string, PhysicsMaterialId>> = {
  'platform-block': 'metal', 'platform-plate': 'metal', 'floor-grating': 'metal', locker: 'metal', 'filing-cabinet': 'metal',
  'server-rack': 'metal', barrel: 'metal', tank: 'metal', generator: 'metal', 'cargo-crate': 'wood', pallet: 'wood', workbench: 'wood',
  // Finalisation (docs/103): the furniture takes the material it looks made of.
  chair: 'wood', table: 'wood', desk: 'wood', shelf: 'wood', bookcase: 'wood', 'coffee-table': 'wood', 'tv-stand': 'wood',
  'drafting-table': 'wood', 'coat-rack': 'wood', 'cardboard-box': 'wood', 'stacked-boxes': 'wood', 'stacked-chairs': 'plastic',
  'office-chair': 'plastic', 'trash-bin': 'plastic', 'mop-bucket': 'plastic', 'cleaning-cart': 'plastic',
  'storage-rack': 'metal', toolbox: 'metal', 'tool-pegboard': 'metal', 'hand-truck': 'metal', 'welding-cart': 'metal', 'gas-bottle': 'metal',
  jerrycan: 'metal', 'fire-extinguisher': 'metal', fridge: 'metal', 'vending-machine': 'metal', 'drill-press': 'metal', compressor: 'metal',
  pump: 'metal', transformer: 'metal', 'battery-rack': 'metal', stepladder: 'metal', 'hospital-bed': 'metal', stretcher: 'metal',
};

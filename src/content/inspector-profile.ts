import { characterOf } from './characters';
import { HOLD_MAX } from './robot-modes';
import { kitAssets } from './kit-catalog';
import { ports, type Entity, type Mechanism } from './room';
import { knownModel } from './model-pieces';
import { formLabel } from './forms';
import { isProjector } from './projectors';

/**
 * Why an entity cannot carry a textured material, or undefined when it can. A material turns the
 * entity into a textured box: walls, floors, ceilings, blocks and plates. Furniture and
 * mechanisms keep their kit model (only their colour changes), slopes keep their treads, and a
 * marking has its own content. An entity that already has a material stays editable.
 */
export function materialRefusal(entity: Entity): string | undefined {
  if (entity.slime) return 'Un slime garde son dessin : seule sa couleur change.';
  if (entity.surface) return undefined;
  if (entity.mechanism?.type === 'decal') return 'Un affichage se règle par son contenu, pas par un matériau.';
  if (entity.shape === 'ramp' || entity.shape === 'stairs') return 'Une rampe ou un escalier garde ses marches du kit.';
  if (entity.importedModel) return 'Un modèle importé garde ses matériaux de Blender : retouchez-les dans Blender, puis « Remplacer… ».';
  if (entity.model) return 'Cet objet garde son modèle du kit : réglez sa couleur.';
  if (entity.mechanism) return 'Un mécanisme garde son apparence du kit : réglez sa couleur.';
  return undefined;
}

/** Readable name of each mechanism type: the type line under the name in the inspector. */
export const mechanismNames: Record<Mechanism['type'], string> = {
  switch: 'Interrupteur', exit: 'Fin du niveau', door: 'Porte', slider: 'Coulisse', terminal: 'Terminal',
  'boolean-select': 'Sélecteur de signal', 'number-select': 'Sélecteur de nombre', 'to-number': 'Valeur', lamp: 'Voyant', articulated: 'Modèle articulé',
  'photo-clue': 'Indice photo', 'photo-reader': 'Lecteur photo', item: 'Objet à collecter', 'ai-console': 'Terminal de ZIA',
  socket: 'Socle', not: 'Porte logique NON', and: 'Porte logique ET', or: 'Porte logique OU', xor: 'Porte logique OU exclusif',
  sum: 'Calcul', compare: 'Comparateur', plate: 'Plaque de présence', zone: 'Zone de présence', teleport: 'Téléportation cachée', capsule: 'Capsule de R-01',
  'push-block': 'Bloc à pousser', 'weight-plate': 'Plaque de poids', 'facing-sensor': 'Balise à viser', 'security-camera': 'Caméra de surveillance', printer: 'Imprimante', clerk: 'Guichet de CLERK', 'z-pet': 'Z-PET', speaker: 'Haut-parleur',
  'signal-timer': 'Minuterie', latch: 'Bascule', 'tick-delay': 'Délai', sequence: 'Séquence', counter: 'Compteur', count: 'Compteur de signaux', 'game-state': 'État du jeu',
  'timed-button': 'Bouton temporisé', selector: 'Sélecteur rotatif', 'step-button': 'Bouton à crans', keypad: 'Clavier à chiffres', projector: 'Projecteur de rayon', 'photo-projector': 'Projecteur à disquette', receiver: 'Détecteur de rayon',
  'optical-filter': 'Filtre optique', splitter: 'Séparateur de faisceau', prism: 'Prisme', aperture: 'Diaphragme',
  'photo-matrix': 'Matrice photosensible', crank: 'Manivelle', lever: 'Levier',
  gear: 'Transmission (× et +)', mirror: 'Miroir', lens: 'Lentille', elevator: 'Ascenseur', light: 'Lumière',
  'light-sensor': 'Capteur de lumière', decal: 'Affichage',
  animation: 'Contrôleur d’animation', 'animation-state': 'État d’animation', 'animation-value': 'Valeur d’animation', conveyor: 'Convoyeur',
  'part-source': 'Arrivée de pièces', 'part-station': 'Machine de ligne', 'part-merge': 'Priorité de croisement', 'part-arm': 'Bras de palettisation', 'part-stock': 'Pile de palettes', 'part-exit': 'Enlèvement des pièces',
};
const structureNames: Record<NonNullable<Entity['structure']>, string> = {
  wall: 'Mur du plan', floor: 'Sol du plan', ceiling: 'Plafond du plan', lintel: 'Linteau du plan', door: 'Porte du plan',
  pillar: 'Pilier du plan', light: 'Lumière du plan', trigger: 'Déclencheur du plan',
};
const displayNames = { text: 'texte', symbol: 'symbole', texture: 'image', artwork: 'œuvre', document: 'document' } as const;

/** What the selected entity is, in plain words (« Interrupteur », « Affichage · document », « Décor du kit · Table »). */
export function entityKind(entity: Entity): string {
  if (entity.slime) return 'Slime';
  const mechanism = entity.mechanism;
  // An imported model (docs/37): its name, then the mechanism it plays.
  if (entity.importedModel) {
    const model = knownModel(entity.importedModel)?.label ?? 'absent de ce navigateur (dessiné avec le kit)';
    return mechanism && mechanism.type !== 'articulated' ? `Modèle importé · ${model} · ${mechanismNames[mechanism.type]}` : `Modèle importé · ${model}`;
  }
  if (mechanism?.type === 'decal') return `Affichage · ${displayNames[mechanism.content]}`;
  if (mechanism?.type === 'item' && mechanism.disk) return 'Disquette';
  if (mechanism?.type === 'speaker' && entity.soundPurpose === 'ambience') return 'Ambiance sonore';
  if (mechanism?.type === 'light') return mechanism.kind === 'spot' ? 'Lumière · spot' : 'Lumière';
  // A picture projector lit on command carries a lamp: it stays a projector for the author.
  if (mechanism && !(mechanism.type === 'lamp' && isProjector(entity.model))) return mechanismNames[mechanism.type];
  if (entity.window) return 'Fenêtre du plan';
  if (entity.structure) return structureNames[entity.structure];
  if (entity.form) return `Forme paramétrique · ${formLabel(entity.form.shape)}`;
  const character = characterOf(entity);
  if (character) return `Personnage · ${character.name}`;
  if (entity.model) return `Décor du kit · ${kitAssets[entity.model].label}`;
  if (entity.shape === 'ramp') return 'Rampe';
  if (entity.shape === 'stairs') return 'Escalier';
  return entity.surface ? 'Bloc à matériau' : 'Bloc';
}

/** A light prop the gripper may carry: not solid, 45 cm at most (both hands), no mechanism, not part of the plan. */
export function grabEligible(entity: Entity): boolean {
  return !entity.mechanism && !entity.structure && !entity.solid && Math.max(...entity.size) <= HOLD_MAX.both;
}

/** What the inspector shows for one selected entity: only the settings that apply to it. */
export interface InspectorProfile {
  /** Textured material by face: texture, tint, pattern, roughness, emission, metal. */
  readonly material: boolean;
  /** Plain body colour (kit models, mechanisms, boxes without a material, text and symbol of a display). */
  readonly color: boolean;
  /** Display content (text, symbol, picture, artwork, document) and its game settings (reveal, clue). */
  readonly marking: boolean;
  /** Signal wiring: the entity has an input or an output. */
  readonly signals: boolean;
  /** Reading view (E): any entity but the floor-plan structure and lights. */
  readonly reading: boolean;
}

export function inspectorProfile(entity: Entity): InspectorProfile {
  const mechanism = entity.mechanism;
  const type = mechanism?.type;
  const descriptor = type ? ports[type] : undefined;
  return {
    material: materialRefusal(entity) === undefined,
    // A light's colour is its light (light section). A display's colour paints its text or
    // symbol; pictures, artworks and documents carry their own colours.
    color: mechanism?.type === 'decal' ? !entity.surface && (mechanism.content === 'text' || mechanism.content === 'symbol')
      : type !== 'light' && !entity.surface,
    marking: type === 'decal',
    // A slime starts and obeys reactions without a mechanism (SLIME-2).
    signals: Boolean(entity.slime || entity.companion || entity.courier || descriptor && (descriptor.interactive || descriptor.output || Object.keys(descriptor.inputs ?? {}).length)),
    reading: !entity.structure && type !== 'light',
  };
}

/**
 * Whether the inspector keeps the look of `entity` (lot C1): the floor plan's walls, floors and
 * ceilings, and the plain construction volumes (block, ramp, stairs) that have no model of their
 * own. Anything else is an object whose look is its model, edited in Meshs.
 */
export function isConstruction(entity: Entity): boolean {
  return Boolean(entity.structure) || (!entity.model && !entity.mechanism && !entity.importedModel);
}

/**
 * The kind under which the inspector remembers its folds (docs/103) : every wall shares its folds,
 * every screen its own, and nothing selected (the level) its own as well. A chair stays a chair
 * once R-01 may carry it (PORTER-1): the folds do not jump when the author chooses.
 */
export function foldKind(entity: Entity | undefined): string {
  if (!entity) return 'level';
  if (entity.structure) return `structure-${entity.structure}`;
  if (entity.form) return `form-${entity.form.shape}`;
  if (entity.mechanism && !(entity.mechanism.type === 'push-block' && (entity.model || entity.importedModel))) return `mechanism-${entity.mechanism.type}`;
  if (entity.importedModel) return 'imported';
  if (entity.model) return 'decor';
  if (entity.slime) return 'slime';
  return entity.surface ? 'block-material' : 'block';
}

/** The lift that opens this door, on a landing or of its cabin, when the cabin stops. */
export const landingLift = (entities: readonly Entity[], id: string) =>
  entities.find(item => item.mechanism?.type === 'elevator' && item.mechanism.landings?.some(list => list.includes(id)));

/**
 * The folds (`data-remember`) closed until the author opens them, on top of the markup's default,
 * because the sheet already answers above (docs/139): the material of one wall, floor or ceiling of
 * a floor plan, whose covering is in the card of its room, and the signal of a display, seldom wired.
 */
export function foldedAtFirst(entity: Entity | undefined, planned: boolean, entities: readonly Entity[] = []): readonly string[] {
  // INSPECTEUR-11: a landing door has its lift to open it, nothing to wire first.
  if (entity?.mechanism?.type === 'door' && landingLift(entities, entity.id)) return entity.id.startsWith('plan-lift-') ? ['appearance', 'links'] : ['links'];
  if (planned && (entity?.structure === 'wall' || entity?.structure === 'floor' || entity?.structure === 'ceiling' || entity?.structure === 'lintel')) return ['appearance'];
  // INSPECTEUR-8: what the plan rebuilds itself (a lift's cabin and call plates) and an unseen volume have no look to choose first.
  if (planned && entity?.structure && (entity.mechanism?.type === 'zone' || entity.id.startsWith('plan-lift-'))) return ['appearance'];
  return entity?.mechanism?.type === 'decal' ? ['links'] : [];
}

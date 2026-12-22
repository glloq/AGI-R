import type { LightProfile } from '../light-budget';
import type { DesignProfile } from './profile';

export { DEFAULT_DESIGN_PROFILE, designProfileOf, designProfiles, resourceSettingsSchema, type DesignProfile, type ResourceSettings } from './profile';

/**
 * Design resource profiles and budgets of the Resource Monitor (docs/51, ADR 0095). Pure data:
 * no DOM, no rendering, no runtime import. The one registry of design thresholds: no other module
 * holds a figure of its own.
 *
 * A design profile is what the author builds the level for. It is NOT the player's graphics
 * profile (`eco`, `normal`, `fluid`), nor the profile the advisor proposes from a machine's
 * frame times (core/profile-advisor.ts), nor an engine setting of the level
 * (content/engine-settings.ts). Choosing one changes no content, mechanism, texture, shadow or
 * capability: it only changes the thresholds the level is checked against.
 */
/** Profiles with budgets (Libre keeps statistics and technical alerts only). */
export type BudgetedProfile = Exclude<DesignProfile, 'free'>;
export const budgetedProfiles = ['ultra-low', 'low-spec', 'balanced', 'standard'] as const satisfies readonly BudgetedProfile[];

/** What an author reads: the machine the level is built for (docs/51 § 5). */
export const designProfileLabels: Readonly<Record<DesignProfile, string>> = {
  'ultra-low': 'Très vieux PC', 'low-spec': 'PC modeste', balanced: 'PC moyen', standard: 'PC récent', free: 'Libre',
};
/** Short technical names of the profiles (ADR 0095), shown beside the readable ones. */
export const designProfileCodes: Readonly<Record<DesignProfile, string>> = {
  'ultra-low': 'Ultra Low', 'low-spec': 'Low Spec', balanced: 'Balanced', standard: 'Standard', free: 'Libre',
};
export const designProfileHints: Readonly<Record<DesignProfile, string>> = {
  'ultra-low': 'Compatibilité maximale avec les configurations anciennes (profil graphique Éco).',
  'low-spec': 'La référence du projet, par défaut : un portable de bureau d’il y a dix ans (profil Normal).',
  balanced: 'Niveaux un peu plus riches, toujours en profil Normal.',
  standard: 'Niveaux plus riches, pour les machines récentes d’entrée de gamme (profil Qualité).',
  free: 'Expérimentation : statistiques et alertes techniques seulement, sans seuil de conception.',
};

/**
 * Graphics profile of docs/03 a design profile is compared with: the light planner of that profile
 * says which lamps are dynamic or fixed (light-budget.ts) and which worst case of shadow maps the
 * contract announces. A design budget may be stricter than the runtime one (margin), never looser
 * without saying so (docs/51 § 4).
 */
export const RUNTIME_PROFILE: Readonly<Record<DesignProfile, LightProfile>> = {
  'ultra-low': 'eco', 'low-spec': 'normal', balanced: 'normal', standard: 'fluid', free: 'fluid',
};

/** Version of the thresholds below: bumped when a figure changes (no level data changes). */
export const RESOURCE_BUDGETS_VERSION = 2;

export const resourceCategories = ['gpu', 'cpu', 'memory', 'export'] as const;
export type ResourceCategory = typeof resourceCategories[number];
/** The same families in words (docs/51 § 5); the technical name stays in the tooltip. */
export const categoryPlain: Readonly<Record<ResourceCategory, string>> = { gpu: 'Affichage', cpu: 'Calcul', memory: 'Mémoire', export: 'Poids' };
export const categoryHints: Readonly<Record<ResourceCategory, string>> = {
  gpu: 'Affichage (GPU) : ce que la carte graphique dessine à chaque image.',
  cpu: 'Calcul (CPU) : animations, objets mobiles, capteurs et calculs de visée.',
  memory: 'Mémoire : textures, formes 3D et ombres chargées pour le niveau.',
  export: 'Poids (export) : ce que le joueur télécharge pour ce niveau.',
};

export type MetricUnit = 'count' | 'triangles' | 'calls' | 'KiB' | 'MiB' | 'MB' | 'per-tick' | 'depth';

/**
 * Where a metric is read: `scenario`, what is active at once around the robot (its room and the
 * rooms seen through the openings); `level`, everything resident or exported for the level.
 */
export type MetricReach = 'scenario' | 'level';

export interface MetricDefinition {
  readonly id: string;
  /** Technical name (details table, docs). */
  readonly label: string;
  /** Name in plain words, shown first. */
  readonly plain: string;
  /** What is too much, as the end of a sentence (« trop d’objets à dessiner »). */
  readonly excess: string;
  readonly category: ResourceCategory;
  readonly unit: MetricUnit;
  readonly reach: MetricReach;
  /** Design budgets; absent: informative only (never saturates the score). */
  readonly budgets?: Readonly<Record<BudgetedProfile, number>>;
  /**
   * Figure of the performance contract (docs/03) for the graphics profile compared: checked in
   * every design profile, Libre included. Exceeding it is an alert of the contract, not a design
   * opinion; where a design budget is looser than it, the contract alert still shows (docs/51 § 4).
   */
  readonly contract?: Readonly<Partial<Record<LightProfile, number>>>;
  /** What the figure counts, in one sentence (shown in the modal). */
  readonly method: string;
}

const b = (ultra: number, low: number, balanced: number, standard: number) =>
  ({ 'ultra-low': ultra, 'low-spec': low, balanced, standard }) as const;

/**
 * Initial design budgets (docs/51 § 4). Indicative: calibrated by measures through an ADR, never
 * silently. Compared with docs/03 (Éco 30k / Normal 75k / Qualité 200k main triangles, 50 / 100 /
 * 200 main draw calls, 128 MiB of textures in Normal, < 10 Mo first download), they keep a margin.
 */
export const METRICS = [
  { id: 'gpu.triangles', label: 'Triangles visibles (passe principale)', plain: 'Triangles visibles', excess: 'trop de triangles visibles', category: 'gpu', unit: 'triangles', reach: 'scenario', budgets: b(20_000, 50_000, 80_000, 120_000),
    contract: { eco: 30_000, normal: 75_000, fluid: 200_000 },
    method: 'Triangles des objets de la salle et des salles vues par ses ouvertures, robot compris ; recensés dans la scène (chaque instance compte).' },
  { id: 'gpu.draw-calls', label: 'Draw calls (passe principale)', plain: 'Objets dessinés', excess: 'trop d’objets à dessiner', category: 'gpu', unit: 'calls', reach: 'scenario', budgets: b(60, 100, 160, 250),
    contract: { eco: 50, normal: 100, fluid: 200 },
    method: 'Maillages de la salle et de ses voisines ; le décor statique compte un appel par matériau, comme une fois fusionné en jeu. Sans élimination hors champ : majorant.' },
  { id: 'gpu.materials', label: 'Matériaux uniques actifs', plain: 'Matériaux différents', excess: 'trop de matériaux différents', category: 'gpu', unit: 'count', reach: 'scenario', budgets: b(20, 40, 60, 80),
    method: 'Matériaux distincts des objets actifs (un matériau partagé compte une fois).' },
  { id: 'gpu.textures', label: 'Textures uniques actives', plain: 'Textures différentes', excess: 'trop de textures différentes', category: 'gpu', unit: 'count', reach: 'scenario', budgets: b(20, 40, 60, 100),
    method: 'Textures distinctes des matériaux actifs (une texture partagée compte une fois).' },
  { id: 'gpu.lights', label: 'Lumières dynamiques actives', plain: 'Lampes calculées en direct', excess: 'trop de lampes calculées en direct', category: 'gpu', unit: 'count', reach: 'scenario', budgets: b(2, 6, 6, 8),
    contract: { eco: 2, normal: 6, fluid: 6 },
    method: 'Lampes calculées par pixel dans le profil graphique comparé (lampes à ombre en Éco, toutes en Normal et Qualité, ADR 0149) et lampe du robot. Les lampes sans ombre d’Éco passent par l’éclairage fixe.' },
  { id: 'gpu.fixed-lights', label: 'Lampes à éclairage fixe', plain: 'Lampes simples (éclairage fixe)', excess: 'beaucoup de lampes simples', category: 'gpu', unit: 'count', reach: 'scenario',
    method: 'Lampes éclairées aux sommets, hors budget par pixel (docs/engine/22) ; au-delà de 8 à la fois, elles suivent le robot.' },
  { id: 'gpu.decorative-shadows', label: 'Ombres dynamiques décoratives', plain: 'Ombres décoratives', excess: 'trop d’ombres décoratives', category: 'gpu', unit: 'count', reach: 'scenario', budgets: b(0, 2, 2, 3),
    method: 'Lampes ponctuelles à ombre (six vues par carte) et ombre de lampe du robot imposée hors salle sombre. Les spots d’indice ne sont jamais comptés ici.' },
  { id: 'gpu.gameplay-shadows', label: 'Ombres indispensables (indices)', plain: 'Ombres d’indice', excess: 'des ombres d’indice', category: 'gpu', unit: 'count', reach: 'scenario',
    method: 'Spots à ombre : l’indice de la salle, gardé dans tous les profils. Jamais réduit par une recommandation.' },
  { id: 'gpu.shadow-maps', label: 'Cartes d’ombre au pire cas', plain: 'Ombres au pire moment', excess: 'trop d’ombres à la fois', category: 'gpu', unit: 'count', reach: 'level',
    contract: { eco: 5, normal: 6, fluid: 6 },
    method: 'Plan d’éclairage du manifeste (compileLevel) dans le profil graphique comparé, trois projections réservées comprises (docs/03).' },
  { id: 'gpu.render-targets', label: 'Cibles de rendu et écrans', plain: 'Écrans et projections', excess: 'trop d’écrans et de projections', category: 'gpu', unit: 'count', reach: 'level', budgets: b(4, 6, 8, 10),
    method: 'Créneaux de projection du robot (3 s’il est permis), projecteurs fixes, écrans de consoles et caméras de surveillance.' },
  { id: 'gpu.triangles-resident', label: 'Triangles résidents', plain: 'Formes 3D chargées', excess: 'trop de formes 3D chargées', category: 'gpu', unit: 'triangles', reach: 'level', budgets: b(60_000, 150_000, 250_000, 400_000),
    method: 'Triangles des géométries uniques du niveau (une géométrie partagée par vingt instances compte une fois).' },
  { id: 'cpu.animations', label: 'Animations simultanées', plain: 'Animations en même temps', excess: 'trop d’animations en même temps', category: 'cpu', unit: 'count', reach: 'scenario', budgets: b(15, 30, 45, 60),
    method: 'Objets animés par un clip (et ce qui les suit) et convoyeurs : ce qui peut bouger en même temps.' },
  { id: 'cpu.skeletal', label: 'Animations squelettiques actives', plain: 'Modèles articulés animés', excess: 'trop de modèles articulés animés', category: 'cpu', unit: 'count', reach: 'scenario', budgets: b(1, 3, 4, 6),
    method: 'Modèles importés articulés (pièces et clips du GLB).' },
  { id: 'cpu.bodies', label: 'Corps physiques dynamiques', plain: 'Objets mobiles', excess: 'trop d’objets mobiles', category: 'cpu', unit: 'count', reach: 'scenario', budgets: b(10, 25, 40, 60),
    contract: { eco: 5, normal: 15, fluid: 30 },
    method: 'Mécanismes mobiles (portes, glissières, ascenseurs, blocs poussés, articulés) et objets saisissables.' },
  { id: 'cpu.raycasts', label: 'Raycasts par image de jeu (estimés)', plain: 'Calculs de visée', excess: 'trop de calculs de visée', category: 'cpu', unit: 'per-tick', reach: 'scenario', budgets: b(15, 30, 50, 80),
    method: 'Estimation : robot 4, laser 8 (branches max), capteur de lumière 1 par lampe de la salle + 1, capteur d’orientation 1, caméra de surveillance 2.' },
  { id: 'cpu.continuous', label: 'Logiques continues actives', plain: 'Mécanismes surveillés en continu', excess: 'trop de mécanismes surveillés en continu', category: 'cpu', unit: 'count', reach: 'scenario', budgets: b(15, 30, 50, 80),
    method: 'Mécanismes vérifiés à chaque tick (capteurs, zones, plaques, temporisations, convoyeurs, lasers…). Les portes logiques ne réagissent qu’aux signaux et ne comptent pas.' },
  { id: 'cpu.links', label: 'Liaisons de signaux', plain: 'Liaisons de signaux', excess: 'beaucoup de liaisons', category: 'cpu', unit: 'count', reach: 'level',
    method: 'Liens du niveau (événementiels) ; aucune limite au nombre d’énigmes.' },
  { id: 'cpu.chain', label: 'Profondeur de la chaîne de signaux', plain: 'Longueur des chaînes de signaux', excess: 'des chaînes de signaux longues', category: 'cpu', unit: 'depth', reach: 'level',
    method: 'Plus longue chaîne entre une source et un élément non lu (manifeste du niveau).' },
  { id: 'memory.gpu', label: 'Mémoire GPU estimée', plain: 'Mémoire graphique', excess: 'trop de mémoire graphique', category: 'memory', unit: 'MiB', reach: 'level', budgets: b(48, 96, 128, 192),
    method: 'Textures uniques + géométries uniques + cartes d’ombre au pire cas ; estimation, la mémoire réelle du pilote n’est pas lisible.' },
  { id: 'memory.textures', label: 'Mémoire textures', plain: 'Mémoire des textures', excess: 'des textures trop lourdes', category: 'memory', unit: 'MiB', reach: 'level', budgets: b(24, 48, 80, 128),
    contract: { normal: 128 },
    method: 'Textures uniques en RGBA8, chaîne de mipmaps comprise (textureBytes).' },
  { id: 'memory.geometry', label: 'Mémoire géométrique', plain: 'Mémoire des formes 3D', excess: 'des formes 3D trop lourdes', category: 'memory', unit: 'MiB', reach: 'level', budgets: b(8, 16, 32, 48),
    method: 'Tampons d’attributs et d’index des géométries uniques (dédupliqués).' },
  { id: 'memory.shadow-maps', label: 'Cartes d’ombre', plain: 'Mémoire des ombres', excess: 'des ombres trop lourdes', category: 'memory', unit: 'MiB', reach: 'level',
    method: 'Cartes d’ombre au pire cas à la taille du profil graphique comparé : 5 octets par texel (profondeur et attache de couleur), six faces de demi-côté par lampe ponctuelle, 512² pour la lampe du robot.' },
  { id: 'export.size', label: 'Export joueur compressé', plain: 'Poids à télécharger', excess: 'un niveau trop lourd à télécharger', category: 'export', unit: 'MB', reach: 'level', budgets: b(5, 10, 15, 20),
    method: 'Salle « pour le jeu » compressée (gzip) + textures importées + modèles importés. Sans compression mesurée : taille brute (majorant).' },
  { id: 'export.dependencies', label: 'Dépendances exportées', plain: 'Fichiers importés', excess: 'beaucoup de fichiers importés', category: 'export', unit: 'count', reach: 'level',
    method: 'Textures et modèles importés que la salle nomme.' },
  { id: 'export.audio-recipes', label: 'Sons personnalisés', plain: 'Sons personnalisés', excess: 'trop de sons personnalisés', category: 'export', unit: 'count', reach: 'level', budgets: b(12, 24, 40, 64),
    // SONS-8 (docs/148, ADR 0220): R-01 alone has 32 sounds to choose; one weighs 0.1 to 0.3 KiB and its
    // samples are made once, in the profile's cache. The top profile meets the schema's cap (64).
    method: 'Nombre de réglages de synthèse enregistrés dans le niveau. Ce budget ne compte pas les voix simultanées.' },
  { id: 'export.audio-size', label: 'Réglages audio', plain: 'Taille des réglages audio', excess: 'trop de données audio', category: 'export', unit: 'KiB', reach: 'level', budgets: b(3, 6, 10, 16),
    // SO-V5: a 6-layer recipe weighs ≈ 0.6 KiB; the old 0.25–1 KiB turned red at two variants
    // for no running cost (docs/76, point 9). SONS-8 doubles it with
    // the number of sounds. The top profile meets the schema's cap (16 KiB).
    method: 'Taille JSON brute des réglages de synthèse, sans fichier audio ni estimation de la mémoire Web Audio.' },
  { id: 'export.audio', label: 'Sources audio', plain: 'Sources sonores', excess: 'trop de sources sonores', category: 'export', unit: 'count', reach: 'level', budgets: b(4, 8, 12, 16),
    method: 'Haut-parleurs (mélodies synthétisées, aucun fichier audio dans le moteur).' },
] as const satisfies readonly MetricDefinition[];

export type MetricId = typeof METRICS[number]['id'];

const byId = new Map<string, MetricDefinition>(METRICS.map(metric => [metric.id, metric]));
export function metricDefinition(id: MetricId): MetricDefinition {
  return byId.get(id)!;
}

/** Design budget of a metric in a profile; undefined when the metric is informative or the profile is Libre. */
export function designBudget(id: MetricId, profile: DesignProfile): number | undefined {
  if (profile === 'free') return undefined;
  return metricDefinition(id).budgets?.[profile];
}

/** Thresholds of the colour code (docs/51 § 5): utilisation in percent. */
export const STATE_THRESHOLDS = { watch: 70, near: 85, over: 100 } as const;

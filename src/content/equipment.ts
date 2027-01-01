/**
 * Equipment of the « Tracés » rail (lots CO-7 and CO-8, docs/67): speakers and cameras already
 * in the engine, listed with how each is tied to the logic of the level (wires or reactions).
 */
import { damageWords } from './laser-damage';
import { shownText } from './live-text';
import { lineName } from './conveyor-line';
import { reactionEntities, type Reaction } from './reactions';
import type { Memory } from './reactions';
import { artworkNames } from './surface-materials';
import { ziaTintWords, type ZiaTint } from './zia-screens';
import { aiCast, type AiCastId } from './ai-cast';
import { puzzleWords, tableKey } from './puzzles';
import { catalogue, MINI_GAMES } from './mini-games';
import { cabinetKey, GENERATIONS, PROFILES } from './mini-game-generations';
import { TABLE_KINDS } from './tables/kinds';
import { TABLE_WORDS } from './tables/words';
import { kitAssets } from './kit-catalog';
import type { KitAssetId } from './asset-kit';
import { CANVASES, PROJECTORS, projectorIds } from './projectors';
import { clipNames, type ClipId } from './screen-clips';
import { MOBILE_ROBOTS } from './mobile-robots';
import { courierWords, type Courier } from './couriers';
import type { Entity } from './room';
import { DRESSING_ROOMS, dressings } from './dressed-prefabs';

export type EquipmentFamily = 'light' | 'stairs' | 'ambience' | 'speaker' | 'camera' | 'actuator' | 'display' | 'machine' | 'projector' | 'industry' | 'level' | 'platform' | 'belt' | 'robot' | 'minigame' | 'enemy' | 'furnishing';

/** Headings of « Industrie », the ready lines first, then the sections of the catalogue's family (docs/182). */
const ARMS = 'Bras d’atelier';
const READY = 'Lignes prêtes';
const MAKE = 'Fabriquer et transformer';
const CHECK = 'Contrôler et trier';
const PACK = 'Emballer et palettiser';
const POWER = 'Commande, énergie et sécurité';

/** Models under one heading: value and name on the tile. */
const under = (group: string, entries: readonly (readonly [string, string])[]): EquipmentModel[] => entries.map(([value, label]) => ({ value, label, group }));

export interface EquipmentModel {
  readonly value: string;
  readonly label: string;
  /** Heading the model is shown under (lot LAMPES-1: where the lamp goes). */
  readonly group?: string;
  /** A second line under the name, and more on hover. */
  readonly detail?: string;
  readonly hint?: string;
}

/** Lamps of one place: a kit model takes its catalogue name unless one is given. */
const lamps = (group: string, entries: readonly (readonly [string, string?])[]): EquipmentModel[] => entries.map(([value, label]) => ({
  value, group, label: label ?? kitAssets[value.slice(4) as KitAssetId]?.label ?? value,
}));

export const EQUIPMENT: Readonly<Record<EquipmentFamily, {
  readonly name: string;
  /** One line under the tool's name; `help`, longer, on hover. */
  readonly short: string;
  readonly help: string;
  readonly types: readonly string[];
  /** Models of the kit that belong to the family whatever their mechanism (screens, machines). */
  readonly assets?: readonly string[];
  /** A display belongs here when it shows text on this background (the screen of lot CO-2). */
  readonly background?: string;
  readonly models: readonly EquipmentModel[];
  /** What the author does next in « Orchestrer »: what commands a speaker, what a camera commands. */
  readonly next?: 'do' | 'when';
  readonly unlinked?: string;
}>> = {
  // Lot LUMIERE-1b (greg's notes 23 and 28): every lamp of the level in one tool, next to the
  // glowing lines; posed like the catalogue's (ceiling, wall, floor, on an object).
  light: {
    name: 'Lampes',
    short: 'Cliquez une lampe, puis sa place dans la vue, ou glissez-la.',
    help: 'Toutes les lampes du jeu, rangées par endroit : cliquez-en une, puis sa place dans la vue (celles du plafond vont au plafond au-dessus), ou glissez-la. Couleur, puissance, portée et état de départ se règlent dans l’inspecteur, sans recharger la vue.',
    types: ['light', 'lamp'],
    // Lot LAMPES-1 (greg 2026-12-18): every lamp of the kit, by where it goes.
    models: [
      ...lamps('Au plafond', [['ceiling-light', 'Plafonnier'], ['kit:led-panel'], ['kit:downlight'], ['kit:cage-lamp'], ['kit:neon-tube'], ['kit:twin-tube'], ['kit:lamp-strip']]),
      ...lamps('Suspendues', [['kit:lamp-bulb'], ['kit:pendant-cone'], ['kit:pendant-globe'], ['kit:pendant-dish'], ['kit:pendant-batten'], ['kit:grow-lamp'], ['kit:hanging-neon']]),
      ...lamps('Aux murs', [['kit:lamp-wall'], ['kit:uv-lamp', 'Lampe UV'], ['kit:safelight']]),
      ...lamps('Au sol et sur les meubles', [['kit:lamp-floor'], ['kit:exam-lamp'], ['kit:desk-lamp'], ['kit:architect-lamp'], ['kit:magnifier-lamp'], ['kit:floor-nightlight']]),
      ...lamps('Spots et signaux', [['spot-light', 'Spot orientable'], ['lamp', 'Voyant'], ['kit:rotating-beacon']]),
    ],
    next: 'do',
    unlinked: 'Reste dans son état de départ',
  },
  // Lot OUTILS-2 (greg 2026-12-18): changing height, in « Architecture » next to the rooms and doors;
  // the ways between storeys (stair cores, stairs, lifts) drawn above by the room tool (ESC-1).
  stairs: {
    name: 'Escaliers et ascenseurs',
    short: 'Pour changer de hauteur dans une même pièce.',
    help: 'Ci-dessous : escaliers, rampes et plateformes posés dans une pièce pour changer de hauteur. Pour relier des étages : « Ascenseur à étages » ou « Cage d’escalier » au-dessus, un clic dans la vue.',
    types: ['elevator'],
    models: [
      { value: 'stairs', label: 'Escalier' },
      { value: 'kit:stairs', label: 'Escalier du kit' },
      { value: 'prefab:ramp', label: 'Rampe' },
      { value: 'lift', label: 'Plateforme élévatrice' },
    ],
    next: 'do',
  },
  // Lot AMBIANCES-1 (note 25): the room's continuous sounds, one point each, heard within its reach.
  ambience: {
    name: 'Ambiances sonores',
    short: 'Un son continu de la pièce, entendu dans sa portée.',
    help: 'Un son continu du niveau (ventilation, machines, eau, serveurs…) : un point invisible posé sur un mur ou un objet, entendu dans sa portée, assourdi derrière les murs. Portée, volume et son se règlent dans l’inspecteur ou l’atelier Sons.',
    types: [],
    models: [
      { value: 'ambience:ventilation', label: 'Ventilation' },
      { value: 'ambience:machine', label: 'Machine' },
      { value: 'ambience:serveurs', label: 'Salle de serveurs' },
      { value: 'ambience:eau', label: 'Eau qui coule' },
      { value: 'ambience:vent', label: 'Vent' },
      { value: 'ambience:bourdon', label: 'Bourdon grave' },
      { value: 'ambience:tapis', label: 'Tapis roulant' },
    ],
  },
  speaker: {
    name: 'Haut-parleurs',
    short: 'Dit une annonce, une mélodie ou un indice quand on le déclenche.',
    help: 'Une annonce, une mélodie ou un indice dit à voix haute quand on le déclenche.',
    types: ['speaker'],
    models: [
      { value: 'speaker', label: 'Haut-parleur mural' },
      { value: 'kit:pa-horn', label: 'Pavillon' },
      { value: 'kit:ceiling-speaker', label: 'Haut-parleur de plafond' },
      { value: 'kit:intercom', label: 'Interphone' },
    ],
    next: 'do',
    unlinked: 'Seulement quand R-01 appuie sur E',
  },
  camera: {
    name: 'Caméras',
    short: 'Elle donne un signal quand elle voit R-01.',
    help: 'Elle balaie son champ et donne un signal quand elle voit R-01. Trois styles : orientable et boule au mur, dôme tournant au plafond ; le style se change dans l’inspecteur (Modèle).',
    types: ['security-camera'],
    models: [
      { value: 'security-camera', label: 'Caméra orientable' },
      { value: 'kit:ball-camera', label: 'Caméra boule' },
      { value: 'kit:ptz-dome', label: 'Caméra dôme tournante' },
    ],
    next: 'when',
    unlinked: 'Ne commande rien encore',
  },
  // Lot CO-1: posters and papers, with what each says and whether it is a clue.
  display: {
    name: 'Affiches et papiers',
    short: 'Leur texte se change dans l’inspecteur.',
    help: 'Texte simple à poser sur n’importe quel objet, affiches, plaques, panneaux, consignes, post-it et documents : leur texte se change dans l’inspecteur.',
    types: ['decal'],
    models: [
      ...under('Textes et papiers', [['text-plain', 'Texte simple (sans fond)'], ['poster-notice', 'Consigne'], ['post-it', 'Post-it'], ['sheet-a4', 'Feuille A4'], ['document', 'Document'], ['photo', 'Photo'], ['plan', 'Plan technique']]),
      ...under('Affiches', [['poster-title', 'Affiche à titre'], ['poster-banner', 'Affiche à bandeau'], ['poster-boxed', 'Affiche encadrée'], ['poster-alert', 'Alerte'], ['poster-info', 'Information'], ['poster', 'Affiche R-01'], ['hanging-poster', 'Affiche suspendue']]),
      ...under('Panneaux et plaques', [['poster-sign', 'Panneau'], ['sign-exit', 'Sortie'], ['sign-first-aid', 'Premiers secours'], ['sign-info', 'Information'], ['sign-wc', 'Toilettes'], ['sign-fire', 'Incendie'], ['sign-warning', 'Danger'], ['sign-forbidden', 'Interdit'], ['plate-wall', 'Plaque murale'], ['plate-door', 'Plaque de porte']]),
      ...under('Tableaux', [['board-white', 'Tableau blanc'], ['board-slate', 'Ardoise'], ['board-cork', 'Liège'], ['board-picture', 'Toile avec image']]),
      ...under('Posés sur un meuble ou au sol', [['desk-tent', 'Chevalet'], ['desk-tilted', 'Plaque inclinée'], ['stand-a4', 'Pupitre A4'], ['rollup', 'Kakemono']]),
    ],
  },
  // Lot CO-2, reduced to flat screens by lot EC-1 (greg 2026-12-12): every screen here may serve ZIA,
  // show a still image or a few images in turn; computers, consoles and projectors stay in the catalogue.
  machine: {
    name: 'Écrans',
    short: 'Une IA, une image, une petite vidéo, ou rien.',
    help: 'Écrans plats : une IA (ZIA, Rouge, Bleu, Gris, Roux) peut s’y afficher ; sinon une image fixe, une petite vidéo (images qui défilent) ou rien. Le plan lumineux prend la taille qu’on veut. Tout se règle dans l’inspecteur.',
    types: [],
    assets: ['screen-plane', 'monitor', 'video-conference-screen', 'tv-stand', 'patient-monitor', 'room-booking-panel'],
    background: '#06140a',
    models: [
      // Lot Z-2: the screens where ZIA shows her face, the default of a screen laid by this tool.
      // ZIA-NOEUDS-9 (greg 2026-12-18): a plane of any size first; the wall of screens and the score
      // board left the list (the score board will be its own, much larger, later).
      { value: 'zia:screen-plane', label: 'Plan lumineux' },
      { value: 'zia:monitor', label: 'Écran plat' },
      { value: 'zia:video-conference-screen', label: 'Grand écran plat' },
      { value: 'zia:tv-stand', label: 'Écran sur pied' },
      { value: 'zia:room-booking-panel', label: 'Petit écran mural' },
      { value: 'screen-text', label: 'Écran à texte' },
    ],
  },
  // Lot PROJ-1 (greg 2026-12-21, docs/135): what throws a picture on a wall, the floor or a canvas.
  projector: {
    name: 'Projecteurs',
    short: 'Une image projetée sur ce qui est en face : mur, sol ou toile.',
    help: 'Une image, une petite vidéo, une animation ou une IA projetée sur ce qui est en face : mur, sol ou toile. Glissez un projecteur dans la vue, puis réglez l’image, sa taille et sa visée dans l’inspecteur. Sur une toile, l’image se cadre seule.',
    types: [],
    assets: [...projectorIds, ...Object.keys(CANVASES)],
    models: [
      ...projectorIds.map(id => ({ value: `projector:${id}`, label: PROJECTORS[id].label, group: PROJECTORS[id].group })),
      ...Object.entries(CANVASES).map(([id, canvas]) => ({ value: `kit:${id}`, label: canvas.label, group: 'Toiles' })),
    ].sort((a, b) => ['Au plafond', 'Sur un meuble ou au sol', 'Au mur', 'Toiles'].indexOf(a.group) - ['Au plafond', 'Sur un meuble ou au sol', 'Au mur', 'Toiles'].indexOf(b.group)),
  },
  // Outil Déco › Garniture (greg 2026-12-21): the kit's furniture, dropped with its objects, by the
  // room it is found in; how it is filled (bare, tidy, sparse, messy) is chosen in the inspector.
  furnishing: {
    name: 'Garniture',
    short: 'Meubles garnis ; leur garniture se choisit dans l’inspecteur.',
    help: 'Meubles garnis d’objets du kit, rangés par pièce : cliquez-en un, puis sa place dans la vue (ou glissez-le), puis choisissez sa garniture dans l’inspecteur (nue, rangée, clairsemée, en désordre). Un meuble nu du Catalogue se garnit aussi. Toute une pièce d’un coup : outil « Pièces », partie « Meubler ».',
    types: [],
    assets: Object.values(dressings).map(dressing => dressing.base).filter(base => !base.startsWith('form:')),
    models: DRESSING_ROOMS.flatMap(([group, keys]) => keys.map(key => ({ value: `prefab:${key}`, label: dressings[key]!.baseLabel, group }))),
  },
  // Lot CO-5: what moves in a workshop; its belts are under « Plateformes » (TAPIS-3, greg 2026-12-23).
  industry: {
    name: 'Industrie',
    short: 'Bras, machines de ligne et palettes.',
    help: 'Bras d’atelier (le bras jaune articulé : ses articulations s’animent dans Animer) et machines de ligne qui lavent, broient, pressent et peignent des pièces. Ce qui roule est dans « Plateformes » : onglets « Tapis » et « Robots ».',
    types: ['articulated', 'part-source', 'part-station', 'part-merge', 'part-arm', 'part-stock', 'part-exit'],
    assets: ['robot-arm', 'pallet-place'],
    models: [
      ...under(ARMS, [['prefab:robot-arm', 'Bras jaune articulé'], ['prefab:robot-arm-cell', 'Cellule de bras'], ['kit:robot-arm', 'Bras (décor)'], ['kit:stacker-arm', 'Bras de palettisation'], ['kit:fork-arm', 'Gros bras à fourches']]),
      ...under(READY, [['prefab:part-line', 'Petite ligne prête'], ['prefab:transfer-line', 'Deux tapis et un bras'], ['prefab:recycle-line', 'Broyer et presser'], ['prefab:saw-line', 'Scier et souder'], ['prefab:mold-line', 'Mouler et contrôler'], ['prefab:dice-line', 'Fabrique de dés'], ['prefab:check-line', 'Contrôle et rebuts'], ['prefab:unpack-line', 'Déballer et assembler'], ['prefab:pallet-line', 'Palettisation et AGV'], ['prefab:pack-line', 'Ligne de tri et d’emballage']]),
      ...under(MAKE, [['kit:part-chute', 'Arrivée de pièces'], ['kit:cube-molder', 'Presse à injecter'], ['kit:wash-tunnel', 'Tunnel de lavage'], ['kit:part-grinder', 'Broyeur'], ['kit:cube-press', 'Presse à cubes'], ['kit:paint-booth', 'Cabine de peinture'], ['kit:heat-tunnel', 'Four'], ['kit:cool-tunnel', 'Tunnel de refroidissement'], ['kit:polish-tunnel', 'Polisseuse'], ['kit:part-drill', 'Perceuse'], ['kit:part-rounder', 'Arrondisseuse'], ['kit:cube-saw', 'Scie à cubes'], ['kit:part-welder', 'Poste de soudure'], ['kit:part-assembler', 'Poste d’assemblage'], ['kit:laser-marker', 'Marqueur laser'], ['kit:dice-stamper', 'Marqueuse de dés'], ['kit:part-labeller', 'Étiqueteuse']]),
      ...under(CHECK, [['kit:check-gantry', 'Portique de contrôle'], ['kit:part-scale', 'Balance de contrôle'], ['kit:part-sensor', 'Capteur de pièces'], ['kit:count-display', 'Compteur de production'], ['kit:part-pusher', 'Pousseur de tri'], ['kit:part-gate', 'Vérin stoppeur'], ['kit:part-lift', 'Élévateur de pièces'], ['part-merge', 'Priorité de croisement'], ['part-exit', 'Enlèvement des pièces']]),
      ...under(PACK, [['kit:carton-opener', 'Déballeuse'], ['kit:carton-packer', 'Mise en carton'], ['kit:carton-strapper', 'Cercleuse'], ['kit:pallet-wrapper', 'Filmeuse'], ['kit:pallet-place', 'Emplacement de palette'], ['kit:pallet-stand', 'Pile de palettes'], ['kit:agv-dock', 'Station de charge d’AGV']]),
      ...under(POWER, [['kit:line-console', 'Terminal de ligne'], ['kit:panel-lamp', 'Voyant de pupitre'], ['kit:safety-mat', 'Tapis de sécurité'], ['kit:din-breaker', 'Disjoncteur'], ['kit:utility-post', 'Borne de branchement'], ['kit:hydraulic-unit', 'Centrale hydraulique'], ['kit:vacuum-unit', 'Centrale de vide'], ['kit:dust-collector', 'Dépoussiéreur']]),
    ],
    next: 'do',
  },
  // SLIME-3 (docs/147), then FINITION-9 (docs/190): who R-01 meets, friend or foe, in one place.
  enemy: {
    name: 'Personnages',
    short: 'Ceux que R-01 rencontre : ils le voient et réagissent.',
    help: 'Z-PET le jouet, le robot chien, CLERK à son guichet, les slimes et les robots mobiles. Ce qu’ils font quand R-01 arrive, les touche ou s’en va se règle dans l’inspecteur ; leurs mouvements et leurs humeurs, dans « Personnages » ; ce qu’ils déclenchent, dans « Orchestrer ».',
    types: ['z-pet', 'clerk'],
    assets: Object.keys(MOBILE_ROBOTS),
    models: [
      ...under('Compagnons', [['z-pet', 'Z-PET'], ['kit:quadruped', 'Robot chien']]),
      ...under('Contrôle', [['clerk', 'Guichet de CLERK']]),
      ...under('Ennemis', [['slime', 'Slime']]),
      // Also in « Plateformes »: one looks for them here too (docs/238).
      ...under('Robots mobiles', [['kit:robot-vacuum', 'Aspirateur'], ['kit:drone', 'Drone'], ['kit:agv', 'AGV'], ['kit:pallet-agv', 'AGV porte-palette'], ['kit:pallet-truck', 'Camion autonome']]),
    ],
    next: 'when',
    unlinked: 'Ne déclenche rien encore',
  },
  // RANGEMENT-1 (docs/182): where R-01 starts, goes on after a fall, recharges and ends the level. The
  // « Sortie » of « Affiches » is only a sign (LIENS-5).
  level: {
    name: 'Départ et sortie',
    short: 'Où R-01 démarre, reprend, se recharge et finit.',
    help: 'La capsule d’où R-01 démarre (une seule par niveau), la station où il se recharge, le point d’où il repart après une chute, le point « Fin du niveau », invisible en jeu, qui termine le niveau quand R-01 passe dessus. CLERK, qui contrôle R-01 avant d’ouvrir un passage, est dans « Personnages ».',
    types: ['capsule', 'exit'],
    models: [
      { value: 'capsule', label: 'Capsule de départ' },
      { value: 'capsule-station', label: 'Station de recharge' },
      { value: 'checkpoint', label: 'Point de reprise' },
      { value: 'exit', label: 'Fin du niveau' },
    ],
    next: 'do',
  },
  // Lot CO-4 (first part): what carries R-01 up and down, from the engine's elevator and ramps.
  platform: {
    name: 'Plateformes',
    short: 'Sauter, glisser ou tomber.',
    help: 'Plateformes, parcours, tremplins, pièges et trous noirs : sauter, glisser, ou tomber. Onglets « Tapis » (ce qui porte R-01 et les caisses) et « Robots » (ce qui se déplace seul). Les ascenseurs et rampes sont dans « Escaliers et ascenseurs ».',
    types: [],
    assets: ['floor-grating', 'roof-walkway'],
    models: [
      ...under('Plateformes', [['form:platform', 'Plateforme robot'], ['form:platform:human', 'Plateforme humaine'], ['kit:floor-grating', 'Caillebotis'], ['kit:roof-walkway', 'Passerelle']]),
      ...under('Parcours prêts', [['prefab:course-steps', 'Escalier de plateformes'], ['prefab:platform-path', 'Chemin de plateformes'], ['prefab:course-bridge', 'Pont sur un trou'], ['prefab:course-jumps', 'Salle de sauts']]),
      ...under('Sauter, glisser, tomber', [['prefab:springboard', 'Tremplin'], ['prefab:platform-jacks-3', 'Plateforme à 3 vérins'], ['prefab:platform-jacks-6', 'Plateforme à 6 vérins'], ['prefab:slide', 'Toboggan'], ['pit', 'Trou noir']]),
    ],
    next: 'do',
  },
  // Lot TAPIS-3 (greg 2026-12-23): every belt in one place, the second tab of « Plateformes »; the
  // line drawn by points comes first (apps/conveyor-tool.ts), then the pieces laid ready.
  belt: {
    name: 'Tapis roulants',
    short: 'Ou un tapis tout prêt, à glisser dans la vue.',
    help: 'Un tapis droit posé d’un clic : au sol (R-01 y monte en roulant, il se prolonge depuis sa fiche) ou sur pieds, à hauteur de caisse. Taille, vitesse, sens et aspect se règlent dans l’inspecteur.',
    types: ['conveyor'],
    models: [
      { value: 'floor-belt', label: 'Tapis au sol' },
      { value: 'conveyor', label: 'Convoyeur sur pieds' },
    ],
    next: 'do',
  },
  // Lot TAPIS-3 (greg 2026-12-23): the robots of the kit that travel (docs/133), third tab of « Plateformes ».
  robot: {
    name: 'Robots mobiles',
    short: 'Posez-en un, puis donnez-lui un trajet dans l’inspecteur.',
    help: 'Robots qui se déplacent seuls : glissez-en un dans la vue, puis « Déplacement » dans l’inspecteur lui fait suivre des points. R-01 peut monter sur les plateaux plats (AGV).',
    types: [],
    assets: Object.keys(MOBILE_ROBOTS),
    models: [
      { value: 'kit:quadruped', label: 'Robot chien' },
      { value: 'kit:drone', label: 'Drone' },
      { value: 'kit:robot-vacuum', label: 'Aspirateur' },
      { value: 'kit:agv', label: 'AGV' },
      { value: 'kit:pallet-agv', label: 'AGV porte-palette' },
      { value: 'kit:pallet-truck', label: 'Camion autonome' },
    ],
    next: 'do',
  },
  // Lot AC-4 (docs/93, greg 2026-12-13): everything R-01 uses to set something going, one piece at a
  // time (what ties them is made in « Orchestrer » and the Logic). Replaces « Énigmes » (its ready
  // puzzles stay in the catalogue) and « Objets et socles ».
  actuator: {
    name: 'Actionneurs',
    short: 'Ce qu’ils commandent se choisit dans « Liens », à droite.',
    help: 'Ce que R-01 utilise pour actionner quelque chose : objets à ramasser et socles, boutons, interrupteurs, leviers, digicode, zones de détection, caisses à pousser. Ce qu’ils commandent se choisit dans « Liens », dans l’inspecteur ; une suite d’actions s’écrit dans « Orchestrer ».',
    types: ['item', 'socket', 'switch', 'timed-button', 'step-button', 'counter', 'lever', 'crank', 'selector', 'keypad', 'terminal', 'zone', 'plate', 'weight-plate', 'light-sensor', 'facing-sensor', 'receiver', 'push-block'],
    models: [
      ...under('Boutons et interrupteurs', [['kit:wall-button', 'Bouton mural'], ['kit:button-square', 'Bouton carré'], ['kit:button-triangle', 'Bouton triangle'], ['kit:button-round', 'Bouton rond'], ['timed-button', 'Bouton temporisé'], ['step-button', 'Bouton à crans'], ['counter', 'Bouton compteur (N appuis)'], ['kit:emergency-stop', 'Arrêt d’urgence'], ['switch', 'Interrupteur'], ['kit:wall-switch', 'Interrupteur mural'], ['kit:toggle-switch', 'Interrupteur à bascule'], ['kit:flat-switch', 'Interrupteur plat']]),
      ...under('Leviers, poignées et molettes', [['lever', 'Levier'], ['crank', 'Manivelle'], ['selector', 'Sélecteur rotatif'], ['kit:pull-handle', 'Poignée à tirer'], ['kit:thumbwheel', 'Molette crantée'], ['kit:handwheel', 'Volant à crans'], ['valve-turns', 'Vanne ronde à plusieurs tours'], ['two-hands', 'Commande à deux mains']]),
      ...under('Codes', [['kit:digicode', 'Digicode (code à taper)'], ['kit:keypad', 'Clavier à chiffres']]),
      ...under('Objets à prendre et socles', [['floppy', 'Disquette'], ['kit:card-reader', 'Lecteur de carte (fente) + carte'], ['kit:access-card', 'Carte d’accès'], ['kit:fuse-box', 'Boîte à fusible + fusible'], ['kit:fuse', 'Fusible'], ['kit:keyhole', 'Serrure + clé'], ['module', 'Module d’énergie (à saisir)'], ['kit:module-dock', 'Socle + module d’énergie'], ['portable', 'Objet à saisir']]),
      ...under('Détection, plaques et caisses', [['zone', 'Zone de détection (invisible)'], ['plate', 'Plaque au sol'], ['kit:foot-pedal', 'Pédale au sol'], ['weight-plate', 'Plaque de poids'], ['push-block', 'Caisse à pousser'], ['light-sensor', 'Capteur de lumière'], ['facing-sensor', 'Cible à viser (orientation)'], ['laser-target', 'Cible laser']]),
    ],
    next: 'when',
    unlinked: 'Ne commande rien encore',
  },
  // Lots E-7 and MJ-1, MJ-2 (docs/86): a screen whose game opens in the common 2D window, from the
  // easiest to the hardest for the player; solved, it gives its signal (a light, a door…).
  minigame: {
    name: 'Mini-jeux',
    short: 'Une borne d’arcade ou une table d’énigme ; son niveau se règle dans l’inspecteur.',
    help: 'Quatre générations de bornes, chacune avec ses propres jeux. Une borne a un seul jeu, choisi dans l’inspecteur. Chaque table d’énigme est un jeu de logique : portes logiques, optique, ombres, relais, engrenages… ; elle se monte avec les pièces de son tiroir. Une réussite active son signal.',
    types: [],
    // BORNES-1 (greg 2026-12-22): the cabinet, so its generation, is chosen here; its game in the inspector.
    models: [...GENERATIONS.map(id => {
      const games = catalogue(id).map(game => MINI_GAMES[game].label);
      return { value: `prefab:${cabinetKey(id)}`, label: PROFILES[id].label, group: 'Bornes', detail: `${games.length} jeux`, hint: games.join(', ') };
    }), { value: 'prefab:logic-table', label: 'Table à composants', group: 'Tables d’énigme', detail: 'ET, OU, NON…', hint: 'Le joueur pose des portes logiques et tire les fils pour obtenir le résultat demandé' },
    // TABLES-3 (greg 2026-12-25): one card a table, each its own game.
    ...TABLE_KINDS.map(kind => ({ value: `prefab:${tableKey(kind)}`, label: TABLE_WORDS[kind].label, group: 'Tables d’énigme', detail: TABLE_WORDS[kind].detail, hint: TABLE_WORDS[kind].hint }))],
    next: 'when',
    unlinked: 'Ne donne son signal à rien encore',
  },
};

interface EquipmentRoom {
  readonly conveyorLines?: readonly { readonly id: string }[] | undefined;
  readonly entities: readonly { readonly id: string; readonly parent?: string | undefined; readonly label?: string; readonly shape?: string; readonly soundPurpose?: string; readonly soundLoop?: { readonly kind: string; readonly gain?: number | undefined } | undefined; readonly soundReach?: number; readonly model?: string; readonly structure?: string; readonly grippable?: unknown; readonly physics?: { readonly material?: string | undefined } | undefined; readonly zia?: { readonly tint: string; readonly who?: AiCastId | undefined } | undefined; readonly screen?: { readonly show: string; readonly images?: readonly string[] | undefined; readonly clip?: ClipId | undefined } | undefined; readonly form?: { readonly shape: string; readonly params?: Readonly<Record<string, number>> } | undefined; readonly route?: { readonly mode: 'cycle' | 'signal' | 'auto'; readonly points?: readonly unknown[] } | undefined; readonly trap?: { readonly kind: 'collapse' | 'signal' | 'appear' } | undefined; readonly jacks?: { readonly count: number; readonly angle: number } | undefined; readonly slime?: { readonly temper: string; readonly asleep?: boolean | undefined; readonly patrol?: unknown; readonly laser?: string | undefined } | undefined; readonly courier?: Courier | undefined; readonly companion?: unknown; readonly spring?: { readonly height: number } | undefined; readonly size?: readonly number[]; readonly mechanism?: { readonly type: string; readonly message?: string; readonly item?: string; readonly disk?: unknown; readonly content?: string; readonly text?: string; readonly document?: { readonly title: string }; readonly artwork?: string; readonly texture?: string; readonly symbol?: string; readonly clue?: boolean; readonly reveal?: string; readonly textStyle?: { readonly background?: string }; readonly speed?: number; readonly axis?: string; readonly curve?: unknown; readonly on?: boolean; readonly travel?: unknown; readonly mode?: string; readonly grid?: unknown; readonly circuit?: unknown; readonly table?: unknown } | undefined }[];
  readonly links?: readonly { readonly from: string; readonly to: string }[] | undefined;
  readonly reactions?: readonly Pick<Reaction, 'when' | 'if' | 'do'>[] | undefined;
  readonly memories?: readonly Memory[] | undefined;
}

export interface EquipmentItem {
  readonly id: string;
  readonly label: string;
  /** A speaker's message, cut to a line. */
  readonly detail?: string;
  /** An object: the sockets waiting for it; a socket: the object it waits for (lot CO-9). */
  readonly pair?: string;
  /** Nothing pairs with it: no socket for the object, or the socket's object is missing. */
  readonly lonely?: boolean;
  readonly kind?: 'item' | 'socket';
  /** A display: a clue, revealed by the robot's lamp or a light. */
  readonly tags?: readonly string[];
  /** Wires into a speaker or out of a camera, and reactions that name it. */
  readonly wires: number;
  readonly reactions: number;
  /** Fixed, with nothing to tie (a parametric platform, lot P-0): no « unlinked » warning. */
  readonly fixed?: true;
  /** Pieces of a belt shown as one item (TAPIS-3), from its first to its last. */
  readonly pieces?: readonly string[];
  /** The line drawn by points it is, if any. */
  readonly line?: string;
  /** What a belt or a lift does while nothing commands it. */
  readonly alone?: string;
}

const PLATFORM_KIND_WORDS = ['carrée', 'ronde', 'en L', 'en marches', 'en pont'];
const PLATFORM_STYLE_WORDS = ['béton', 'caillebotis', 'bois', 'caisse', 'industriel'];

/** « 30 cm, en marches, bois » : what a parametric platform is, on one line. */
function platformWords(params: Readonly<Record<string, number>>) {
  const at = (list: readonly string[], value: number | undefined) => list[Math.min(list.length - 1, Math.max(0, Math.round(value ?? 0)))]!;
  return `${Math.round((params.h ?? 0.3) * 100)} cm, ${at(PLATFORM_KIND_WORDS, params.kind)}, ${at(PLATFORM_STYLE_WORDS, params.style)}`;
}

/** The equipment of a family in the room, with its ties to the logic. */
export function equipmentOf(room: EquipmentRoom | undefined, family: EquipmentFamily): EquipmentItem[] {
  if (!room) return [];
  const { types, next, assets, background } = EQUIPMENT[family];
  const named = (room.reactions ?? []).map(reaction => reactionEntities(reaction));
  // A text screen belongs to the screens, not to the posters.
  const screen = (entity: EquipmentRoom['entities'][number]) => entity.mechanism?.type === 'decal' && entity.mechanism.content === 'text' && entity.mechanism.textStyle?.background === EQUIPMENT.machine.background;
  // A screen with a mini-game is one of « Mini-jeux ».
  const game = (entity: EquipmentRoom['entities'][number]) => entity.mechanism?.type === 'terminal' && (entity.mechanism.grid ?? entity.mechanism.circuit ?? entity.mechanism.table) !== undefined;
  // AC-4: the volumes the plan and the tools make (a door's approach, a duct, a pit, a checkpoint) are no actuators.
  const plumbing = (entity: EquipmentRoom['entities'][number]) => entity.structure !== undefined || (entity.mechanism?.type === 'zone'
    && ['duct', 'fold', 'pit', 'checkpoint'].some(key => (entity.mechanism as Record<string, unknown>)[key] !== undefined));
  // AMBIANCES-1: an ambience point (a continuous sound of the room) is no speaker.
  const ambient = (entity: EquipmentRoom['entities'][number]) => entity.soundPurpose === 'ambience' && entity.soundLoop !== undefined;
  // The « Toboggan » of « Plateformes »: a ramp of ice, no stairs.
  const slide = (entity: EquipmentRoom['entities'][number]) => entity.structure === undefined && entity.shape === 'ramp' && entity.physics?.material === 'ice';
  // CONTROLE-1: whatever a tile of the tool poses is in the tool's list, a kit piece without mechanism too.
  const kit = new Set(EQUIPMENT[family].models.filter(model => model.value.startsWith('kit:')).map(model => model.value.slice(4)));
  const belongs = (entity: EquipmentRoom['entities'][number]) => (family === 'minigame' && game(entity))
    || (entity.structure === undefined && entity.model !== undefined && kit.has(entity.model) && !(family === 'actuator' && game(entity)))
    || (family === 'actuator' && entity.structure === undefined && entity.grippable !== undefined && entity.mechanism === undefined)
    || (family === 'ambience' && ambient(entity))
    || (entity.mechanism && types.includes(entity.mechanism.type) && !((family === 'industry' || family === 'belt') && entity.structure !== undefined) && !(family === 'speaker' && ambient(entity)) && !(family === 'display' && screen(entity)) && !(family === 'actuator' && (plumbing(entity) || game(entity))))
    || (family === 'enemy' && entity.slime !== undefined)
    || (entity.model !== undefined && assets?.includes(entity.model)) || (background !== undefined && screen(entity))
    || (family === 'furnishing' && ['shelving', 'worktable', 'cabinet', 'console', 'counter'].includes(entity.form?.shape ?? ''))
    || (family === 'platform' && (entity.form?.shape === 'platform' || (entity.mechanism?.type === 'zone' && ((entity.mechanism as { pit?: boolean }).pit === true || (entity.mechanism as { checkpoint?: boolean }).checkpoint === true))))
      // RANGEMENT-1: added from « Départ et sortie », also listed above with the course that brings one.
      || (family === 'level' && entity.mechanism?.type === 'zone' && (entity.mechanism as { checkpoint?: boolean }).checkpoint === true)
      // OUTILS-2: a stair or a ramp posed in the room (not those the plan builds).
      || (family === 'stairs' && entity.structure === undefined && entity.mechanism?.type !== 'conveyor' && (entity.shape === 'stairs' || entity.shape === 'ramp') && !slide(entity))
      // Lot P-4: springboards.
      || (family === 'platform' && (entity.spring !== undefined || slide(entity)));
  const found = room.entities.filter(belongs);
  const items = found.map(entity => {
    const mechanism = entity.mechanism ?? { type: '' };
    // A display (lot CO-1): what it shows, on one line.
    const shown = mechanism.type !== 'decal' ? undefined : mechanism.content === 'text' ? mechanism.text && shownText(mechanism.text, room.memories).replace(/\n/g, ' · ')
      : mechanism.content === 'document' ? mechanism.document?.title : mechanism.content === 'artwork' ? artworkNames[mechanism.artwork as keyof typeof artworkNames]
        : mechanism.content === 'symbol' ? `Symbole ${mechanism.symbol ?? ''}`.trim() : mechanism.texture?.startsWith('img-poster-') ? `Affiche du jeu « ${mechanism.texture.slice(11)} »` : 'Image';
    // A conveyor or an elevator (lots CO-5, CO-4): its speed, its run.
    const motion = mechanism.type === 'conveyor' ? `${String(Math.abs(mechanism.speed ?? 0)).replace('.', ',')} m/s ${mechanism.curve ? 'en virage' : `selon ${mechanism.axis ?? 'x'}`}${mechanism.on === false ? ', arrêté' : ''}`
      : mechanism.type === 'elevator' ? `Monte de ${String(typeof mechanism.travel === 'number' ? mechanism.travel : 0).replace('.', ',')} m${mechanism.mode === 'signal' ? ', sur commande' : mechanism.mode === 'cycle' ? ', en boucle' : ''}` : undefined;
    // A parametric platform (lot P-0): its height, form and style.
    const moves = entity.route ? { cycle: ', mobile', signal: ', mobile sur signal', auto: ', mobile (R-01 dessus)' }[entity.route.mode]
      : entity.jacks ? `, ${entity.jacks.count} vérins (${entity.jacks.angle}°)` : entity.trap ? { collapse: ', s’effondre', signal: ', disparaît sur signal', appear: ', apparaît sur signal' }[entity.trap.kind] : '';
    const platform = entity.form?.shape === 'platform' ? `${platformWords(entity.form.params ?? {})}${moves}` : undefined;
    const robot = family !== 'robot' && !(family === 'enemy' && entity.model !== undefined && entity.model in MOBILE_ROBOTS && entity.model !== 'quadruped') ? undefined : entity.courier ? courierWords(entity.courier, room.entities as readonly Entity[]) : entity.route ? `${{ cycle: 'Roule tout seul', signal: 'Part sur signal', auto: 'Part quand R-01 est dessus' }[entity.route.mode]}, ${entity.route.points?.length ?? 1} point${(entity.route.points?.length ?? 1) > 1 ? 's' : ''}` : 'À l’arrêt, sans trajet';
    const puzzle = family === 'actuator' || family === 'minigame' ? puzzleWords(entity as Parameters<typeof puzzleWords>[0]) : undefined;
    const slime = entity.slime ? `${entity.slime.temper === 'hunter' ? 'Chasseur' : 'Curieux'}${entity.slime.asleep ? ', endormi' : ''}${entity.slime.patrol ? ', patrouille' : ''}${entity.slime.laser ? ', canons laser' : ''}` : undefined;
    const spring = entity.spring ? `Lance R-01 à ${String(entity.spring.height).replace('.', ',')} m` : undefined;
    // AMBIANCES-1: a continuous sound, its reach and volume.
    const ambience = family === 'ambience' && entity.soundLoop ? `Portée ${String(entity.soundReach ?? 8).replace('.', ',')} m · volume ${Math.round((entity.soundLoop.gain ?? 1) * 100)} %` : undefined;
    const alone = mechanism.type === 'conveyor' ? (mechanism.on === false ? 'À l’arrêt, sans commande' : 'Tourne seul, sans commande')
      : mechanism.type === 'elevator' ? { signal: 'Attend une commande', cycle: 'Va et vient seul', auto: 'Part quand R-01 est dessus' }[mechanism.mode ?? 'cycle'] : undefined;
    // FINITION-9: a character acts by itself; nothing to tie before it is worth placing.
    const reacts = family !== 'enemy' || entity.slime || robot ? undefined : entity.model !== 'quadruped' || entity.companion ? 'Réagit seul à R-01' : 'Ne réagit pas à R-01';
    const shoots = entity.slime?.laser ? (damageWords(entity.slime) ? `Touché, R-01 perd ${damageWords(entity.slime)}` : 'Touché, R-01 est sonné') : undefined;
    const message = (ambience ?? puzzle ?? mechanism.message ?? shown ?? motion ?? robot ?? platform ?? spring ?? slime)?.trim();
    const label = (id: string) => { const found = room.entities.find(other => other.id === id); return found ? `« ${found.label || found.id} »` : undefined; };
    const kind = entity.mechanism?.type === 'item' ? 'item' as const : entity.mechanism?.type === 'socket' ? 'socket' as const : undefined;
    const sockets = kind === 'item' ? room.entities.filter(other => other.mechanism?.type === 'socket' && other.mechanism.item === entity.id).map(other => label(other.id)!) : [];
    const wanted = kind === 'socket' && entity.mechanism?.item ? label(entity.mechanism.item) : undefined;
    // A disk is read by a console, not set in a socket.
    const disk = kind === 'item' && entity.mechanism?.disk !== undefined;
    const pair = disk ? 'Se lit dans une console' : kind === 'item' ? (sockets.length ? `Se pose dans ${sockets.join(', ')}` : 'Aucun socle ne l’attend')
      : kind === 'socket' ? (wanted ? `Attend ${wanted}` : 'Son objet est introuvable') : undefined;
    return {
      id: entity.id,
      label: entity.label || entity.id,
      ...(message ? { detail: message.length > 48 ? `${message.slice(0, 47)}…` : message } : {}),
      ...(kind ? { kind, pair: pair!, lonely: kind === 'item' ? !disk && !sockets.length : !wanted } : {}),
      ...(entity.zia || entity.screen ? { tags: [
        ...(entity.screen ? [entity.screen.show === 'off' ? 'Éteint' : entity.screen.show === 'scores' ? 'Tableau des scores' : entity.screen.show === 'image' ? 'Image fixe' : entity.screen.show === 'clip' ? `Animation : ${clipNames[entity.screen.clip ?? 'countdown']}` : `Vidéo : ${entity.screen.images?.length ?? 0} images`] : []),
        // Lot IA-1: a screen of another AI of the cast says whom it shows.
        ...(entity.zia ? [entity.zia.who && entity.zia.who !== 'zia' ? `IA · ${aiCast[entity.zia.who].name}` : `ZIA · ${ziaTintWords[entity.zia.tint as ZiaTint] ?? ''}`] : []),
      ] } : {}),
      ...(mechanism.type === 'decal' ? { tags: [mechanism.clue ? 'Indice' : '', mechanism.reveal === 'robot-lamp' ? 'Lampe de R-01' : mechanism.reveal === 'light' ? 'Éclairé seulement' : ''].filter(Boolean) } : {}),
      ...(platform || spring ? { fixed: true as const } : {}),
      ...(alone ?? shoots ?? reacts ? { alone: (alone ?? shoots ?? reacts)! } : {}),
      wires: (room.links ?? []).filter(link => (next === 'do' ? link.to : link.from) === entity.id).length,
      reactions: named.filter(set => set.has(entity.id)).length,
    };
  });
  return family === 'belt' ? wholeBelts(room, found, items, named) : items;
}

/** The pieces of one belt (a line drawn by points, a floor belt gone on from its sheet) as one item. */
function wholeBelts(room: EquipmentRoom, found: EquipmentRoom['entities'], items: readonly EquipmentItem[], named: readonly ReadonlySet<string>[]): EquipmentItem[] {
  const byId = new Map(found.map(entity => [entity.id, entity]));
  const lineOf = (id: string) => room.conveyorLines?.find(line => id.startsWith(`${line.id}-`) && /^v?\d+$/.test(id.slice(line.id.length + 1)))?.id;
  const rootOf = (id: string) => {
    const seen = new Set<string>();
    for (let parent = byId.get(id)?.parent; parent && byId.has(parent) && !seen.has(id); parent = byId.get(id)?.parent) {
      seen.add(id);
      id = parent;
    }
    return id;
  };
  const belts = new Map<string, EquipmentItem[]>();
  for (const item of items) {
    const key = lineOf(item.id) ?? rootOf(item.id);
    belts.set(key, [...belts.get(key) ?? [], item]);
  }
  return [...belts].map(([key, parts]) => {
    const line = lineOf(parts[0]!.id);
    const first = parts.find(part => part.id === key) ?? parts[0]!;
    if (parts.length === 1 && !line) return first;
    const ids = new Set(parts.map(part => part.id));
    const speed = Math.abs(byId.get(first.id)?.mechanism?.speed ?? 0);
    const turns = parts.filter(part => byId.get(part.id)?.shape === 'curve').length;
    const straight = parts.length - turns;
    return {
      ...first,
      label: line ? lineName({ id: line }) : first.label,
      detail: `${straight} tronçon${straight > 1 ? 's' : ''}${turns ? `, ${turns} virage${turns > 1 ? 's' : ''}` : ''}, ${String(speed).replace('.', ',')} m/s`,
      pieces: parts.map(part => part.id),
      ...(line ? { line } : {}),
      wires: parts.reduce((sum, part) => sum + part.wires, 0),
      reactions: named.filter(set => [...ids].some(id => set.has(id))).length,
    };
  });
}

/** One line on how an item is tied, or the warning of its family. */
export function equipmentTie(item: EquipmentItem, family: EquipmentFamily): string {
  const parts = [
    item.wires ? `${item.wires} fil${item.wires > 1 ? 's' : ''}` : '',
    item.reactions ? `${item.reactions} réaction${item.reactions > 1 ? 's' : ''}` : '',
  ].filter(Boolean);
  return parts.length ? `Relié : ${parts.join(', ')}` : item.fixed ? '' : item.alone ?? EQUIPMENT[family].unlinked ?? '';
}

/** A name without what a tile adds to it: « (à saisir) », « + carte ». */
const bareName = (text: string) => text.replace(/\s*(\(.*?\)|\+.*$)/g, '').trim();

/**
 * The name an object takes when a tool's tile places it (FINITION-1, docs/190): « Caisse à pousser »
 * came as « Bloc poussable », so the author looked for it in every list. The tile's words win; a tile
 * that only shortens the object's name (« Alerte » for « Affiche d’alerte ») or details it leaves it.
 */
export function toolName(value: string, label: string): string {
  const tile = Object.values(EQUIPMENT).flatMap(spec => spec.models).find(model => model.value === value);
  if (!tile) return label;
  const [shown, own] = [bareName(tile.label), bareName(label)];
  const [a, b] = [shown.toLowerCase(), own.toLowerCase()];
  return a.includes(b) || b.includes(a) ? label : shown;
}

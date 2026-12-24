/**
 * Equipment of the « Tracés » rail (lots CO-7 and CO-8, docs/67): speakers and cameras already
 * in the engine, listed with how each is tied to the logic of the level (wires or reactions).
 */
import { reactionEntities, type Reaction } from './reactions';
import { artworkNames } from './surface-materials';
import { ziaTintWords, type ZiaTint } from './zia-screens';
import { aiCast, type AiCastId } from './ai-cast';
import { puzzleWords } from './puzzles';
import { catalogue, MINI_GAMES } from './mini-games';
import { cabinetKey, GENERATIONS, PROFILES } from './mini-game-generations';
import { kitAssets } from './kit-catalog';
import type { KitAssetId } from './asset-kit';
import { CANVASES, PROJECTORS, projectorIds } from './projectors';
import { clipNames, type ClipId } from './screen-clips';
import { MOBILE_ROBOTS } from './mobile-robots';
import { DRESSING_ROOMS, dressings } from './dressed-prefabs';

export type EquipmentFamily = 'light' | 'stairs' | 'ambience' | 'speaker' | 'camera' | 'actuator' | 'display' | 'machine' | 'projector' | 'industry' | 'platform' | 'belt' | 'robot' | 'minigame' | 'enemy' | 'furnishing';

/** Headings of the machines of a production line in « Industrie ». */
const LINE = 'Ligne de production';
const PALLETS = 'Palettes';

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
    short: 'Cliquez une lampe pour la poser, ou glissez-la dans la vue.',
    help: 'Toutes les lampes du jeu, rangées par endroit : un clic les pose au centre de la vue (celles du plafond au plafond au-dessus), ou glissez-les. Couleur, puissance, portée et état de départ se règlent dans l’inspecteur, sans recharger la vue.',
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
    help: 'Un son continu de la salle (ventilation, machines, eau, serveurs…) : un point invisible posé sur un mur ou un objet, entendu dans sa portée, assourdi derrière les murs. Portée, volume et son se règlent dans l’inspecteur ou l’atelier Sons.',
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
      { value: 'kit:ceiling-speaker', label: 'Plafonnier' },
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
      { value: 'kit:ptz-dome', label: 'Dôme tournant' },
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
      // Greg 2026-12-13: the plain text first, the easiest to lay on any object.
      { value: 'text-plain', label: 'Texte simple (sans fond)' },
      { value: 'poster-title', label: 'Affiche à titre' },
      { value: 'poster-notice', label: 'Consigne' },
      { value: 'poster-sign', label: 'Panneau' },
      { value: 'post-it', label: 'Post-it' },
      { value: 'sheet-a4', label: 'Feuille A4' },
      { value: 'plate-wall', label: 'Plaque murale' },
      { value: 'plate-door', label: 'Plaque de porte' },
      { value: 'desk-tent', label: 'Chevalet' },
      { value: 'desk-tilted', label: 'Plaque inclinée' },
      { value: 'stand-a4', label: 'Pupitre A4' },
      { value: 'rollup', label: 'Kakemono' },
      { value: 'hanging-poster', label: 'Affiche suspendue' },
      { value: 'board-white', label: 'Tableau blanc' },
      { value: 'board-slate', label: 'Ardoise' },
      { value: 'board-cork', label: 'Liège' },
      { value: 'board-picture', label: 'Toile avec image' },
      { value: 'sign-exit', label: 'Sortie' },
      { value: 'sign-first-aid', label: 'Premiers secours' },
      { value: 'sign-info', label: 'Information' },
      { value: 'sign-wc', label: 'Toilettes' },
      { value: 'sign-fire', label: 'Incendie' },
      { value: 'sign-warning', label: 'Danger' },
      { value: 'sign-forbidden', label: 'Interdit' },
      { value: 'poster-banner', label: 'Affiche à bandeau' },
      { value: 'poster-boxed', label: 'Affiche encadrée' },
      { value: 'poster-alert', label: 'Alerte' },
      { value: 'poster-info', label: 'Information' },
      { value: 'document', label: 'Document' },
      { value: 'poster', label: 'Affiche R-01' },
      { value: 'plan', label: 'Plan technique' },
      { value: 'photo', label: 'Photo' },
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
    help: 'Meubles garnis d’objets du kit, rangés par pièce : glissez-en un dans la vue (ou cliquez pour le poser au centre), puis choisissez sa garniture dans l’inspecteur (nue, rangée, clairsemée, en désordre). Un meuble nu du Catalogue se garnit aussi.',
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
      // Lot BRAS-JAUNE (greg 2026-12-21): the articulated arm of Complexe's animations, alone.
      { value: 'prefab:robot-arm', label: 'Bras jaune articulé' },
      { value: 'prefab:robot-arm-cell', label: 'Cellule de bras' },
      { value: 'kit:robot-arm', label: 'Bras (décor)' },
      // Lot USINE-1 (docs/161): the machines of the « Usine » map.
      { value: 'prefab:part-line', label: 'Petite ligne prête', group: LINE },
      { value: 'prefab:transfer-line', label: 'Deux tapis et un bras', group: LINE },
      { value: 'prefab:recycle-line', label: 'Broyer et presser', group: LINE },
      { value: 'prefab:saw-line', label: 'Scier et souder', group: LINE },
      { value: 'prefab:mold-line', label: 'Mouler et contrôler', group: LINE },
      { value: 'prefab:dice-line', label: 'Fabrique de dés', group: LINE },
      { value: 'prefab:check-line', label: 'Contrôle et rebuts', group: LINE },
      { value: 'prefab:unpack-line', label: 'Déballer et assembler', group: LINE },
      { value: 'prefab:pallet-line', label: 'Palettisation et AGV', group: LINE },
      { value: 'prefab:pack-line', label: 'Ligne de tri et d’emballage', group: LINE },
      { value: 'kit:part-chute', label: 'Arrivée de pièces', group: LINE },
      { value: 'kit:wash-tunnel', label: 'Tunnel de lavage', group: LINE },
      { value: 'kit:part-grinder', label: 'Broyeur', group: LINE },
      { value: 'kit:cube-press', label: 'Presse à cubes', group: LINE },
      { value: 'kit:paint-booth', label: 'Cabine de peinture', group: LINE },
      { value: 'kit:heat-tunnel', label: 'Four', group: LINE },
      { value: 'kit:cool-tunnel', label: 'Tunnel de refroidissement', group: LINE },
      { value: 'kit:polish-tunnel', label: 'Polisseuse', group: LINE },
      { value: 'kit:check-gantry', label: 'Portique de contrôle', group: LINE },
      { value: 'kit:part-drill', label: 'Perceuse', group: LINE },
      { value: 'kit:part-rounder', label: 'Arrondisseuse', group: LINE },
      { value: 'kit:laser-marker', label: 'Marqueur laser', group: LINE },
      { value: 'kit:part-labeller', label: 'Étiqueteuse', group: LINE },
      { value: 'kit:carton-opener', label: 'Déballeuse', group: LINE },
      { value: 'kit:cube-molder', label: 'Presse à injecter', group: LINE },
      { value: 'kit:cube-saw', label: 'Scie à cubes', group: LINE },
      { value: 'kit:dice-stamper', label: 'Marqueuse de dés', group: LINE },
      { value: 'kit:part-assembler', label: 'Poste d’assemblage', group: LINE },
      { value: 'kit:carton-packer', label: 'Mise en carton', group: LINE },
      { value: 'kit:carton-strapper', label: 'Cercleuse', group: LINE },
      { value: 'kit:pallet-wrapper', label: 'Filmeuse', group: LINE },
      { value: 'kit:part-pusher', label: 'Pousseur de tri', group: LINE },
      { value: 'kit:part-gate', label: 'Vérin stoppeur', group: LINE },
      { value: 'kit:part-welder', label: 'Poste de soudure', group: LINE },
      { value: 'kit:part-scale', label: 'Balance de contrôle', group: LINE },
      { value: 'kit:part-lift', label: 'Élévateur de pièces', group: LINE },
      { value: 'kit:safety-mat', label: 'Tapis de sécurité', group: LINE },
      { value: 'kit:part-sensor', label: 'Capteur de pièces', group: LINE },
      { value: 'kit:count-display', label: 'Compteur de production', group: LINE },
      { value: 'kit:din-breaker', label: 'Disjoncteur', group: LINE },
      { value: 'kit:utility-post', label: 'Borne de branchement', group: LINE },
      { value: 'kit:hydraulic-unit', label: 'Centrale hydraulique', group: LINE },
      { value: 'kit:vacuum-unit', label: 'Centrale de vide', group: LINE },
      { value: 'kit:dust-collector', label: 'Dépoussiéreur', group: LINE },
      { value: 'kit:line-console', label: 'Terminal de ligne', group: LINE },
      { value: 'kit:panel-lamp', label: 'Voyant de pupitre', group: LINE },
      { value: 'part-merge', label: 'Priorité de croisement', group: LINE },
      { value: 'part-exit', label: 'Enlèvement des pièces', group: LINE },
      { value: 'kit:stacker-arm', label: 'Bras de palettisation', group: PALLETS },
      { value: 'kit:fork-arm', label: 'Gros bras à fourches', group: PALLETS },
      { value: 'kit:pallet-place', label: 'Emplacement de palette', group: PALLETS },
      { value: 'kit:pallet-stand', label: 'Pile de palettes', group: PALLETS },
      { value: 'kit:agv-dock', label: 'Station de charge d’AGV', group: PALLETS },
    ],
    next: 'do',
  },
  // SLIME-3 (docs/147): what goes after R-01, where an author looks for an opponent.
  enemy: {
    name: 'Ennemis',
    short: 'Ils suivent R-01 ou patrouillent.',
    help: 'Slimes qui guettent R-01, le suivent, le cherchent et sautent. Leur caractère, leur vue, leurs sauts et leur patrouille se règlent dans l’inspecteur ; ce qui se passe quand ils touchent R-01, dans « Orchestrer ».',
    types: [],
    models: [{ value: 'slime', label: 'Slime' }],
    next: 'when',
    unlinked: 'Ne déclenche rien encore',
  },
  // Lot CO-4 (first part): what carries R-01 up and down, from the engine's elevator and ramps.
  platform: {
    name: 'Plateformes',
    short: 'Sauter, glisser ou tomber.',
    help: 'Plateformes, parcours, tremplins, pièges et trous noirs : sauter, glisser, ou tomber. Onglets « Tapis » (ce qui porte R-01 et les caisses) et « Robots » (ce qui se déplace seul). Les ascenseurs et rampes sont dans « Escaliers et ascenseurs ».',
    types: [],
    assets: ['floor-grating', 'roof-walkway'],
    models: [
      // Lot P-0: the parametric platform first (size, form, style and edges in the inspector).
      // Lot PF-1 (docs/92): for R-01 and for a person, two cards.
      { value: 'form:platform', label: 'Plateforme robot' },
      { value: 'form:platform:human', label: 'Plateforme humaine' },
      // Lot P-4 (greg answer 134): thrown up, slid down, carried along.
      // Lot P-5: courses in one click, every part changed in its own sheet afterwards.
      { value: 'prefab:course-steps', label: 'Escalier de plateformes' },
      // Lot PLATEFORMES-2 (note 41): a walkway by points, against the walls or on legs by itself.
      { value: 'prefab:platform-path', label: 'Chemin de plateformes' },
      { value: 'prefab:course-bridge', label: 'Pont sur un trou' },
      { value: 'prefab:course-jumps', label: 'Salle de sauts' },
      { value: 'prefab:springboard', label: 'Tremplin' },
      { value: 'prefab:slide', label: 'Toboggan' },
      // Lot P-3: under a platform or a trap, the hole that makes a fall count.
      { value: 'pit', label: 'Trou noir' },
      // Lot P-3b (greg answer 214): where R-01 goes on after a fall, once it went through it.
      { value: 'checkpoint', label: 'Point de reprise' },
      // LIENS-5 (docs/140): where the level ends; the « Sortie » of « Affiches » is only a sign.
      { value: 'exit', label: 'Sortie du niveau' },
      { value: 'kit:floor-grating', label: 'Caillebotis' },
      { value: 'kit:roof-walkway', label: 'Passerelle' },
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
      // Objects and their sockets (lot ACT-1, greg 2026-12-21): the actuator alone, no safe, door or
      // cabinet around it; a socket posed alone comes with its object.
      { value: 'floppy', label: 'Disquette' },
      { value: 'kit:card-reader', label: 'Lecteur de carte (fente) + carte' },
      { value: 'kit:access-card', label: 'Carte d’accès' },
      { value: 'kit:fuse-box', label: 'Boîte à fusible + fusible' },
      { value: 'kit:fuse', label: 'Fusible' },
      { value: 'kit:keyhole', label: 'Serrure + clé' },
      { value: 'module', label: 'Module d’énergie (à saisir)' },
      { value: 'kit:module-dock', label: 'Socle + module d’énergie' },
      { value: 'portable', label: 'Objet à saisir' },
      // Buttons and switches.
      { value: 'kit:wall-button', label: 'Bouton mural' },
      { value: 'kit:wall-switch', label: 'Interrupteur mural' },
      // Lot AC-8 (docs/93): three shapes of button, a toggle and a flat switch.
      { value: 'kit:button-square', label: 'Bouton carré' },
      { value: 'kit:button-triangle', label: 'Bouton triangle' },
      { value: 'kit:button-round', label: 'Bouton rond' },
      { value: 'kit:toggle-switch', label: 'Interrupteur à bascule' },
      { value: 'kit:flat-switch', label: 'Interrupteur plat' },
      { value: 'kit:emergency-stop', label: 'Arrêt d’urgence' },
      // Lot ACT-2: drawn again (kit lot 32); the lever, crank and selector turn their handle alone.
      { value: 'switch', label: 'Interrupteur' },
      { value: 'timed-button', label: 'Bouton temporisé' },
      { value: 'step-button', label: 'Bouton à crans' },
      { value: 'lever', label: 'Levier' },
      { value: 'crank', label: 'Manivelle' },
      { value: 'selector', label: 'Sélecteur rotatif' },
      // Lot ACT-4 (kit lot 33): new actuators on the mechanisms the engine plays.
      { value: 'counter', label: 'Bouton compteur (N appuis)' },
      { value: 'kit:pull-handle', label: 'Poignée à tirer' },
      { value: 'kit:thumbwheel', label: 'Molette crantée' },
      { value: 'kit:digicode', label: 'Digicode (code à taper)' },
      { value: 'kit:keypad', label: 'Clavier à chiffres' },
      { value: 'kit:handwheel', label: 'Volant à crans' },
      // Lot MAINS-7: held, it turns; both hands.
      { value: 'valve-turns', label: 'Vanne ronde à plusieurs tours' },
      { value: 'two-hands', label: 'Commande à deux mains' },
      // Detection.
      { value: 'zone', label: 'Zone de détection (invisible)' },
      { value: 'plate', label: 'Plaque au sol' },
      { value: 'kit:foot-pedal', label: 'Pédale au sol' },
      { value: 'weight-plate', label: 'Plaque de poids' },
      { value: 'light-sensor', label: 'Capteur de lumière' },
      { value: 'facing-sensor', label: 'Cible à viser (orientation)' },
      // LIENS-36 (docs/140): what the laser of R-01 lights up; it reads the beams of the optics too.
      { value: 'laser-target', label: 'Cible laser' },
      // Pushed by R-01.
      { value: 'push-block', label: 'Caisse à pousser' },
    ],
    next: 'when',
    unlinked: 'Ne commande rien encore',
  },
  // Lots E-7 and MJ-1, MJ-2 (docs/86): a screen whose game opens in the common 2D window, from the
  // easiest to the hardest for the player; solved, it gives its signal (a light, a door…).
  minigame: {
    name: 'Mini-jeux',
    short: 'Une borne d’arcade ou une table à composants ; le jeu se règle dans l’inspecteur.',
    help: 'Quatre générations de bornes, chacune avec ses propres jeux. Une borne a un seul jeu, choisi dans l’inspecteur. La table à composants demande de câbler des portes logiques. Une réussite active son signal.',
    types: [],
    // BORNES-1 (greg 2026-12-22): the cabinet, so its generation, is chosen here; its game in the inspector.
    models: [...GENERATIONS.map(id => {
      const games = catalogue(id).map(game => MINI_GAMES[game].label);
      return { value: `prefab:${cabinetKey(id)}`, label: PROFILES[id].label, group: 'Bornes', detail: `${games.length} jeux`, hint: games.join(', ') };
    }), { value: 'prefab:logic-table', label: 'Table à composants', group: 'Énigmes', detail: 'ET, OU, NON…', hint: 'Le joueur pose des portes logiques et tire les fils pour obtenir le résultat demandé' }],
    next: 'when',
    unlinked: 'Ne donne son signal à rien encore',
  },
};

interface EquipmentRoom {
  readonly conveyorLines?: readonly { readonly id: string }[] | undefined;
  readonly entities: readonly { readonly id: string; readonly parent?: string | undefined; readonly label?: string; readonly shape?: string; readonly soundPurpose?: string; readonly soundLoop?: { readonly kind: string; readonly gain?: number | undefined } | undefined; readonly soundReach?: number; readonly model?: string; readonly structure?: string; readonly zia?: { readonly tint: string; readonly who?: AiCastId | undefined } | undefined; readonly screen?: { readonly show: string; readonly images?: readonly string[] | undefined; readonly clip?: ClipId | undefined } | undefined; readonly form?: { readonly shape: string; readonly params?: Readonly<Record<string, number>> } | undefined; readonly route?: { readonly mode: 'cycle' | 'signal' | 'auto'; readonly points?: readonly unknown[] } | undefined; readonly trap?: { readonly kind: 'collapse' | 'signal' | 'appear' } | undefined; readonly slime?: { readonly temper: string; readonly asleep?: boolean | undefined; readonly patrol?: unknown; readonly laser?: string | undefined } | undefined; readonly spring?: { readonly height: number } | undefined; readonly size?: readonly number[]; readonly mechanism?: { readonly type: string; readonly message?: string; readonly item?: string; readonly disk?: unknown; readonly content?: string; readonly text?: string; readonly document?: { readonly title: string }; readonly artwork?: string; readonly texture?: string; readonly symbol?: string; readonly clue?: boolean; readonly reveal?: string; readonly textStyle?: { readonly background?: string }; readonly speed?: number; readonly axis?: string; readonly on?: boolean; readonly travel?: unknown; readonly mode?: string; readonly grid?: unknown; readonly circuit?: unknown } | undefined }[];
  readonly links?: readonly { readonly from: string; readonly to: string }[] | undefined;
  readonly reactions?: readonly Pick<Reaction, 'when' | 'if' | 'do'>[] | undefined;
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
  const game = (entity: EquipmentRoom['entities'][number]) => entity.mechanism?.type === 'terminal' && (entity.mechanism.grid ?? entity.mechanism.circuit) !== undefined;
  // AC-4: the volumes the plan and the tools make (a door's approach, a duct, a pit, a checkpoint) are no actuators.
  const plumbing = (entity: EquipmentRoom['entities'][number]) => entity.structure !== undefined || (entity.mechanism?.type === 'zone'
    && ['duct', 'fold', 'pit', 'checkpoint'].some(key => (entity.mechanism as Record<string, unknown>)[key] !== undefined));
  // AMBIANCES-1: an ambience point (a continuous sound of the room) is no speaker.
  const ambient = (entity: EquipmentRoom['entities'][number]) => entity.soundPurpose === 'ambience' && entity.soundLoop !== undefined;
  const belongs = (entity: EquipmentRoom['entities'][number]) => (family === 'minigame' && game(entity))
    || (family === 'ambience' && ambient(entity))
    || (entity.mechanism && types.includes(entity.mechanism.type) && !((family === 'industry' || family === 'belt') && entity.structure !== undefined) && !(family === 'speaker' && ambient(entity)) && !(family === 'display' && screen(entity)) && !(family === 'actuator' && (plumbing(entity) || game(entity))))
    || (family === 'enemy' && entity.slime !== undefined)
    || (entity.model !== undefined && assets?.includes(entity.model)) || (background !== undefined && screen(entity))
    || (family === 'furnishing' && ['shelving', 'worktable', 'cabinet', 'console', 'counter'].includes(entity.form?.shape ?? ''))
    || (family === 'platform' && (entity.form?.shape === 'platform' || (entity.mechanism?.type === 'zone' && ((entity.mechanism as { pit?: boolean }).pit === true || (entity.mechanism as { checkpoint?: boolean }).checkpoint === true))))
      // OUTILS-2: a stair or a ramp posed in the room (not those the plan builds).
      || (family === 'stairs' && entity.structure === undefined && entity.mechanism?.type !== 'conveyor' && (entity.shape === 'stairs' || entity.shape === 'ramp'))
      // LIENS-5: the exit that ends the level sits beside the checkpoint.
      || (family === 'platform' && entity.mechanism?.type === 'exit')
      // Lot P-4: springboards.
      || (family === 'platform' && entity.spring !== undefined);
  const found = room.entities.filter(belongs);
  const items = found.map(entity => {
    const mechanism = entity.mechanism ?? { type: '' };
    // A display (lot CO-1): what it shows, on one line.
    const shown = mechanism.type !== 'decal' ? undefined : mechanism.content === 'text' ? mechanism.text?.replace(/\n/g, ' · ')
      : mechanism.content === 'document' ? mechanism.document?.title : mechanism.content === 'artwork' ? artworkNames[mechanism.artwork as keyof typeof artworkNames]
        : mechanism.content === 'symbol' ? `Symbole ${mechanism.symbol ?? ''}`.trim() : mechanism.texture?.startsWith('img-poster-') ? `Affiche du jeu « ${mechanism.texture.slice(11)} »` : 'Image';
    // A conveyor or an elevator (lots CO-5, CO-4): its speed, its run.
    const motion = mechanism.type === 'conveyor' ? `${String(Math.abs(mechanism.speed ?? 0)).replace('.', ',')} m/s selon ${mechanism.axis ?? 'x'}${mechanism.on === false ? ', arrêté' : ''}`
      : mechanism.type === 'elevator' ? `Monte de ${String(typeof mechanism.travel === 'number' ? mechanism.travel : 0).replace('.', ',')} m${mechanism.mode === 'signal' ? ', sur commande' : mechanism.mode === 'cycle' ? ', en boucle' : ''}` : undefined;
    // A parametric platform (lot P-0): its height, form and style.
    const moves = entity.route ? { cycle: ', mobile', signal: ', mobile sur signal', auto: ', mobile (R-01 dessus)' }[entity.route.mode]
      : entity.trap ? { collapse: ', s’effondre', signal: ', disparaît sur signal', appear: ', apparaît sur signal' }[entity.trap.kind] : '';
    const platform = entity.form?.shape === 'platform' ? `${platformWords(entity.form.params ?? {})}${moves}` : undefined;
    const robot = family !== 'robot' ? undefined : entity.route ? `${{ cycle: 'Roule tout seul', signal: 'Part sur signal', auto: 'Part quand R-01 est dessus' }[entity.route.mode]}, ${entity.route.points?.length ?? 1} point${(entity.route.points?.length ?? 1) > 1 ? 's' : ''}` : 'À l’arrêt, sans trajet';
    const puzzle = family === 'actuator' || family === 'minigame' ? puzzleWords(entity as Parameters<typeof puzzleWords>[0]) : undefined;
    const slime = entity.slime ? `${entity.slime.temper === 'hunter' ? 'Chasseur' : 'Curieux'}${entity.slime.asleep ? ', endormi' : ''}${entity.slime.patrol ? ', patrouille' : ''}${entity.slime.laser ? ', canons laser' : ''}` : undefined;
    const spring = entity.spring ? `Lance R-01 à ${String(entity.spring.height).replace('.', ',')} m` : undefined;
    // AMBIANCES-1: a continuous sound, its reach and volume.
    const ambience = family === 'ambience' && entity.soundLoop ? `Portée ${String(entity.soundReach ?? 8).replace('.', ',')} m · volume ${Math.round((entity.soundLoop.gain ?? 1) * 100)} %` : undefined;
    const alone = mechanism.type === 'conveyor' ? (mechanism.on === false ? 'À l’arrêt, sans commande' : 'Tourne seul, sans commande')
      : mechanism.type === 'elevator' ? { signal: 'Attend une commande', cycle: 'Va et vient seul', auto: 'Part quand R-01 est dessus' }[mechanism.mode ?? 'cycle'] : undefined;
    const shoots = entity.slime?.laser ? (entity.slime.laser === 'deadly' ? 'Touché, R-01 perd la partie' : 'Touché, R-01 est sonné') : undefined;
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
      ...(alone ?? shoots ? { alone: (alone ?? shoots)! } : {}),
      wires: (room.links ?? []).filter(link => (next === 'do' ? link.to : link.from) === entity.id).length,
      reactions: named.filter(set => set.has(entity.id)).length,
    };
  });
  return family === 'belt' ? wholeBelts(room, found, items, named) : items;
}

/** The pieces of one belt (a line drawn by points, a floor belt gone on from its sheet) as one item. */
function wholeBelts(room: EquipmentRoom, found: EquipmentRoom['entities'], items: readonly EquipmentItem[], named: readonly ReadonlySet<string>[]): EquipmentItem[] {
  const byId = new Map(found.map(entity => [entity.id, entity]));
  const lineOf = (id: string) => room.conveyorLines?.find(line => id.startsWith(`${line.id}-`) && /^\d+$/.test(id.slice(line.id.length + 1)))?.id;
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
    return {
      ...first,
      label: line ? `Tapis « ${line} »` : first.label,
      detail: `${parts.length} tronçon${parts.length > 1 ? 's' : ''}, ${String(speed).replace('.', ',')} m/s`,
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

import { CLERK_CODE, CLERK_REFUSAL } from './clerk';
import type { Mechanism } from './room';

/**
 * How the inspector edits every field of every mechanism (docs/34 § 7, lot INS-2): a French
 * label, a widget, units (degrees and percents shown, radians and fractions stored), and whether
 * the field is a fine setting. A field edited by a dedicated section of the inspector is
 * `custom`; one edited in another part of the panel is `elsewhere`, with that place. The type
 * below lists every key of every mechanism: a field added to the schema without saying how it is
 * edited does not compile (and tests/mechanism-fields.test.ts checks the schema itself).
 */
interface Base {
  readonly label: string;
  /** One line of help, shown as a tooltip. */
  readonly help?: string;
  /** Folded under « Réglages fins ». */
  readonly advanced?: boolean;
  /** Shown only when this holds (a cylindrical lens' power axis). */
  readonly when?: (mechanism: Mechanism) => boolean;
}
export type Field =
  | Base & { readonly kind: 'toggle'; readonly fallback?: boolean }
  | Base & {
    readonly kind: 'number'; readonly min: number; readonly max: number; readonly step: number; readonly unit?: string;
    /** Shown in degrees (stored in radians) or in percent (stored as a fraction). */
    readonly scale?: 'degrees' | 'percent'; readonly integer?: boolean;
    /** Value an absent optional field stands for; with `optional`, an empty field removes it. */
    readonly fallback?: number; readonly optional?: boolean;
  }
  | Base & { readonly kind: 'choice'; readonly options: readonly (readonly [string, string])[]; readonly none?: string; readonly fallback?: string }
  | Base & { readonly kind: 'text'; readonly maxLength: number; readonly identifier?: boolean; readonly suggest?: 'photo-clue-codes' | 'clips' | 'objective-steps' }
  | Base & { readonly kind: 'sequence'; readonly options: readonly (readonly [string, string])[]; readonly min: number; readonly max: number }
  /** A travel vector, as a direction and a distance (doors, sliders). */
  | Base & { readonly kind: 'travel' }
  /** Optional transmission of each colour channel (0–1 each). */
  | Base & { readonly kind: 'rgb' }
  | { readonly kind: 'custom'; readonly section: string }
  | { readonly kind: 'elsewhere'; readonly where: string };

type Fields<M> = { readonly [K in Exclude<keyof M, 'type'>]-?: Field };
export type MechanismFields = { readonly [T in Mechanism['type']]: Fields<Extract<Mechanism, { type: T }>> };

export const axisChoices = [['x', 'X (gauche-droite)'], ['y', 'Y (verticale)'], ['z', 'Z (avant-arrière)']] as const;
export const spectrumChoices = [['red', 'Rouge'], ['green', 'Vert'], ['blue', 'Bleu'], ['cyan', 'Cyan'], ['magenta', 'Magenta'], ['yellow', 'Jaune'], ['white', 'Blanc']] as const;
export const facingChoices = [['+x', 'Vers +X'], ['-x', 'Vers −X'], ['+y', 'Vers le haut'], ['-y', 'Vers le bas'], ['+z', 'Vers +Z'], ['-z', 'Vers −Z']] as const;
const axis = { kind: 'choice', label: 'Pivote autour de', options: axisChoices } as const;
const custom = (section: string) => ({ kind: 'custom', section }) as const;
const elsewhere = (where: string) => ({ kind: 'elsewhere', where }) as const;
/** Edited by « Ligne de production » (parts-panel.ts). */
const line = custom('Ligne de production');
const display = elsewhere('Apparence › Affichage');
const reveal = elsewhere('Fonctionnement › Visibilité et indice');
type NumberExtra = Partial<Base> & { optional?: boolean; fallback?: number };
const degrees = (label: string, min: number, max: number, extra: NumberExtra = {}) =>
  ({ kind: 'number', label, unit: '°', scale: 'degrees', min, max, step: 1, ...extra }) as const;
const metres = (label: string, min: number, max: number, extra: NumberExtra = {}) =>
  ({ kind: 'number', label, unit: 'm', min, max, step: 0.05, ...extra }) as const;
const percent = (label: string, min: number, max: number, extra: NumberExtra = {}) =>
  ({ kind: 'number', label, unit: '%', scale: 'percent', min, max, step: 1, ...extra }) as const;
const seconds = (label: string, min: number, max: number) => ({ kind: 'number', label, unit: 's', min, max, step: 0.1 }) as const;
/** A belt that takes its commands from the first one of its line shows none of its own (TAPIS-4). */
const leads = (mechanism: Mechanism) => mechanism.type !== 'conveyor' || mechanism.lead === undefined;
const startsOn = (label: string) => ({ kind: 'toggle', label }) as const;

export const mechanismFields: MechanismFields = {
  switch: { initial: custom('Interrupteur') },
  exit: { locked: custom('Fin du niveau'), walk: custom('Fin du niveau'), note: custom('Fin du niveau'), answer: custom('Fin du niveau'), mark: custom('Fin du niveau') },
  door: { travel: custom('Porte'), swing: custom('Porte'), seconds: seconds('Durée du mouvement (dessin)', 0, 10) },
  slider: {
    travel: { kind: 'travel', label: 'Ouverture' },
    positions: custom('Positions'),
    blocksLight: { kind: 'toggle', label: 'Arrête la lumière et les rayons' },
  },
  terminal: { prompt: custom('Terminal'), answers: custom('Terminal'), hint: custom('Terminal'), ghost: custom('Terminal'), grid: custom('Mini-jeu'), circuit: custom('Table à composants'), table: custom('Table d’énigme') },
  'boolean-select': {},
  'number-select': {},
  'to-number': {
    low: { kind: 'number', label: 'Valeur quand l’entrée est inactive', min: -9999, max: 9999, step: 0.1, help: 'Sans fil vers l’entrée, le bloc donne toujours cette valeur.' },
    high: { kind: 'number', label: 'Valeur quand l’entrée est active', min: -9999, max: 9999, step: 0.1 },
  },
  lamp: {},
  articulated: {},
  'photo-clue': { code: { kind: 'text', label: 'Code de l’indice', maxLength: 64, identifier: true, help: 'Un lecteur photo qui attend ce code s’active quand la photo de cet objet y est projetée.' } },
  'photo-reader': { code: { kind: 'text', label: 'Code attendu', maxLength: 64, identifier: true, suggest: 'photo-clue-codes', help: 'Le code d’un indice photo du niveau.' } },
  item: { carry: custom('Objet à collecter'), disk: custom('Disquette') },
  'ai-console': { power: custom('Terminal de ZIA'), faces: custom('Terminal de ZIA'), idle: custom('Terminal de ZIA'), accepts: custom('Terminal de ZIA'), greeting: custom('Terminal de ZIA') },
  socket: { item: custom('Socle') },
  not: {},
  and: {},
  or: { atLeast: { kind: 'number', label: 'Entrées actives qu’il faut', min: 1, max: 4, step: 1, integer: true, optional: true, fallback: 1, help: 'Le bloc est actif dès que ce nombre d’entrées le sont : 1 pour « au moins une », 2 pour « au moins deux parmi… ».' } },
  xor: {},
  sum: { operation: { kind: 'choice', label: 'Calcul', options: [['add', 'A + B'], ['subtract', 'A − B'], ['multiply', 'A × B'], ['min', 'Le plus petit'], ['max', 'Le plus grand']] } },
  compare: { mode: custom('Comparateur'), value: custom('Comparateur'), max: custom('Comparateur'), values: custom('Comparateur'), tolerance: custom('Comparateur') },
  plate: {},
  zone: { duct: custom('Conduit de ventilation'), fold: custom('Cage d’escalier du tank'), pit: custom('Trou noir'), checkpoint: custom('Point de reprise'), hold: custom('Trou noir'), fall: custom('Trou noir'),
    part: custom('Ligne de production'), partColor: custom('Ligne de production'), partMark: custom('Ligne de production'),
    vehicle: custom('Zone') },
  teleport: { axis: custom('Téléportation'), direction: custom('Téléportation'), target: custom('Téléportation'), turn: custom('Téléportation'), lost: custom('Téléportation') },
  capsule: {
    start: { kind: 'toggle', label: 'R-01 démarre dedans', help: 'Le niveau commence dans cette capsule fermée : un clic ou une commande de déplacement l’ouvre. Une seule par niveau.' },
    opening: { kind: 'choice', label: 'Ouverture', options: [['full', 'Totale (le capot monte)'], ['facade', 'Façade seule']] },
    openSeconds: seconds('Durée de l’ouverture', 0.5, 5),
    reserve: { kind: 'number', label: 'Réserve d’énergie', min: 0, max: 1000000, step: 10, unit: 'u', help: 'En unités de batterie : la capsule recharge R-01 tant qu’elle en a. Une batterie de 30 se recharge réserve ÷ 30 fois.' },
    rechargeSeconds: { ...seconds('Durée d’une recharge complète', 1, 9.9), advanced: true },
    light: { kind: 'toggle', label: 'Lumière douce une fois ouverte' },
    standUp: custom('Robot R-01'),
    raiseHead: custom('Robot R-01'),
  },
  'push-block': { weight: custom('Bloc à pousser'), step: custom('Bloc à pousser') },
  'weight-plate': { threshold: custom('Plaque de poids') },
  'facing-sensor': {
    range: metres('Portée', 0.05, 20),
    halfAngle: degrees('Demi-angle de visée', 0.1, 90),
  },
  'security-camera': {
    // Lot CM-1: range, aim, sweep and tilt are set on the two drawings of the camera's section.
    tilt: custom('Caméra'),
    coneColor: { kind: 'choice', label: 'Couleur du champ en jeu', options: [['red', 'Rouge'], ['amber', 'Ambre'], ['green', 'Vert'], ['blue', 'Bleu'], ['white', 'Blanc']], fallback: 'red' },
    range: metres('Portée', 0.5, 20),
    halfAngle: degrees('Demi-angle du champ', 3, 68),
    yaw: degrees('Orientation (milieu du balayage)', -90, 90, { help: 'Angle entre l’avant de la caméra et le milieu de son balayage.' }),
    pitch: degrees('Inclinaison vers le bas', 0, 80),
    sweep: degrees('Balayage de part et d’autre', 0, 171, { help: '0 : la caméra reste fixe.' }),
    period: seconds('Durée d’un aller-retour', 1, 120),
    track: { kind: 'toggle', label: 'Suit le robot quand elle le voit', fallback: true },
    cone: { kind: 'toggle', label: 'Le joueur voit son champ de vision', fallback: true, help: 'Cône translucide jusqu’au sol et aux murs, plus pâle au-delà de sa portée. Toujours visible dans le Lab ; décoché, le joueur ne le voit pas.' },
  },
  printer: {
    sheet: { kind: 'text', label: 'Feuille imprimée', maxLength: 64, identifier: true, help: 'Identifiant d’un marquage (document, texte) du niveau : caché jusqu’à l’impression.' },
    seconds: seconds('Durée de l’impression', 0.5, 30),
  },
  clerk: {
    code: { kind: 'text', label: 'Code affiché', maxLength: CLERK_CODE, help: 'Montré sur son afficheur quand le dossier est validé, jusqu’au départ de R-01 : lettres sans accent et chiffres. Vide : pas de code.' },
    range: metres('Distance d’accueil', 0.5, 4, { help: 'R-01 est reçu quand il se tient devant le comptoir, à moins de cette distance.' }),
    call: { kind: 'toggle', label: 'Attend que R-01 se présente (E)', fallback: false, help: 'Le contrôle ne commence qu’à l’appui sur E devant le comptoir. Décoché : dès que R-01 arrive ; E relance alors un dossier refusé.' },
    refusal: { kind: 'text', label: 'Ce qu’il dit quand il refuse', maxLength: CLERK_REFUSAL, help: 'Sous-titre du refus : dites au joueur ce qui manque. Vide : seulement « REFUSE » sur l’afficheur.' },
    shut: { kind: 'toggle', label: 'Referme derrière R-01', fallback: false, help: 'Une fois R-01 passé et éloigné de la porte ; il devra se présenter à nouveau. Décoché : le passage validé reste ouvert.' },
    exits: custom('Sorties'),
  },
  'z-pet': {
    range: metres('Distance où il voit R-01', 1, 6, { help: 'Il se réveille quand R-01 arrive à cette distance, le salue, et s’endort quand il reste seul.' }),
    calm: { kind: 'toggle', label: 'Ne bavarde pas tout seul', fallback: false, help: 'Il dit seulement bonjour et au revoir, et répond à E. Décoché : il parle aussi de lui-même toutes les 20 s quand R-01 est là.' },
    pitch: { kind: 'number', label: 'Hauteur de la voix', unit: 'demi-tons', min: -5, max: 5, step: 1, fallback: 0, advanced: true },
    pace: { kind: 'number', label: 'Débit', unit: '×', min: 0.7, max: 1.4, step: 0.05, fallback: 1, advanced: true, help: 'Vitesse de sa voix et de ses gestes.' },
    grain: percent('Grain de la voix et des moteurs', 0, 2, { fallback: 1, advanced: true, help: 'Le grésillement de sa vieille puce : 0 % voix propre, 100 % celle du prototype.' }),
  },
  speaker: {
    message: { kind: 'text', label: 'Message (sous-titre)', maxLength: 240, help: 'Affiché pendant l’annonce.' },
    tones: { kind: 'text', label: 'Notes (chiffres 0 à 9)', maxLength: 32, help: 'Une note par chiffre, du plus grave (0) au plus aigu (9), écrites aussi dans le sous-titre. Vide : aucune note.' },
    seconds: seconds('Durée minimale de l’annonce', 1, 30),
    tune: elsewhere('Sons › Mélodie'),
    music: elsewhere('Sons › Musique'),
    ai: elsewhere('ZIA › Réseau et haut-parleurs'),
  },
  'signal-timer': {
    mode: { kind: 'choice', label: 'Actif', options: [['hold', 'Après la durée, si l’entrée est restée active'], ['pulse', 'Pendant la durée, à chaque déclenchement'], ['repeat', 'Par intermittence : un cycle par durée']] },
    seconds: seconds('Durée', 0.1, 120),
  },
  count: {
    memory: custom('Nombre montré'),
    min: { kind: 'number', label: 'Minimum (valeur de départ)', min: -999, max: 999, step: 1, integer: true },
    max: { kind: 'number', label: 'Maximum', min: -999, max: 999, step: 1, integer: true },
    wrap: { kind: 'toggle', label: 'Reprend au minimum après le maximum' },
  },
  'game-state': {
    read: { kind: 'choice', label: 'Actif quand', options: [['started', 'Le niveau a commencé'], ['complete', 'Tous les objectifs sont atteints'], ['objective', 'Une étape des objectifs est atteinte']] },
    step: { kind: 'text', label: 'Identifiant de l’étape', maxLength: 64, identifier: true, suggest: 'objective-steps', when: mechanism => mechanism.type === 'game-state' && mechanism.read === 'objective', help: 'L’identifiant d’une étape des objectifs (Réglages du niveau › Objectifs) : la liste propose celles du niveau.' },
  },
  latch: { initial: startsOn('Active au départ') },
  'tick-delay': { initial: startsOn('Active au départ') },
  sequence: { steps: { kind: 'sequence', label: 'Ordre attendu des entrées', options: [['a', 'A'], ['b', 'B'], ['c', 'C']], min: 2, max: 16 } },
  counter: { presses: { kind: 'number', label: 'Nombre d’appuis', min: 2, max: 32, step: 1, integer: true } },
  'timed-button': { seconds: custom('Bouton temporisé') },
  selector: { axis, labels: custom('Positions du sélecteur'), face: custom('Positions du sélecteur') },
  'step-button': { count: custom('Crans du bouton'), labels: custom('Crans du bouton') },
  keypad: { digits: { kind: 'number', label: 'Chiffres au plus', min: 1, max: 6, step: 1, integer: true, help: 'Le clavier envoie le nombre tapé puis validé (0 avant).' } },
  projector: {
    radians: degrees('Direction', -401, 401, { help: 'Autour de la verticale ; « Viser une cible » la règle d’un clic dans la vue.' }),
    elevation: degrees('Inclinaison', -90, 90, { optional: true, fallback: 0 }),
    range: metres('Portée', 0.05, 100),
    controlled: { kind: 'toggle', label: 'Allumé seulement quand son entrée est active' },
  },
  'photo-projector': {
    radians: degrees('Direction', -401, 401, { help: 'Autour de la verticale : 0° projette vers le nord (−z), 90° vers l’est.' }),
    elevation: degrees('Inclinaison', -90, 90, { optional: true, fallback: 0 }),
    throwRatio: { kind: 'number', label: 'Rapport de projection', min: 0.6, max: 2.5, step: 0.05, help: 'Distance divisée par la largeur de l’image : 1,5 donne une image de 1 m de large à 1,5 m.' },
    controlled: { kind: 'toggle', label: 'Allumé seulement quand son entrée est active' },
  },
  receiver: {
    keep: { kind: 'toggle', label: 'Reste allumé après un tir laser', fallback: false, help: 'Décoché : un tir l’allume une demi-seconde, puis ce qu’il commande revient à zéro. Un rayon continu l’allume tant qu’il l’atteint.' },
    spectrum: { kind: 'choice', label: 'Couleur détectée', options: spectrumChoices, none: 'Toutes les couleurs' },
    threshold: { kind: 'number', label: 'Concentration minimale', min: 0, max: 16, step: 0.1, optional: true, fallback: 0, advanced: true,
      help: '0 : toute lumière ; une lentille ou un miroir concave concentre le faisceau jusqu’à 16.' },
  },
  'optical-filter': {
    spectrum: { kind: 'choice', label: 'Couleur laissée passer', options: spectrumChoices },
    controlled: { kind: 'toggle', label: 'En place seulement quand son entrée est active' },
    rgb: { kind: 'rgb', label: 'Transmission par canal (rouge, vert, bleu)', advanced: true, help: 'Remplace la couleur : densité neutre ou teinte sur mesure.' },
  },
  splitter: { axis, reflect: percent('Part réfléchie', 5, 95), positions: custom('Positions') },
  prism: { axis, deviation: degrees('Déviation', -85, 85), dispersion: degrees('Dispersion des couleurs', 0, 28, { advanced: true }), positions: custom('Positions') },
  aperture: {
    axis, diameter: metres('Ouverture', 0.01, 2),
    shape: { kind: 'choice', label: 'Forme de l’ouverture', options: [['circle', 'Ronde'], ['square', 'Carrée']] },
    positions: custom('Positions'),
  },
  'photo-matrix': { facing: custom('Matrice photosensible'), columns: custom('Matrice photosensible'), rows: custom('Matrice photosensible'), pattern: custom('Matrice photosensible') },
  crank: {
    axis, stops: { kind: 'number', label: 'Nombre de crans', min: 2, max: 32, step: 1, integer: true },
    perTurn: { kind: 'number', label: 'Crans par tour', min: 4, max: 32, step: 1, integer: true, optional: true, fallback: 8, help: 'Pour une vanne de plusieurs tours : 24 crans à 8 par tour font 3 tours. E maintenu la fait tourner, T dans l’autre sens.' },
    ends: { kind: 'toggle', label: 'Butée aux deux bouts (ne reboucle pas)' },
  },
  lever: { axis, detents: custom('Panneau du joueur') },
  gear: {
    axis,
    ratio: { kind: 'number', label: 'Multiplié par', min: -16, max: 16, step: 0.1, help: 'Le nombre reçu est multiplié par ce rapport (négatif : sens inverse), puis augmenté de l’ajout.' },
    offset: { kind: 'number', label: 'Puis ajouter', min: -1000, max: 1000, step: 1 },
    positions: custom('Positions'),
  },
  mirror: {
    axis,
    curvature: metres('Rayon de courbure', -20, 20, { optional: true, fallback: 0, advanced: true, help: '+ concave, − convexe, 0 plan.' }),
    reflectance: percent('Réflexion', 5, 100, { optional: true, fallback: 0.9, advanced: true }),
    gimbal: { kind: 'toggle', label: 'Cardan : l’entrée « tilt » l’incline', fallback: false },
    positions: custom('Positions'), tiltPositions: custom('Positions'),
  },
  lens: {
    axis,
    focal: metres('Focale', -20, 20, { help: '+ convergente, − divergente ; 5 cm au moins.' }),
    form: { kind: 'choice', label: 'Forme', options: [['spherical', 'Sphérique'], ['cylindrical', 'Cylindrique']] },
    power: { kind: 'choice', label: 'Puissance', options: [['horizontal', 'En travers (horizontale)'], ['vertical', 'En hauteur (verticale)']],
      when: mechanism => mechanism.type === 'lens' && mechanism.form === 'cylindrical' },
    transmission: percent('Transmission', 5, 100, { advanced: true }),
    positions: custom('Positions'),
  },
  elevator: {
    mode: { kind: 'choice', label: 'Fonctionnement', options: [['signal', 'Monte quand son entrée est active'], ['cycle', 'Va-et-vient permanent'], ['auto', 'Monte quand le robot est dessus']] },
    travel: metres('Course', 0.05, 100),
    speed: { kind: 'number', label: 'Vitesse', unit: 'm/s', min: 0.05, max: 5, step: 0.05 },
    dwell: seconds('Pause en haut et en bas', 0, 30),
    // ESC-3: set from the floor plan's lift (its storeys and panel), in « Escaliers et ascenseurs ».
    stops: custom('Arrêts'), fake: custom('Arrêts'), labels: custom('Arrêts'), calls: custom('Arrêts'), landings: custom('Arrêts'),
    // ASC-3: its landing doors close by themselves after this time (absent: open while it waits).
    doorTime: { kind: 'number', label: 'Portes ouvertes pendant', unit: 's', min: 1, max: 60, step: 0.5, optional: true, help: 'Les portes se referment seules après ce temps ; un appel à l’étage les rouvre. Vide : ouvertes tant que la cabine attend.' },
  },
  light: {
    kind: custom('Éclairage'), style: custom('Éclairage'), intensity: custom('Éclairage'), range: custom('Éclairage'), angle: custom('Éclairage'),
    yaw: custom('Éclairage'), pitch: custom('Éclairage'), on: custom('Éclairage'), shadows: custom('Éclairage'), lean: custom('Éclairage'),
  },
  'light-sensor': {
    robotLamp: { kind: 'toggle', label: 'Voit la lampe du robot' },
    projector: { kind: 'toggle', label: 'Voit les projections photo (robot ou projecteur à disquette, directes ou par miroirs)', fallback: false },
    spectrum: { kind: 'choice', label: 'Couleur détectée', options: spectrumChoices, none: 'Toutes les couleurs' },
  },
  decal: {
    facing: display, content: display, text: display, textStyle: display, symbol: display, texture: display, artwork: display, document: display, frame: display, support: display, cable: display, verso: display, board: display, fit: display, focus: display,
    match: custom('Écran de superposition'), clue: reveal, reveal, light: reveal,
  },
  animation: {
    clip: { kind: 'text', label: 'Animation commandée', maxLength: 64, identifier: true, suggest: 'clips', help: 'Identifiant d’une animation du niveau (mode « Animer »).' },
    mode: { kind: 'choice', label: 'Commande', fallback: 'trigger', options: [['trigger', 'Par impulsions (start, stop, reset)'], ['follow', 'Suit le signal start (aller tant que vrai, retour sinon)']] },
  },
  'animation-state': {
    clip: { kind: 'text', label: 'Animation lue', maxLength: 64, identifier: true, suggest: 'clips' },
    read: { kind: 'choice', label: 'Sortie', options: [['running', 'En cours de lecture'], ['done', 'Terminée'], ['paused', 'En pause'], ['waiting', 'En attente d’un signal'], ['error', 'Bloquée ou en erreur'], ['loop', 'Impulsion à chaque boucle'], ['channel', 'Signal de l’animation']] },
    channel: { kind: 'text', label: 'Nom du signal', maxLength: 64, identifier: true, when: mechanism => mechanism.type === 'animation-state' && mechanism.read === 'channel' },
  },
  'animation-value': {
    clip: { kind: 'text', label: 'Animation lue', maxLength: 64, identifier: true, suggest: 'clips' },
    read: { kind: 'choice', label: 'Sortie', options: [['progress', 'Avancement (0 à 1)'], ['time', 'Temps (s)'], ['step', 'Repères passés'], ['loops', 'Boucles faites'], ['channel', 'Signal de l’animation']] },
    channel: { kind: 'text', label: 'Nom du signal', maxLength: 64, identifier: true, when: mechanism => mechanism.type === 'animation-value' && mechanism.read === 'channel' },
  },
  conveyor: {
    axis: { kind: 'choice', label: 'Sens de la bande', options: [['x', 'X (gauche-droite)'], ['z', 'Z (avant-arrière)']] },
    speed: { kind: 'number', label: 'Vitesse', unit: 'm/s', min: -3, max: 3, step: 0.05, help: 'Négative : la bande va dans l’autre sens.' },
    acceleration: { kind: 'number', label: 'Accélération', unit: 'm/s²', min: 0.1, max: 20, step: 0.1, fallback: 2, advanced: true, when: leads },
    on: { kind: 'toggle', label: 'En marche sans commande', fallback: true, help: 'Sans lien sur son entrée, le convoyeur tourne (ou non) dès le départ.', when: leads },
    approach: { kind: 'number', label: 'Démarre à l’approche', unit: 'm', min: 0.3, max: 5, step: 0.1, optional: true, help: 'Vide : il tourne tout le temps. Sinon il ne tourne que quand R-01 est à cette distance de lui, et s’arrête après son passage.', when: leads },
    twoWay: { kind: 'toggle', label: 'Dans les deux sens', fallback: false, help: 'La bande part toujours dans le sens où R-01 arrive : elle monte s’il vient du bas, elle descend s’il vient du haut.' },
    lead: elsewhere('Outils › Interactions › Plateformes'),
    sides: elsewhere('Inspecteur › Convoyeur'),
    look: elsewhere('Inspecteur › Convoyeur'),
    tint: elsewhere('Inspecteur › Convoyeur'),
    legs: elsewhere('Outils › Interactions › Plateformes'),
    curve: elsewhere('Inspecteur › Convoyeur'),
    sidesOpen: elsewhere('Outils › Interactions › Plateformes'),
  },
  // Production lines (lot USINE-1, docs/161).
  'part-source': {
    shape: line, colors: line,
    count: { kind: 'number', label: 'Pièces en circulation', min: 1, max: 40, step: 1, integer: true, help: 'Nombre fixe : une pièce enlevée au bout de la ligne revient ici. 120 au plus dans le niveau.' },
    every: { ...seconds('Une pièce toutes les', 0.5, 120), help: 'Elle attend si la place sous l’arrivée n’est pas libre.' },
    size: metres('Taille des pièces', 0.1, 0.5),
  },
  'part-station': {
    seconds: { ...seconds('Durée du travail', 0.2, 60), help: 'Pour une machine que les pièces traversent : le temps qu’elles mettent au moins, sans dépasser la vitesse du tapis.' },
    passage: { kind: 'choice', label: 'Passage des pièces', fallback: 'stop', options: [['stop', 'S’arrêtent au milieu'], ['top', 'Tombent dedans par le dessus'], ['through', 'Traversent sans s’arrêter'], ['push', 'Sont poussées hors du tapis'], ['lift', 'Sont montées sur un tapis plus haut'], ['wrap', 'Restent sur leur véhicule, arrêté dessous']] },
    shape: line, color: line, mark: line, gather: line, spread: line, reject: line, feeds: line, part: line, partColor: line, partMark: line,
  },
  'part-merge': {
    mode: { kind: 'choice', label: 'Qui passe', options: [['alternate', 'Chaque tapis à son tour'], ['arrival', 'Le premier arrivé'], ['straight', 'D’abord celui qui va tout droit']] },
  },
  'part-arm': {
    onto: line, from: line, empties: line, stock: line,
    seconds: seconds('Durée d’un geste', 0.8, 30),
    reach: metres('Portée', 0.4, 4),
    columns: { kind: 'number', label: 'Pièces en largeur', min: 1, max: 5, step: 1, integer: true },
    rows: { kind: 'number', label: 'Pièces en longueur', min: 1, max: 5, step: 1, integer: true },
    layers: { kind: 'number', label: 'Étages', min: 1, max: 4, step: 1, integer: true },
  },
  'part-stock': {
    count: { kind: 'number', label: 'Palettes dans la pile', min: 1, max: 12, step: 1, integer: true },
    low: { kind: 'number', label: 'Demande une pile neuve à', min: 0, max: 11, step: 1, integer: true, help: 'Sa sortie s’allume quand il reste ce nombre de palettes, ou moins.' },
  },
  'part-exit': { stock: line },
};

/** Value shown in a number field, from the stored value. */
export function shownNumber(field: Extract<Field, { kind: 'number' }>, stored: number) {
  const value = field.scale === 'degrees' ? stored * 180 / Math.PI : field.scale === 'percent' ? stored * 100 : stored;
  return Number(value.toFixed(field.scale ? 1 : 4));
}
/** Stored value of a number field, from what the author typed. */
export function storedNumber(field: Extract<Field, { kind: 'number' }>, shown: number) {
  const value = field.scale === 'degrees' ? shown * Math.PI / 180 : field.scale === 'percent' ? shown / 100 : shown;
  return field.integer ? Math.round(value) : Number(value.toFixed(field.scale === 'degrees' ? 5 : 4));
}

/** Directions a door or a slider can open towards: its travel vector, by name. */
export const travelDirections: Record<string, { label: string; axis: 0 | 1 | 2; sign: 1 | -1 }> = {
  up: { label: 'Monte', axis: 1, sign: 1 }, down: { label: 'Descend', axis: 1, sign: -1 },
  east: { label: 'Glisse vers +X', axis: 0, sign: 1 }, west: { label: 'Glisse vers −X', axis: 0, sign: -1 },
  south: { label: 'Glisse vers +Z', axis: 2, sign: 1 }, north: { label: 'Glisse vers −Z', axis: 2, sign: -1 },
};
/** A travel vector as a direction and a distance (the first non-zero axis). */
export function readTravel(travel: readonly number[]) {
  const axis = travel.findIndex(value => Math.abs(value) > 1e-9);
  const direction = Object.entries(travelDirections).find(([, item]) => item.axis === axis && Math.sign(travel[axis] ?? 0) === item.sign)?.[0] ?? 'up';
  return { direction, distance: axis < 0 ? 0 : Math.abs(travel[axis]!) };
}
export function makeTravel(direction: string, distance: number): [number, number, number] {
  const chosen = travelDirections[direction] ?? travelDirections.up!;
  const travel: [number, number, number] = [0, 0, 0];
  travel[chosen.axis] = chosen.sign * distance;
  return travel;
}

/**
 * A photo-matrix pattern resized to new columns and rows: cells keep their place (row and
 * column), new cells are free (?), and at least one cell stays lit.
 */
export function resizePattern(pattern: string, columns: number, rows: number, nextColumns: number, nextRows: number) {
  let cells = '';
  for (let row = 0; row < nextRows; row++) {
    for (let column = 0; column < nextColumns; column++) cells += row < rows && column < columns ? pattern[row * columns + column] ?? '?' : '?';
  }
  return cells.includes('1') ? cells : `1${cells.slice(1)}`;
}

/** Smallest gap between two lever detents (radians), so they stay strictly increasing. */
const DETENT_GAP = Math.PI / 180;
const roundAngle = (value: number) => Number(value.toFixed(4));

/**
 * Lever detents edited one at a time (INS-5): a detent moves between its neighbours (1° apart at
 * least, within ±180°), a new one goes halfway after the chosen one (or before the last one), and
 * a lever keeps 2 to 12 detents. Pure, so the inspector and the tests share it.
 */
export function moveDetent(detents: readonly number[], index: number, angle: number) {
  const low = index > 0 ? detents[index - 1]! + DETENT_GAP : -Math.PI;
  const high = index < detents.length - 1 ? detents[index + 1]! - DETENT_GAP : Math.PI;
  return detents.map((value, i) => i === index ? roundAngle(Math.min(high, Math.max(low, angle))) : value);
}
export function addDetent(detents: readonly number[], after: number) {
  if (detents.length >= 12) return { detents: [...detents], index: after };
  const index = Math.min(after, detents.length - 2);
  const angle = roundAngle((detents[index]! + detents[index + 1]!) / 2);
  if (angle - detents[index]! < DETENT_GAP) return { detents: [...detents], index: after };
  return { detents: [...detents.slice(0, index + 1), angle, ...detents.slice(index + 1)], index: index + 1 };
}
export function removeDetent(detents: readonly number[], index: number) {
  if (detents.length <= 2) return { detents: [...detents], index };
  return { detents: detents.filter((_, i) => i !== index), index: Math.max(0, index - 1) };
}

/** What a mechanism without settings does, in one line (its section is then this line only). */
export const mechanismHints: Partial<Record<Mechanism['type'], string>> = {
  animation: 'Entrées : start, stop, reset (sur front montant) ; pause, enable, reverse (tant que vrai) ; speed et progress (nombres). Sortie : l’animation joue.',
  'animation-state': 'Donne au graphe de signaux un état de l’animation : il peut ouvrir une porte, lancer une autre animation, valider un objectif.',
  'animation-value': 'Donne au graphe de signaux un nombre de l’animation : avancement, temps, repères, boucles ou piste de signal.',
  'security-camera': 'Voit le robot dans son cône quand rien de solide ne les sépare. Entrée : in (alimentée). Sortie : le robot est vu.',
  printer: 'Imprime sa feuille quand son entrée s’allume, une seule fois. Sortie : la feuille est sortie.',
  clerk: 'Contrôle le dossier de R-01 devant son comptoir, le tamponne et ouvre ses sorties. Entrée : in (dossier en règle ; sans fil, toujours). Sortie : dossier validé.',
  speaker: 'Annonce son message (sous-titre) et joue ses notes quand son entrée s’allume ou que le robot appuie sur E. Sortie : l’annonce est en cours.',
  'part-source': 'Laisse tomber ses pièces une à une sur ce qui est dessous. Entrée : marche (sans fil : toujours). Sortie : une pièce vient de partir.',
  'part-station': 'Retient chaque pièce qui passe dessous, la travaille, puis la laisse repartir. Entrée : marche (sans fil : toujours). Sortie : en plein travail.',
  'part-merge': 'Volume invisible posé sur la rencontre de plusieurs tapis : une seule pièce y entre à la fois. Sortie : une pièce y est.',
  'part-arm': 'Prend les pièces arrêtées au bout d’un tapis et les empile sur ce qui attend à sa portée. Entrée : marche (sans fil : toujours). Sortie : plus rien à charger (plein, ou plus de palette) : le véhicule peut partir.',
  'part-stock': 'Palettes vides pour un bras. Sortie : pile à refaire.',
  'part-exit': 'Volume invisible : les pièces qui y arrivent repartent vers leur arrivée, puis leur palette. Entrée : tant que oui, un véhicule vide y reçoit une pile neuve. Sortie : une pièce vient d’être enlevée.',
  conveyor: 'Transporte ce qui est posé sur sa bande. Entrées : marche, sens inverse, vitesse (m/s). Sortie : quelque chose est sur la bande.',
  plate: 'Active tant que le robot ou un bloc est posé dessus.',
  zone: 'Volume invisible en jeu : actif tant que le robot est dedans.',
  capsule: 'Capsule atelier de R-01 : point de départ (fermée, elle s’ouvre au premier clic ou déplacement) et station de recharge. Garé sur les deux contacts et immobile, R-01 se recharge sur la réserve. Sortie : capsule ouverte.',
  teleport: 'Générée par le plan entre deux conduits : R-01 qui la traverse continue dans l’autre conduit, sans que rien ne bouge à l’image. Se règle au bout du conduit (Outils › Architecture › Conduits, « Téléporteur »).',
  lamp: 'S’allume quand son entrée est active.',
  articulated: 'Les pièces et animations du modèle importé suivent l’entrée oui/non « in » et le nombre « value ».',
  and: 'Active quand toutes ses entrées le sont. A et B comptent toujours ; C et D dès qu’elles sont reliées.',
  or: 'Active quand au moins une de ses entrées l’est — ou au moins deux, trois, selon son réglage. A et B comptent toujours ; C et D dès qu’elles sont reliées.',
  xor: 'Active quand une seule de ses entrées l’est. A et B comptent toujours ; C et D dès qu’elles sont reliées.',
  not: 'Active quand son entrée ne l’est pas.',
  sum: 'Sortie : le calcul choisi sur les nombres reçus en A et en B (somme par défaut).',
  'to-number': 'Sortie : une valeur quand son entrée est active, une autre sinon (1 et 0 par défaut). Sans entrée reliée : une valeur fixe.',
  count: 'Sortie : un nombre. +1 chaque fois que « up » s’active, −1 pour « down », retour au minimum tant que « reset » est active.',
  'game-state': 'Dit ce que fait le niveau : il a commencé, un objectif est atteint, tous le sont.',
  'boolean-select': 'Sortie : l’entrée A, ou B quand « select » est active.',
  'number-select': 'Sortie : le nombre A, ou B quand « select » est active.',
};

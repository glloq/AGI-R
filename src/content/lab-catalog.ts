/**
 * Lightweight Sandbox catalogue: metadata is bundled, each room is a separate chunk loaded when
 * the scene is opened (SB-01). Keys and room ids are stable: links and exports depend on them.
 */
export interface LabScene {
  readonly key: string;
  readonly label: string;
  readonly roomId: string;
  readonly guide: string;
  /** Stations of a presentation room (former scene keys): the robot can start at each one. */
  readonly stations?: readonly { readonly key: string; readonly label: string; readonly guide: string }[];
  readonly load: (station?: string) => Promise<unknown>;
}

const scenes: readonly LabScene[] = [
  // The example maps (docs/63), built with the Lab's own tools: 2D plan with a light mode per
  // room, routes, reactions, level settings and objectives. The README links them in this order,
  // and the public link opens the first one. The engine's test rooms live in tests/fixtures/.
  { key: 'complexe', label: 'Complexe', roomId: 'carte-complexe', guide: 'Carte légère : départ dans la capsule ouverte devant, accueil sur deux étages relié par la cage à tapis du tank, deux portes à bouton vers une salle rouge (caisse et plaque) et une pièce sombre (code au sol sous la lampe), étage de ZIA avec sauts, pièges, tremplin, terminal et sortie.',
    load: () => import('./maps/complexe').then(module => module.complexeRoom()) },
  { key: 'usine', label: 'Usine', roomId: 'carte-usine', guide: 'Le hall de revalorisation des déchets de Zindustriel : cinq arrivées au plafond, une par forme et chacune sur son tapis, puis broyage, presse, peinture, four, refroidissement et marquage laser. Un bras empile les cubes sur une palette, un gros bras à fourches la pose sur un camion qui part par une porte réservée. Le pupitre met la ligne en marche ; la première palette sur le camion ouvre la sortie.',
    load: () => import('./maps/usine').then(module => module.usineRoom()) },
  { key: 'cubes', label: 'Atelier des cubes', roomId: 'atelier-cubes', guide: 'Deux lignes courtes à regarder et à copier. Au fond : les cubes sont percés, marqués au laser, les rouges poussés sur un tapis à part, les autres étiquetés puis mis en carton. Devant : une butée espace les pièces, deux torches les soudent, la balance les pèse et l’élévateur les monte sur un tapis haut.',
    load: () => import('./maps/cubes').then(module => module.cubesRoom()) },
  { key: 'noir', label: 'Noir', roomId: 'carte-noir', guide: 'Un sous-sol sans aucune lampe : seules la lampe du robot (F), la lueur des commandes et un câble lumineux éclairent. L’interrupteur du quai allume le câble jaune, qui mène à la salle des pompes et l’ouvre. Éclairez le capteur avec la lampe : le local de sortie s’ouvre. Le code est écrit au mur de la salle des pompes, visible sous la lampe.',
    load: () => import('./maps/noir').then(module => module.noirRoom()) },
  { key: 'niveau-1', label: 'Niveau 01 · Recrutement', roomId: 'niveau-1-recrutement', guide: 'Le premier niveau, celui du jeu publié : R-01 se réveille dans une capsule de stockage de Z Industries, ZIA le prend pour un candidat et lui fait passer trois tests (trier, monter, répondre à Rouge), puis une cérémonie trop grande. Recommencez : ZIA s’en souvient.',
    load: () => import('./maps/niveau-1').then(module => module.niveau1Room()) },
  { key: 'niveau-2', label: 'Niveau 02 · Qualification', roomId: 'niveau-2-qualification', guide: 'Première version jouable du deuxième niveau : trois tests d’aptitude. Acuité visuelle (trois mots à lire : au zoom, debout, replié), mémoire (appareil photo à une image, symboles, pièce remplacée ; SIMONE en option dans la réserve), sport (grand circuit au boost, arrêt, porte temporisée, passage compact), puis le bilan.',
    load: () => import('./maps/niveau-2').then(module => module.niveau2Room()) },
  { key: 'niveau-3', label: 'Niveau 03 · Relève de nuit', roomId: 'niveau-3-releve-de-nuit', guide: 'Traversez les rayonnages par les flèches bleues. À l’armoire : couper Q1, démarrer le diesel, attendre le vert, Q2, puis les trois départs. CLERK ouvre C1 vers l’aération ; ventilation, puis les baies une par une. Le mot du niveau se lit d’un seul endroit : la fenêtre du milieu du conduit rouge C2, tous les circuits allumés. CLERK ouvre ensuite C3.',
    load: () => import('./maps/niveau-3').then(module => module.niveau3Room()) },
  // A scene kept for a level between 3 and 5 (docs/189): R-01 loses its straitjacket.
  { key: 'camisole', label: 'Retrait de la camisole', roomId: 'retrait-camisole', guide: 'La scène à regarder : avancez tout droit sur le plateau. Des cales bloquent les chenilles, le plateau lève et tourne R-01, le bras tire la camisole, la lâche une fois, la reprend, l’étire à fond jusqu’à ce qu’elle cède, la montre et la lance dans la poubelle comme au basket. « Recommencer » la rejoue. Elle servira entre les niveaux 3 et 5.',
    load: () => import('./maps/camisole').then(module => module.camisoleRoom()) },
  { key: 'conduits', label: 'Conduits', roomId: 'conduits', guide: 'Tous les conduits, chacun nommé au-dessus de son entrée. Dans l’atelier : les trappes (bouton, automatique, niveaux d’accès 1 à 3 donnés par les bornes du mur), les pentes, les deux gabarits, le tapis, les branches, les culs-de-sac et le trou noir. Dans la réserve : la grille, le piège et le trou. À l’étage, par l’escalier ou le conduit à tapis : la chute droite, le toboggan et le conduit le plus large. « 1 » change la posture : le grand gabarit laisse passer R-01 levé.',
    load: () => import('./maps/conduits').then(module => module.conduitsRoom()) },
  { key: 'personnages', label: 'Personnages', roomId: 'personnages', guide: 'Un exemplaire de chaque personnage, pour l’atelier « Personnages » : robot chien, CLERK, Z-PET, aspirateur et slime dans l’accueil ; un boss en trois phases dans l’arène (un tir laser par phase).',
    load: () => import('./maps/personnages').then(module => module.personnagesRoom()) },
  { key: 'sons-r01', label: 'Sons de R-01', roomId: 'sons-r01', guide: 'Pour écouter R-01. Pièce « Roulement » : une rangée avec les treize sols, une avec tout ce qui se pose par terre (tapis, grilles, plaques), une avec les tapis roulants, l’ascenseur, la rampe et les marches. Pièce « Chocs », par le passage ou le conduit : un panneau par matière, des objets à heurter, une caisse à pousser sur sept sols, une vraie chute et un élan au boost.',
    load: () => import('./maps/sons-r01').then(module => module.sonsR01Room()) },
  // The bench of the sound engine (audio v2), last of the example maps.
  { key: 'acoustic-lab', label: 'Z Industries — Acoustic Lab', roomId: 'z-industries-acoustic-lab', guide: 'Banc du moteur sonore : 20 convoyeurs, 10 moteurs, 10 ventilateurs, 5 vérins, 5 portes, deux étages. Le bouton de la salle de contrôle fait jouer l’alarme, dont les quatre notes (écrites aussi en sous-titre) ouvrent la sortie.',
    load: () => import('./maps/acoustic-lab').then(module => module.acousticLabRoom()) },
  // The former level of the published game and the empty room /AGI-R/Lab opens.
  { key: 'n1', label: 'Ancien N1 · pièce vide', roomId: 'niveau-n1', guide: 'L’ancien niveau du jeu publié, remplacé par le niveau 01 : une pièce vide, R-01 replié (tank compact) dans sa capsule de départ.',
    load: () => import('./maps/une-piece').then(module => module.n1Room()) },
  { key: 'vide', label: 'Pièce vide', roomId: 'piece-vide', guide: 'Une seule pièce vide, prête à construire un niveau depuis zéro.',
    load: () => import('./maps/une-piece').then(module => module.videRoom()) },
];

/**
 * A scene without stations carries its objectives in its document (docs/engine/19), added when
 * it is loaded, with the table in its own chunk. A room of stations has none: each station keeps
 * its own suite, checked on its standalone setup (tests/sandbox-check.test.ts).
 */
export const labCatalog: readonly LabScene[] = scenes.map(scene => scene.stations ? scene : {
  ...scene,
  load: async () => {
    const [room, { withLabObjectives }] = await Promise.all([scene.load(), import('./sandbox-objectives')]);
    return withLabObjectives(scene.key, room);
  },
});

/**
 * The scene of a key, its case ignored: /AGI-R/Lab/N1 opens « n1 » (public/404.html sends a
 * /AGI-R/Lab/<nom> address to `?scene=<nom>`).
 */
export function findLabScene(key: string | null | undefined) {
  const wanted = key?.toLowerCase();
  return labCatalog.find(scene => scene.key === key) ?? labCatalog.find(scene => scene.key.toLowerCase() === wanted);
}

/**
 * A scene key or a station key (the former scene keys, kept for links): the room to open and,
 * for a station, where the robot starts.
 */
export function resolveLabScene(key: string | null | undefined): { scene: LabScene; station?: string } | undefined {
  const scene = findLabScene(key);
  if (scene) return { scene };
  const room = labCatalog.find(entry => entry.stations?.some(station => station.key === key));
  return room ? { scene: room, station: key! } : undefined;
}

/** Every entry to try and check: scenes without stations, and each station of the rooms. */
export const labEntries: readonly { readonly key: string; readonly label: string }[] = labCatalog.flatMap(scene =>
  scene.stations ? scene.stations.map(station => ({ key: station.key, label: `${station.label} (${scene.label})` })) : [{ key: scene.key, label: scene.label }]);

/**
 * What « Charger » offers (ADR 0096): the example maps (docs/63). A scene outside the showcase
 * stays reachable by its link (`?scene=<clé>`).
 */
export const LAB_SHOWCASE = {
  levels: { label: 'Cartes d’exemple', keys: ['niveau-1', 'niveau-2', 'niveau-3', 'complexe', 'usine', 'cubes', 'noir', 'camisole', 'conduits', 'personnages', 'sons-r01', 'acoustic-lab', 'n1', 'vide'] },
} as const;

export type ShowcaseGroup = keyof typeof LAB_SHOWCASE;

/** The showcase groups with their scenes, in the order shown. */
export function labShowcase(): { group: ShowcaseGroup; label: string; scenes: LabScene[] }[] {
  return (Object.keys(LAB_SHOWCASE) as ShowcaseGroup[]).map(group => ({
    group,
    label: LAB_SHOWCASE[group].label,
    scenes: LAB_SHOWCASE[group].keys.map(key => findLabScene(key)!),
  }));
}

/** Whether a scene is offered in « Charger » (the others open by their link only). */
export function inShowcase(key: string) {
  return Object.values(LAB_SHOWCASE).some(group => (group.keys as readonly string[]).includes(key));
}

/**
 * Every entry (`labEntries`) sorted for an « Exemple » list: the showcase first (a room of
 * stations gives its stations), then the other scenes, kept for development.
 */
export function groupedLabEntries() {
  const entriesOf = (scene: LabScene) => scene.stations
    ? scene.stations.map(station => ({ key: station.key, label: `${station.label} (${scene.label})` }))
    : [{ key: scene.key, label: scene.label }];
  const others = labCatalog.filter(scene => !inShowcase(scene.key));
  return [
    ...labShowcase().map(group => ({ label: group.label, scenes: group.scenes.flatMap(entriesOf) })),
    ...others.length ? [{ label: 'Autres scènes (développement)', scenes: others.flatMap(entriesOf) }] : [],
  ];
}

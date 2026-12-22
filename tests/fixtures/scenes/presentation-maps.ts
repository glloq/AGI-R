import { buildPresentation, type PresentationSpec } from './presentation';

/**
 * Every station's setup is imported on demand: a room downloads its own stations only (docs/32
 * § 9, N2), not the setups of the other rooms.
 *
 * The presentation rooms of the Studio: one closed room per family of mechanisms, built from the
 * tested setups (see presentation.ts). Station keys are the former scene keys: old links open
 * the room at that station.
 */
export const presentationSpecs = {
  doors: {
    id: 'presentation-doors', title: 'Portes et commandes', style: 'clean-lab',
    stations: [
      { key: 'switch', label: 'Interrupteur et porte', door: 'gate', source: () => import('../../../src/content/reference.json').then(module => module.default), guide: 'Actionnez l’interrupteur [E] : la porte s’ouvre et le voyant suit le même signal.' },
      { key: 'timed', label: 'Double commande temporisée', door: 'gate', source: () => import('./timed-lab.json').then(module => module.default), guide: 'Armez [E] puis pressez le bouton temporisé [E] : la porte reste ouverte quatre secondes.' },
      { key: 'plate', label: 'Plaque et compteur', door: 'gate', source: () => import('./plate-lab.json').then(module => module.default), guide: 'Trois appuis [E] sur le compteur, puis roulez sur la plaque.' },
      { key: 'terminal', label: 'Terminal et indice', door: 'gate', source: () => import('./terminal-lab.json').then(module => module.default), guide: 'Ouvrez le terminal [E], dépliez l’indice et donnez la réponse : la porte s’ouvre. Le carnet [N] la garde.' },
      { key: 'slider', label: 'Coulisse et sélecteur', door: 'gate', source: () => import('./slider-lab.json').then(module => module.default), guide: 'Deux crans de manivelle [E] lèvent la coulisse ; la commande de retour choisit l’angle zéro.' },
    ],
  },
  logic: {
    id: 'presentation-logic', title: 'Mémoire, séquences et capteurs', style: 'workshop',
    stations: [
      { key: 'memory', label: 'Mémoire et réinitialisation', door: 'gate', source: () => import('./memory-lab.json').then(module => module.default), guide: 'Une impulsion de mémorisation [E] garde la porte ouverte ; l’impulsion de réinitialisation la referme.' },
      { key: 'sequence', label: 'Séquence de commandes', door: 'gate', source: () => import('./sequence-lab.json').then(module => module.default), guide: 'Activez A, C puis B [E] : la suite reconnue ouvre la porte.' },
      { key: 'relay', label: 'Minuterie et bascule', door: 'gate', source: () => import('./relay-lab.json').then(module => module.default), guide: 'Minuterie [E], attendez deux secondes : la bascule garde la porte ouverte jusqu’à sa remise à zéro.' },
      { key: 'facing', label: 'Alignement du robot', door: 'gate', source: () => import('./facing-lab.json').then(module => module.default), guide: 'Arrêtez-vous face à la balise orange une seconde : la porte reste ouverte.' },
      { key: 'transmission', label: 'Levier et transmission', door: 'transmission-1-door', source: () => import('./lab-prefab-scenes').then(module => module.transmissionRoom()), guide: 'Levier [E] : le cran central aligne la transmission et ouvre la porte.' },
    ],
  },
  objects: {
    id: 'presentation-objects', title: 'Objets, modules et console', style: 'archives',
    stations: [
      { key: 'socket', label: 'Module et socle', door: 'gate', source: () => import('./socket-lab.json').then(module => module.default), guide: 'Ramassez le module [E], posez-le dans le socle [E] : la porte s’ouvre. Retirez-le pour la fermer.' },
      { key: 'inventory', label: 'Deux modules et deux socles', door: 'gate', source: () => import('./inventory-lab.json').then(module => module.default), guide: 'Chaque module sur le socle de sa couleur : la porte exige les deux.' },
      { key: 'weight', label: 'Bloc et plaque de poids', door: 'gate', source: () => import('./weight-lab.json').then(module => module.default), guide: 'Poussez le bloc jusqu’à la plaque en roulant contre lui (ou E, 5 cm par appui), puis contournez-le.' },
      { key: 'console', label: 'Console AGI-R et disquettes', door: 'niche-door', drop: ['niche-west'], source: () => import('./console-lab').then(module => module.consoleRoom()), guide: 'Allumez la console [E], insérez la disquette « Accès porte » : la niche s’ouvre. « Archive 7 » est corrompue.' },
    ],
  },
  optics: {
    id: 'presentation-optics', title: 'Rayons, miroirs et filtres', style: 'night-watch', margin: 0.25,
    lighting: { ambient: 1, ambientColor: '#c8d8ff', ground: '#2a3138', sun: false, fill: { intensity: 0.45, color: '#d8e4ff', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'optics', label: 'Réflexion et détecteur', source: () => import('./optics-lab.json').then(module => module.default), guide: 'Un cran de manivelle [E] : le rayon réfléchi atteint le détecteur.' },
      { key: 'angle', label: 'Manivelle et miroir', source: () => import('./angle-lab.json').then(module => module.default), guide: 'La manivelle [E] tourne le miroir deux fois plus vite.' },
      { key: 'alignment', label: 'Somme de deux manivelles', source: () => import('./alignment-lab.json').then(module => module.default), guide: 'Un cran sur chaque manivelle [E] : leur somme allume le voyant.' },
      { key: 'shutter', label: 'Projecteur et obturateur', source: () => import('./shutter-lab.json').then(module => module.default), guide: 'Allumez le projecteur [E], levez l’obturateur d’un cran.' },
      { key: 'vertical-light', label: 'Miroir vers le plafond', source: () => import('./vertical-light-lab.json').then(module => module.default), guide: 'Inclinez le miroir d’un cran [E] : le faisceau monte au détecteur.' },
      { key: 'grip', label: 'Pince et miroir mobile', source: () => import('./lab-prefab-scenes').then(module => module.gripRoom), guide: 'Sortez les bras [R], saisissez le miroir [G], tournez-le [T] trois fois, posez-le [G] : le rayon atteint le détecteur.' },
      { key: 'filter', label: 'Filtre rouge', source: () => import('./lab-prefab-scenes').then(module => module.filterRoom()), guide: 'Posez le filtre rouge dans le support [E] : le détecteur rouge s’allume.' },
    ],
  },
  photo: {
    id: 'presentation-photo', title: 'Photo et secrets visuels', style: 'clean-lab',
    lighting: { ambient: 0.5, ambientColor: '#e8f8ff', sun: false, fill: { intensity: 0.36, color: '#fff1db', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'photo-lock', label: 'Indice photographique', door: 'photo-lock-1-door', source: () => import('./lab-prefab-scenes').then(module => module.photoRoom()), guide: 'Vue robot [A], photo de la plaque cyan [E], puis projection [P] sur le lecteur orange.' },
      { key: 'moire', label: 'Moiré en deux trames', door: 'moire-1-door', source: () => import('./lab-prefab-scenes').then(module => module.moireRoom()), guide: 'Photographiez la trame A [E] en vue robot, projetez-la [P] sur l’écran B à droite : un chiffre apparaît.' },
      { key: 'cipher', label: 'Secret visuel en deux images', door: 'cipher-1-door', source: () => import('./lab-prefab-scenes').then(module => module.cipherRoom()), guide: 'Photographiez l’image A [E], projetez-la [P] sur l’écran B : le chiffre se lit, tapez-le au terminal.' },
    ],
  },
  photoOptics: {
    id: 'presentation-photo-optics', title: 'Photo : supports et projections', style: 'clean-lab',
    lighting: { ambient: 0.5, ambientColor: '#e8f8ff', sun: false, fill: { intensity: 0.36, color: '#fff1db', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'photo-floppy', label: 'Disquettes photo', door: 'photo-lock-1-door', source: () => import('./photo-optics-scenes').then(module => module.photoFloppyRoom()), guide: 'Ramassez ARCHIVE [E] et projetez-la [P] sur le lecteur. VIERGE garde une photo [Garder].' },
      { key: 'photo-recursive', label: 'Photo d’une projection', door: 'cipher-1-door', source: () => import('./photo-optics-scenes').then(module => module.photoRecursiveRoom()), guide: 'Projetez A sur B, photographiez le résultat [E], projetez-le sur C. Expo fixe conseillée.' },
      { key: 'photo-projector', label: 'Projecteur à disquette', door: 'door', source: () => import('./photo-optics-scenes').then(module => module.photoProjectorRoom()), guide: 'Ramassez ARCHIVE [E] et insérez-la dans le projecteur [E] : sa photo atteint le lecteur.' },
    ],
  },
  photoMirrors: {
    id: 'presentation-photo-mirrors', title: 'Photo : miroirs', style: 'clean-lab',
    lighting: { ambient: 0.5, ambientColor: '#e8f8ff', sun: false, fill: { intensity: 0.36, color: '#fff1db', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'photo-mirror', label: 'Photo et miroir', door: 'door', source: () => import('./photo-optics-scenes').then(module => module.photoMirrorRoom()), guide: 'Photo de la plaque cyan [E], levier du miroir [E], projection [P] vers le miroir : le lecteur caché la lit.' },
      { key: 'photo-double-mirror', label: 'Deux miroirs', door: 'door', source: () => import('./photo-optics-scenes').then(module => module.photoDoubleMirrorRoom()), guide: 'Une photo [E], levier du miroir B [E], projection [P] vers le miroir A : le capteur jaune s’allume.' },
      { key: 'optical-combination', label: 'Combinaison optique', door: 'door', source: () => import('./photo-optics-scenes').then(module => module.opticalCombinationRoom()), guide: 'Photo [E], levier du miroir, projection [P] au nord : par le miroir puis le filtre, du rouge au capteur.' },
    ],
  },
  photoMasks: {
    id: 'presentation-photo-masks', title: 'Photo : filtres, diaphragme et matrice', style: 'clean-lab',
    lighting: { ambient: 0.45, ambientColor: '#d8e8ff', sun: false, fill: { intensity: 0.27, color: '#fff1db', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'photo-filter', label: 'Filtre sur une partie de la photo', door: 'door', source: () => import('./mask-scenes').then(module => module.photoFilterRoom()), guide: 'Photo [E], projection [P] au nord : rouge à gauche à travers le filtre, blanc à droite.' },
      { key: 'photo-mask', label: 'Diaphragme', door: 'door', source: () => import('./mask-scenes').then(module => module.photoMaskRoom()), guide: 'Photo [E], projection [P], levier [E] : le diaphragme fermé ne laisse que le centre.' },
      { key: 'photo-matrix', label: 'Matrice photosensible', door: 'door', source: () => import('./mask-scenes').then(module => module.photoMatrixRoom()), guide: 'Photo, projection, diaphragme fermé : seule la cellule centrale de la matrice s’allume.' },
    ],
  },
  lenses: {
    id: 'presentation-lenses', title: 'Optique : lentilles', style: 'night-watch', margin: 0.25,
    lighting: { ambient: 0.8, ambientColor: '#c8d8ff', ground: '#2a3138', sun: false, fill: { intensity: 0.36, color: '#d8e4ff', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'lens-convergent', label: 'Lentille convergente', door: 'door', source: () => import('./lens-scenes').then(module => module.lensConvergentRoom()), guide: 'Laser [E], levier : la lentille face au faisceau concentre la lumière sur le détecteur.' },
      { key: 'lens-divergent', label: 'Lentille divergente', door: 'door', source: () => import('./lens-scenes').then(module => module.lensDivergentRoom()), guide: 'Laser [E], levier : le rayon décentré s’écarte de l’axe vers le détecteur latéral.' },
      { key: 'lens-cylinder', label: 'Lentille cylindrique', fullBay: true, source: () => import('./lens-scenes').then(module => module.lensCylinderRoom()), guide: 'Photo [E], levier, projection [P] : l’image s’étire en largeur seulement.' },
    ],
  },
  curved: {
    id: 'presentation-curved', title: 'Optique : miroirs courbes et combinaisons', style: 'night-watch', margin: 0.25,
    lighting: { ambient: 0.8, ambientColor: '#c8d8ff', ground: '#2a3138', sun: false, fill: { intensity: 0.36, color: '#d8e4ff', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'mirror-concave', label: 'Miroir concave', door: 'door', source: () => import('./lens-scenes').then(module => module.mirrorConcaveRoom()), guide: 'Laser [E], levier : le foyer du miroir concave tombe sur le détecteur.' },
      { key: 'mirror-convex', label: 'Miroir convexe', door: 'door', source: () => import('./lens-scenes').then(module => module.mirrorConvexRoom()), guide: 'Laser [E], levier : le miroir bombé renvoie le rayon loin sur le côté.' },
      { key: 'lens-combination', label: 'Deux lentilles', door: 'door', source: () => import('./lens-scenes').then(module => module.lensCombinationRoom()), guide: 'Laser [E], levier : la seconde lentille rend le faisceau parallèle.' },
    ],
  },
  branches: {
    id: 'presentation-branches', title: 'Optique : séparateur, prisme et banc', style: 'night-watch', margin: 0.25,
    lighting: { ambient: 0.8, ambientColor: '#c8d8ff', ground: '#2a3138', sun: false, fill: { intensity: 0.36, color: '#d8e4ff', azimuth: 15, elevation: 35 }, contact: true },
    stations: [
      { key: 'beam-splitter', label: 'Séparateur de faisceau', door: 'door', source: () => import('./lens-scenes').then(module => module.beamSplitterRoom()), guide: 'Laser [E], levier à 45° : la moitié tout droit, l’autre moitié à l’est.' },
      { key: 'optical-prism', label: 'Prisme', door: 'door', source: () => import('./lens-scenes').then(module => module.opticalPrismRoom()), guide: 'Laser [E], levier : le prisme debout étale les couleurs, rouge et bleu.' },
      { key: 'optical-bench', label: 'Banc optique', door: 'door', source: () => import('./lens-scenes').then(module => module.opticalBenchRoom()), guide: 'Laser [E], cardan (deux leviers), manivelle du chariot : le foyer monte au détecteur.' },
    ],
  },
  lights: {
    id: 'presentation-lights', title: 'Lumières et marquages', style: 'night-watch',
    // The ambience of the original light lab: dark enough for lamps and the robot lamp to matter.
    lighting: { ambient: 0.45, ambientColor: '#9fb7c8', sun: false, contact: true },
    stations: [
      { key: 'lighting', label: 'Lampes, ombres et capteurs', fullBay: true, source: () => import('./lighting-lab').then(module => module.lightingRoom()), guide: 'Plafonnier (jaune) et projecteur (orange) [E] ; manivelle jusqu’à l’ombre de la flèche ; lampe du robot [F] sur le capteur du coin sombre.' },
      { key: 'materials', label: 'Matériaux et marquages', fullBay: true, source: () => import('./materials-lab').then(module => module.materialsRoom()), guide: 'Plafonnier [E] : une flèche au sol. Lampe [F] près du mur : un œil. Le code peint au plafond se saisit au terminal.' },
    ],
  },
  vertical: {
    id: 'presentation-vertical', title: 'Plateformes, ascenseurs et mezzanine', style: 'workshop',
    stations: [
      { key: 'terrain', label: 'Rampes, plateformes et passage bas', fullBay: true, source: () => import('./terrain-lab').then(module => module.terrainRoom()), guide: 'Rampe jusqu’à la plateforme, interrupteur [E] ; tête baissée [é] sous le linteau jaune ; module sur le socle.' },
      { key: 'elevators', label: 'Ascenseurs et mezzanine', fullBay: true, source: () => import('./elevator-lab').then(module => module.elevatorRoom()), guide: 'Bouton orange [E] pour appeler, ascenseur cyclique ou automatique : montez à la mezzanine et actionnez l’interrupteur.' },
    ],
  },
} as const satisfies Record<string, PresentationSpec>;

export type PresentationKey = keyof typeof presentationSpecs;

/** Builds a presentation room; with `station`, the robot starts at that station. */
export async function presentationRoom(key: PresentationKey, station?: string) {
  const { room, spawns } = await buildPresentation(presentationSpecs[key]);
  const spawn = station ? spawns[station] : undefined;
  return spawn ? { ...room, spawn } : room;
}

/** Station keys of every room (the former scene keys), for aliases and the station menu. */
export function presentationStations(key: PresentationKey) {
  return presentationSpecs[key].stations.map(({ key: station, label }) => ({ key: station, label }));
}

/** The tested setup behind a station (its former standalone room), by station key. */
export function stationSource(station: string): unknown {
  for (const spec of Object.values(presentationSpecs)) {
    const found = (spec.stations as readonly { key: string; source: () => unknown }[]).find(item => item.key === station);
    // The standalone setup carries the objectives of its station (docs/engine/19).
    if (found) return Promise.all([found.source(), import('./sandbox-objectives')]).then(([room, { withLabObjectives }]) => withLabObjectives(station, room));
  }
  return undefined;
}

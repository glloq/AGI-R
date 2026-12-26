// Level 2, how the rooms are dressed (greg, 2026-12-26; docs/198, « L'habillage »): one identity a
// room, on its walls, its floor and its ceiling, as in level 1. Nothing here is played: what is solid
// stands along the walls, out of the lines of sight of the tests and of the path of R-01.
import { poster, painted, sign, type NiveauPart } from '../niveau-1/commun';
import { along, band, cladding, covering, framed, glow, mockDoor, round, symbol } from '../niveau-1/surfaces';
import { box, INK, NAVY, PAPER, ROOMS, YELLOW } from './commun';

type Kit = Parameters<NiveauPart['entities']>[0];
type Point = readonly [x: number, y: number, z: number];

/** An outline of light on a wall that runs along x (`z` fixed): a closed ring, for the neon signs. */
const ring = (x: number, y: number, z: number, radius: number): Point[] =>
  Array.from({ length: 19 }, (_, k) => [x + radius * Math.cos(k * Math.PI / 9), y + radius * Math.sin(k * Math.PI / 9), z]);

/** The airlock: ribbed metal, safety stripes, a queue for one. */
function sas({ put, add }: Kit) {
  const steel = ['corrugated', '#3d6480'] as const;
  add(
    cladding('sas-bas-nord', 'Tôle du sas', ROOMS.sas, 'north', [0.08, 3.92], [0, 1], steel),
    cladding('sas-bas-ouest', 'Tôle du sas', ROOMS.sas, 'west', [0.08, 3.92], [0, 1], steel),
    cladding('sas-bas-sud', 'Tôle du sas', ROOMS.sas, 'south', [0.08, 3.92], [0, 1], steel),
    cladding('sas-bas-est', 'Tôle du sas', ROOMS.sas, 'east', [0.08, 2], [0, 1], steel),
    covering('sas-sol', 'Tapis du sas', [0.08, 3.92], [2, 3.8], ['tread-plate', '#b9c6ce']),
    sign('sas-compteur', 'JOURS SANS EMBAUCHE\n412', [0.72, 1.72, 3.915], 'north', [0.95, 0.42], { background: '#1e8a4c' }),
    sign('sas-attente', 'Appelé : 0003', [2.42, 1.78, 0.085], 'south', [0.62, 0.18], { background: '#14181b', color: '#ff6a3a' }),
  );
  put('kit:ticket-dispenser', 'sas-tickets', 'Distributeur de tickets (vous avez le 4107)', [2.35, 0.3]);
}

/** Test 04: an optician's clinic, mint and white, with a spotlight on the far chart. */
function optique({ put, add }: Kit) {
  const mint = ['tiles', '#a4d6c8'] as const, r = ROOMS.optique;
  add(
    cladding('clinique-nord-1', 'Carrelage', r, 'north', [4.08, 6.95], [0, 0.9], mint),
    cladding('clinique-ouest-1', 'Carrelage', r, 'west', [0.08, 2.08], [0, 0.9], mint),
    cladding('clinique-ouest-2', 'Carrelage', r, 'west', [3.72, 6.92], [0, 0.9], mint),
    cladding('clinique-sud-1', 'Carrelage', r, 'south', [4.08, 10.33], [0, 0.9], mint),
    cladding('clinique-sud-2', 'Carrelage', r, 'south', [11.97, 15.92], [0, 0.9], mint),
    cladding('clinique-est', 'Carrelage', r, 'east', [3.4, 6.92], [0, 0.9], mint),
    // The reading lane: a dark wall behind the chart, a pale floor that leads the eye to it.
    cladding('lecture-fond', 'Mur de lecture', r, 'east', [0.08, 3.2], [0, 2.75], ['plaster', '#25506b']),
    cladding('lecture-cote', 'Mur de lecture', r, 'north', [12.4, 15.92], [0, 2.75], ['plaster', '#25506b']),
    covering('lecture-couloir', 'Couloir de lecture', [11.45, 15.9], [0.1, 3.2], ['resin', '#b5dbe8']),
    { ...painted('lecture-interdit', 'NE PAS FRANCHIR', [13.5, 1.7], [2.2, 0.34], '#c2392f'), yaw: 3 },
    sign('lecture-consigne', 'DERRIÈRE LA BARRIÈRE, S.V.P.\nVotre zoom est fourni.', [12.95, 1.75, 0.085], 'south', [1.5, 0.42], { background: YELLOW, color: INK }),
    // The house watches the patient back.
    symbol('oeil-1', 'Œil', 'eye', [4.085, 2.75, 4.7], 'east', 0.95, '#2c7a68'), symbol('oeil-2', 'Œil', 'eye', [4.085, 2.75, 6], 'east', 0.95, '#2c7a68'),
    sign('oeil-mot', 'NOUS, ON VOUS VOIT TRÈS BIEN', [4.085, 2.18, 5.35], 'east', [2.3, 0.22], { background: '#2c7a68' }),
    sign('lunetterie', 'MONTURES POUR ROBOTS · EN RUPTURE', [14.2, 2.42, 6.915], 'north', [2.6, 0.2], { background: '#2c7a68' }),
    ...mockDoor('lunetterie', 'robot', 'LUNETTERIE\nFERMÉE', 'south', [8.25, 6.925]),
  );
  put('kit:hand-basin', 'lave-mains', 'Lave-mains (R-01 dispensé)', [4.34, 4.6], {}, 1);
  put('kit:waiting-bench', 'banquette-optique', 'Banquette des patients patients', [6.3, 6.55], {}, 2);
  put('kit:treatment-cart', 'chariot-optique', 'Chariot de gouttes (huile fine)', [9.4, 6.62], {}, 2);
  put('kit:xray-viewer', 'negatoscope', 'Négatoscope : tête de R-01, vide', [9.4, 6.86], { position: [9.4, 1.7, 6.86] }, 2);
  put('kit:calibration-target', 'mire-usine', 'Mire de réserve', [14.6, 0.4]);
}

/** Test 05: the memory of the house, on tape and on cards; carpet, wood and purple paper. */
function memoire({ put, add }: Kit) {
  const wood = ['wood', '#dcb88f'] as const, r = ROOMS.memoire;
  const note = (rank: number, text: string, x: number, y: number, tint: string) => sign(`rappel-${rank}`, text, [x, y, 7.085], 'south', [0.5, 0.42], { background: tint, color: INK, font: 'sans' });
  add(
    cladding('lambris-m-nord-1', 'Lambris', r, 'north', [7.08, 10.33], [0, 0.95], wood),
    cladding('lambris-m-nord-2', 'Lambris', r, 'north', [11.97, 15.92], [0, 0.95], wood),
    cladding('lambris-m-est', 'Lambris', r, 'east', [7.08, 13.92], [0, 0.95], wood),
    cladding('lambris-m-sud-1', 'Lambris', r, 'south', [7.08, 10.43], [0, 0.95], wood),
    cladding('lambris-m-sud-2', 'Lambris', r, 'south', [12.07, 15.92], [0, 0.95], wood),
    cladding('lambris-m-ouest', 'Lambris', r, 'west', [7.08, 11.8], [0, 0.95], wood),
    covering('tapis-memoire', 'Tapis du pupitre', [12.4, 15.4], [11.6, 13.2], ['carpet', '#c08ad0']),
    covering('tapis-borne', 'Tapis de la borne', [13.9, 15.7], [7.7, 9.5], ['carpet', '#6cc4a0']),
    // Reminders that remind of nothing.
    note(1, 'PENSER\nÀ Y PENSER', 9.5, 2.05, '#ffe066'), note(2, 'NE PAS\nOUBLIER', 9.45, 1.5, '#ff9fb0'), note(3, 'QUOI ?', 7.65, 1.55, '#9fe0c0'),
    framed('oublie-1', 'Portrait d’un collègue', 'portrait', [15.915, 2.1, 10.2], 'west', [0.6, 0.78]),
    sign('oublie-1-nom', 'EMPLOYÉ OUBLIÉ DU MOIS', [15.915, 1.6, 10.2], 'west', [0.95, 0.12], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    sign('memoire-libre', 'MÉMOIRE DISPONIBLE : 1 PHOTO', [11.15, 2.75, 13.915], 'north', [2.4, 0.26], { background: '#14181b', color: '#8dffc0' }),
    sign('reserve-nom', 'RÉSERVE DES SOUVENIRS\n(facultatif, comme eux)', [7.085, 2.55, 12.5], 'east', [1.8, 0.36], { background: '#5a3d66' }),
    ...mockDoor('oublies', 'human', 'SALLE DES…\n(oublié)', 'north', [12.6, 7.075]),
  );
  for (const [k, z] of [10.05, 10.75].entries()) put('kit:tape-drive', `bande-${k + 1}`, 'Mémoire à bandes', [15.6, z], {}, 3);
  put('kit:card-catalog', 'fichier-memoire', 'Fichier des choses à savoir', [10.05, 13.65], {}, 2);
}

/** The store of memories, off test 05: nothing to do there, everything to see. */
function reserve({ put, add }: Kit) {
  const r = ROOMS.reserve;
  add(
    cladding('reserve-ouest', 'Cloison de la réserve', r, 'west', [8.58, 13.92], [0, 2.95], ['corrugated', '#9c86b3']),
    covering('reserve-tapis', 'Chemin de la réserve', [3.9, 6.9], [11.9, 13.1], ['carpet', '#c08ad0']),
    sign('reserve-titre', 'SOUVENIRS DES ANCIENS STAGIAIRES', [5, 2.5, 8.585], 'south', [2.9, 0.28], { background: '#5a3d66' }),
    ...([[4, 'R-00', 'parti sans dire où'], [5, 'R-00 bis', 'parti sans dire quand'], [6, 'R-01', 'à venir']] as const).flatMap(([x, name, end], k) => [
      framed(`ancien-${k + 1}`, `Photo souvenir de ${name}`, k === 2 ? 'robot-poster' : 'machine-photo', [x, 1.75, 8.585], 'south', [0.7, 0.8], 'wood'),
      sign(`ancien-nom-${k + 1}`, `${name}\n${end}`, [x, 1.2, 8.585], 'south', [0.8, 0.2], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    ]),
    sign('reserve-regle', 'NE RIEN TOUCHER.\nILS NE REVIENDRONT PAS LE CHERCHER.', [5.1, 1.85, 13.915], 'north', [2.4, 0.4], { background: PAPER, color: INK }),
  );
  put('kit:mobile-shelving', 'rayon-souvenirs', 'Rayonnage des souvenirs', [3.72, 10.6], {}, 1);
  put('kit:old-robot', 'ancien-stagiaire', 'Ancien stagiaire (contrat terminé)', [5, 9.05]);
  put('kit:robot-crate', 'caisse-depart', 'Caisse de départ', [6.45, 9.15]);
  put('kit:lost-and-found', 'objets-trouves', 'Objets trouvés, propriétaires perdus', [4.1, 13.55], {}, 2);
  put('kit:archive-boxes', 'boites-souvenirs', 'Souvenirs à trier', [6.55, 10.4], {}, 3);
}

/** Test 06: a small stadium. Red track, padded blue walls, a paid audience made of cardboard. */
function sport({ put, add }: Kit) {
  const r = ROOMS.sport, blue = ['plaster', '#2f6fae'] as const, track = ['resin', '#c2573f'] as const;
  add(
    covering('piste-1', 'Piste', [0.1, 17.55], [14.12, 17.1], track, 0.003), covering('piste-2', 'Piste', [5.1, 17.88], [17.3, 21.12], track, 0.003),
    covering('pelouse', 'Pelouse (synthétique, comme l’ambiance)', [0.1, 4.9], [17.3, 23.88], ['carpet', '#8fd69a'], 0.003),
    covering('ligne-finale', 'Ligne d’arrivée', [0.1, 4.9], [21.75, 22.1], ['checker', '#f4f6f6'], 0.005),
    cladding('stade-nord-1', 'Mur du stade', r, 'north', [0.08, 10.43], [0.7, 1.35], blue), cladding('stade-nord-2', 'Mur du stade', r, 'north', [12.07, 17.92], [0.7, 1.35], blue),
    cladding('stade-ouest', 'Mur du stade', r, 'west', [14.08, 23.92], [0.7, 1.35], blue), cladding('stade-est', 'Mur du stade', r, 'east', [14.08, 21.9], [0.7, 1.35], blue),
    cladding('stade-sud', 'Mur du stade', r, 'south', [3.32, 17.92], [0.7, 1.35], blue),
    ...([['1', 14.55], ['2', 16.75]] as const).map(([text, z]) => ({ ...painted(`couloir-${text}`, text, [4.75, z], [0.5, 0.5], '#ffffff'), yaw: 3 })),
    // Over the first lane, read by who runs under them.
    ...([[7, 'PLUS VITE', '#c2392f'], [10.4, 'ENCORE PLUS VITE', '#2f6fae'], [13.8, 'FREINEZ', '#2c8a4c']] as const).flatMap(([x, text, tint], k) => [
      box(`calicot-${k + 1}`, 'Calicot', [x, 3.05, 15.6], [0.03, 0.56, 2.7], tint, { solid: false }),
      sign(`calicot-mot-${k + 1}`, text, [x - 0.022, 3.05, 15.6], 'west', [2.6, 0.5], { background: tint }),
    ]),
    // What the runner sees at the end of the straight.
    box('score-fond', 'Tableau des scores', [17.9, 2.45, 15.6], [0.04, 1.3, 2.6], '#14181b', { solid: false }),
    sign('score-titre', 'RECORD DU COULOIR', [17.872, 2.88, 15.6], 'west', [2.4, 0.28], { background: '#14181b', color: YELLOW }),
    sign('score-lignes', '1. CHARIOT (en descente)\n2. R-00\n3. PORTE COUPE-FEU', [17.872, 2.32, 15.6], 'west', [2.4, 0.74], { background: '#14181b', color: '#8dffc0', align: 'left' }),
    // Sponsors, on both sides of the wall between the lanes.
    ...([[8.2, 'Z INDUSTRIES', NAVY, '#ffffff'], [11, 'HUILE Z', YELLOW, INK], [13.8, 'BOULON & FILS', '#2c8a4c', '#ffffff']] as const).flatMap(([x, text, background, color], k) => [
      sign(`sponsor-n-${k + 1}`, text, [x, 0.55, 17.132], 'north', [2.2, 0.5], { background, color }), sign(`sponsor-s-${k + 1}`, text, [x, 0.55, 17.268], 'south', [2.2, 0.5], { background, color }),
    ]),
    // The stand, behind the low wall: two steps, three rows of cardboard.
    box('gradin-1', 'Gradin', [7.8, 0.16, 22.7], [5.3, 0.32, 0.8], '#8a949a'), box('gradin-2', 'Gradin', [7.8, 0.32, 23.5], [5.3, 0.64, 0.8], '#7a848a'),
    ...([[6.05, 22.7, 0.32], [7.8, 23.5, 0.64], [9.55, 22.7, 0.32]] as const).flatMap(([x, z, y], k) => [
      box(`public-${k + 1}`, 'Public (carton)', [x, y + 0.42, z], [1.36, 0.84, 0.03], '#b98d57', { solid: false }),
      framed(`public-photo-${k + 1}`, 'Public (carton)', 'team-photo', [x, y + 0.44, z - 0.022], 'north', [1.28, 0.76], 'thin'),
    ]),
    sign('public-mot', 'TRIBUNE · PUBLIC RÉMUNÉRÉ', [7.8, 2.75, 23.915], 'north', [3.2, 0.3], { background: '#2f6fae' }),
    // The podium of the arrival: three steps, one candidate.
    ...([[4.05, 0.42, '1', YELLOW], [3.55, 0.28, '2', '#c9d2d8'], [4.55, 0.18, '3', '#c98a55']] as const).flatMap(([x, height, text, tint]) => [
      box(`podium-${text}`, `Podium, marche ${text}`, [x, height / 2, 23.62], [0.48, height, 0.46], tint),
      sign(`podium-nom-${text}`, text, [x, height / 2, 23.385], 'north', [0.16, 0.14], { background: tint, color: INK }),
    ]),
    sign('podium-mot', 'LE PODIUM EST COMPLET', [4.05, 1.62, 23.915], 'north', [1.5, 0.2], { background: NAVY }),
    ...mockDoor('infirmerie-sport', 'robot', 'KINÉ\nEN ARRÊT', 'south', [12.7, 23.925]),
  );
  put('kit:trophy-cabinet', 'vitrine-trophees', 'Trophées (loués)', [0.3, 18.4], {}, 1);
  for (const [k, x] of [5.6, 9, 12.2, 15.6].entries()) put('kit:truss-beam', `ferme-${k + 1}`, 'Poutre du stade', [x, 18.95], { position: [x, 3.68, 18.95], size: [0.1, 0.4, 9.7] }, 1);
}

/** The results: a ceremony with a carpet, gold and marble, for a provisional pass. */
function bilan({ put, add }: Kit) {
  const wood = ['wood', '#c08a62'] as const, r = ROOMS.bilan;
  add(
    cladding('bilan-nord-1', 'Boiserie', r, 'north', [0.08, 1.68], [0, 1], wood), cladding('bilan-nord-2', 'Boiserie', r, 'north', [3.32, 4.92], [0, 1], wood),
    cladding('bilan-ouest', 'Boiserie', r, 'west', [24.08, 29.92], [0, 0.55], wood), cladding('bilan-est', 'Boiserie', r, 'east', [24.08, 29.92], [0, 0.85], wood),
    cladding('bilan-sud', 'Boiserie', r, 'south', [0.08, 3.6], [0, 1], wood),
    covering('tapis-ceremonie', 'Tapis de cérémonie', [1.55, 3.35], [24.1, 27.6], ['carpet', '#b5303a']),
    sign('felicitations', 'FÉLICITATIONS (PROVISOIRES)', [1.55, 2.62, 29.915], 'north', [2.7, 0.3], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    ...[25.6, 26.5, 27.4].map((z, k) => symbol(`etoile-${k + 1}`, 'Étoile de mérite', 'star', [0.085, 2.4, z], 'east', 0.36, '#c9992e')),
    framed('direction', 'La direction vous regarde', 'portrait', [4.915, 1.75, 28.95], 'west', [0.62, 0.8]),
    sign('direction-nom', 'LA DIRECTION, ABSENTE', [4.915, 1.24, 28.95], 'west', [0.8, 0.12], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    poster('affiche-bilan-3', 'agir-sourir', [0.085, 1.6, 28.35], 'east', [0.55, 0.69]),
  );
  put('kit:plant-snake', 'plante-bilan-1', 'Plante d’honneur', [0.42, 24.4]);
  put('kit:plant-snake', 'plante-bilan-2', 'Plante d’honneur (suppléante)', [4.6, 24.42]);
}

export default {
  entities: kit => { for (const dress of [sas, optique, memoire, reserve, sport, bilan]) dress(kit); },
  routes: [
    // ---- Airlock: a safety stripe round the walls, the way out in green light.
    band('sas-bande', 'south', round(ROOMS.sas, 1.04, [['east', 2, 0.1], ['north', 3.9, 0.1], ['west', 0.1, 3.9], ['south', 0.1, 3.9]]), 'yellow', 0.05, 'hazard'),
    glow('sas-porte', 'east', [[3.925, 0.03, 2.03], [3.925, 2.3, 2.03], [3.925, 2.3, 3.77], [3.925, 0.03, 3.77]], 'green', 0.018),
    glow('sas-plafond', 'north', round(ROOMS.sas, 2.88, [['west', 3.9, 0.1], ['north', 0.1, 3.9]]), 'blue', 0.02),
    // ---- Test 04: the frame of the far chart, a neon pair of glasses over the terminal.
    glow('lecture-cadre', 'east', [[15.915, 0.12, 1.05], [15.915, 2.05, 1.05], [15.915, 2.05, 2.35], [15.915, 0.12, 2.35], [15.915, 0.12, 1.05]], 'white', 0.02),
    glow('neon-verre-1', 'south', ring(13.62, 3.05, 6.92, 0.42), 'green', 0.025), glow('neon-verre-2', 'south', ring(14.78, 3.05, 6.92, 0.42), 'green', 0.025),
    glow('neon-pont', 'south', [[14.04, 3.1, 6.92], [14.2, 3.2, 6.92], [14.36, 3.1, 6.92]], 'green', 0.025),
    glow('clinique-plafond', 'ceiling', [[4.6, 3.92, 3.5], [15.4, 3.92, 3.5]], 'white', 0.03),
    // ---- Test 05: a gold line on the panelling, a neon camera over the console.
    band('filet-m-est', 'east', along(ROOMS.memoire, 'east', [7.1, 13.9], 1.15), 'yellow', 0.012), band('filet-m-sud', 'south', along(ROOMS.memoire, 'south', [15.9, 12.1], 1.15), 'yellow', 0.012),
    glow('neon-photo', 'north', [[14.1, 2.95, 7.08], [14.1, 3.3, 7.08], [14.35, 3.3, 7.08], [14.42, 3.4, 7.08], [14.78, 3.4, 7.08], [14.85, 3.3, 7.08], [15.1, 3.3, 7.08], [15.1, 2.95, 7.08], [14.1, 2.95, 7.08]], 'amber', 0.018),
    glow('neon-objectif', 'north', ring(14.6, 3.12, 7.08, 0.12), 'amber', 0.018),
    glow('presentoir-lueur', 'west', [[7.08, 0.02, 8.4], [7.08, 0.02, 11.4]], 'warm', 0.02),
    // ---- The store: night lights only.
    glow('reserve-veilles', 'south', round(ROOMS.reserve, 0.12, [['north', 3.2, 6.8], ['east', 8.7, 11.7]]), 'amber', 0.02, 0.6),
    // ---- Test 06: lanes, floodlights, the finish.
    { id: 'couloir-ligne', profile: 'floor-line', color: 'white', width: 0.06, points: [[3.2, 16.3], [15.6, 16.3]] },
    { id: 'couloir-bord-2', profile: 'floor-line', color: 'white', width: 0.06, points: [[5.4, 17.5], [17.6, 17.5], [17.6, 20.95], [5.4, 20.95]] },
    glow('stade-projecteurs-1', 'ceiling', [[1, 3.92, 15.6], [17.4, 3.92, 15.6]], 'white', 0.04), glow('stade-projecteurs-2', 'ceiling', [[5.6, 3.92, 20], [17.4, 3.92, 20]], 'white', 0.04),
    band('stade-filet', 'north', round(ROOMS.sport, 1.38, [['west', 23.9, 14.1], ['north', 0.1, 10.4]]), 'yellow', 0.03), band('stade-filet-2', 'north', round(ROOMS.sport, 1.38, [['north', 12.1, 17.9], ['east', 14.1, 21.8]]), 'yellow', 0.03),
    glow('muret-lueur', 'north', [[5.2, 0.62, 21.17], [17.8, 0.62, 21.17]], 'blue', 0.02),
    // ---- Results: gold all round, ropes along the carpet, the hatch in green.
    glow('bilan-or', 'north', round(ROOMS.bilan, 2.86, [['east', 29.9, 24.1], ['north', 4.9, 0.1], ['west', 24.1, 29.9]]), 'warm', 0.022),
    band('bilan-filet', 'east', along(ROOMS.bilan, 'east', [24.1, 29.9], 0.88), 'yellow', 0.014),
    ...([[1.4, 1], [3.5, 2]] as const).map(([x, k]) => ({ id: `cordon-${k}`, profile: 'barrier', kind: 'cord', color: 'red', height: 0.75, radius: 0.02, solid: true, points: [[x, 0, 24.9], [x, 0, 25.9], ...(k === 1 ? [[x, 0, 26.9]] : [])] })),
    glow('trappe-lueur', 'south', [[3.68, 0.03, 29.92], [3.68, 0.62, 29.92], [4.52, 0.62, 29.92], [4.52, 0.03, 29.92]], 'green', 0.016),
  ],
} satisfies NiveauPart;

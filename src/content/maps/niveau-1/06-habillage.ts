// Level 1, how the rooms are dressed (greg, 2026-12-25; docs/183, « L'habillage »): one identity a
// room, on its walls, its floor and its ceiling. Nothing here is played, and the path of R-01 stays free: what is solid
// stands along the walls or beside what already stopped it.
import { LANDING } from './03-mobilite';
import { box, painted, picture, sign, type NiveauPart } from './commun';
import { along, band, cladding, covering, floorSymbol, form, framed, glow, rail, round, symbol } from './surfaces';

type Kit = Parameters<NiveauPart['entities']>[0];

/** The store: capsules on standby in the dark, and the only way out drawn in light. */
function stockage({ put, add }: Kit) {
  put('kit:hanging-cables', 'cables-pendants-1', 'Câbles arrachés', [2.8, 4.5], { position: [2.8, 2.4, 3.3] });
  put('kit:hanging-cables', 'cables-pendants-2', 'Câbles arrachés', [4.6, 5.4], { position: [4.6, 2.4, 5.4] }, 1);
  add(
    { ...painted('sol-deballage', 'DÉBALLAGE', [2.5, 3.85], [0.2, 0.9], '#e6dcc0'), yaw: 3 },
    { ...painted('sol-expedition', 'EXPÉDITION', [4.95, 5.15], [0.2, 0.9], '#e6dcc0'), yaw: 3 },
    sign('garder-debout', 'HAUT ↑\nBAS ↓\n(au choix)', [0.085, 1.5, 3], 'east', [0.5, 0.4], { background: '#e6dcc0', color: '#1b1f23' }),
    symbol('danger-charge', 'Danger électrique', 'bolt', [5.915, 1.95, 3.1], 'west', 0.3, '#f2b632'),
  );
}

/** The waiting room: worn panelling for people, a brand-new lit stand for robots, a gantry that sorts them. */
function accueil({ put, add }: Kit) {
  const old = ['wood', '#8f6544'] as const, cap = '#5c3d26', fresh = ['panels', '#dfe8ee'] as const;
  add(
    cladding('lambris-nord', 'Lambris', 'accueil', 'north', [6.08, 19.92], [0, 0.92], old),
    cladding('lambris-ouest', 'Lambris', 'accueil', 'west', [0.09, 3.62], [0, 0.92], old),
    cladding('lambris-est', 'Lambris', 'accueil', 'east', [0.09, 3.1], [0, 0.92], old),
    box('cimaise-nord', 'Cimaise', [13, 0.94, 0.09], [13.84, 0.05, 0.03], cap, { solid: false }),
    cladding('habillage-sud', 'Panneaux neufs', 'accueil', 'south', [6.08, 19.92], [0, 1.05], fresh),
    cladding('habillage-ouest', 'Panneaux neufs', 'accueil', 'west', [5.4, 8.91], [0, 1.05], fresh),
    cladding('habillage-est', 'Panneaux neufs', 'accueil', 'east', [6.75, 8.91], [0, 1.05], fresh),
    covering('sol-robots', 'Sol neuf du stand', [6.08, 19.92], [5.45, 8.92], ['resin', '#cfdbe2']),
    // The gantry over the lane, read by who comes from the store.
    box('portique', 'Portique d’orientation', [8.6, 2.5, 4.5], [0.05, 0.36, 4.4], '#1d2730', { solid: false }),
    ...[2.6, 6.4].map((z, k) => box(`portique-suspente-${k + 1}`, 'Suspente', [8.6, 2.83, z], [0.03, 0.3, 0.03], '#5d666e', { solid: false })),
    sign('portique-humains', '← HUMAINS (fermé)', [8.57, 2.5, 3.4], 'west', [1.95, 0.28], { background: '#8f6544', color: '#ffe9c4' }),
    sign('portique-robots', 'ROBOTS (ouvert) →', [8.57, 2.5, 5.6], 'west', [1.95, 0.28], { background: '#1e8a4c' }),
    sign('portique-dos', 'RETOUR AU STOCK (déconseillé)', [8.63, 2.5, 4.5], 'east', [3.2, 0.28], { background: '#22313c' }),
    // West, seen on the way back only: the two eras face to face.
    sign('ouest-bienvenue', 'BIENVENUE AUX ROBOTS', [6.085, 2.5, 7.15], 'east', [3, 0.34], { background: '#d8452e', color: '#ffe9a8' }),
    picture('ouest-affiche', 'Publicité · force robotique', 'robot-poster', [6.085, 1.75, 6.3], 'east', [0.8, 1.05]),
    framed('photo-equipe', 'L’équipe d’accueil (remerciée)', 'team-photo', [6.085, 1.62, 2.5], 'east', [0.8, 0.55]),
    sign('photo-equipe-nom', 'Notre équipe d’accueil, 1994 - 1994', [6.085, 1.25, 2.5], 'east', [0.8, 0.08], { background: '#c9992e', color: '#2a1d08' }),
    // On the wall of the counter: what the place was proud of.
    framed('vue-usine', 'Le siège, vue d’artiste', 'city', [16.05, 1.75, 0.09], 'south', [0.62, 0.8]),
    ...[8, 9.6, 11.2].map((x, k) => floorSymbol(`borne-eclair-${k + 1}`, 'Éclair de charge', 'bolt', [x, 0.027, 7.85], 0.5, '#58d08a')),
    // The novelty of the stand, on its plinth.
    form('podium', 'Podium', 'cylinder', { r: 0.5, h: 0.3 }, [16.3, 0.15, 6.75], '#1d2730', { solid: true }),
    sign('podium-nom', 'NOUVEAU', [16.3, 0.17, 6.235], 'north', [0.5, 0.14], { background: '#f2b632', color: '#1d2730' }),
  );
  put('kit:battery-rack', 'podium-batterie', 'Batterie Z-Pack (non fournie)', [16.3, 6.75], { position: [16.3, 0.5, 6.75], size: [0.6, 0.4, 0.36] }, 2);
  put('kit:staff-mailboxes', 'casiers-courrier', 'Courrier du personnel (pas relevé)', [9.75, 0.2], { position: [9.75, 1.55, 0.2] });
  put('kit:cast-iron-radiator', 'radiateur', 'Radiateur froid', [17.75, 0.2]);
  put('kit:chain-posts', 'file-1', 'File d’attente', [8.5, 2.95], { size: [1.7, 0.75, 0.2], position: [8.5, 0.375, 2.95] });
}

const TOYS = { red: '#d8452e', blue: '#2f7fd0', green: '#3f9a4a', yellow: '#f2b632', violet: '#8a5bb0', orange: '#e98a3c' } as const;
/** Test 1: a nursery at the scale of an industry. */
function formes({ add }: Kit) {
  const wall = ['plaster', '#6fb2d8'] as const;
  add(
    cladding('bas-nord', 'Mur peint', 'formes', 'north', [20.09, 29.91], [0, 0.8], wall),
    cladding('bas-est', 'Mur peint', 'formes', 'east', [2.09, 9.91], [0, 0.8], wall),
    cladding('bas-sud-1', 'Mur peint', 'formes', 'south', [20.09, 24.33], [0, 0.8], wall),
    cladding('bas-sud-2', 'Mur peint', 'formes', 'south', [25.67, 29.91], [0, 0.8], wall),
    cladding('bas-ouest-1', 'Mur peint', 'formes', 'west', [2.09, 5.33], [0, 0.8], wall),
    cladding('bas-ouest-2', 'Mur peint', 'formes', 'west', [6.67, 9.91], [0, 0.8], wall),
    // The three shapes, as big as a door, all round.
    ...([['circle', 'red', 3.5], ['square', 'blue', 5.4], ['triangle', 'green', 7.3], ['star', 'yellow', 9]] as const).map(([name, tint, z], k) => symbol(`mur-est-${k + 1}`, 'Forme peinte', name, [29.915, 1.75, z], 'west', 1.35, TOYS[tint])),
    ...([['triangle', 'green', 3.4], ['circle', 'red', 8.4]] as const).map(([name, tint, z], k) => symbol(`mur-ouest-${k + 1}`, 'Forme peinte', name, [20.085, 1.75, z], 'east', 1.2, TOYS[tint])),
    ...([['square', 'orange', 21.4], ['circle', 'violet', 27], ['triangle', 'yellow', 28.7]] as const).map(([name, tint, x], k) => symbol(`mur-sud-${k + 1}`, 'Forme peinte', name, [x, 1.95, 9.915], 'north', 1.1, TOYS[tint])),
    // On the panels of the table, at the height of R-01.
    ...([['circle', 'yellow', 2.95], ['square', 'blue', 3.75], ['triangle', 'green', 4.6]] as const).map(([name, tint, z], k) => symbol(`table-forme-${k + 1}`, 'Forme peinte', name, [24.592, 0.24, z], 'west', 0.38, TOYS[tint])),
    symbol('table-forme-4', 'Forme peinte', 'star', [24.592, 0.24, 7.4], 'west', 0.38, TOYS.yellow),
    // Foam mats.
    ...([[22.55, 7.7, 'red', '1'], [23.45, 7.7, 'yellow', '2'], [22.55, 8.6, 'green', '3'], [23.45, 8.6, 'blue', '4']] as const).flatMap(([x, z, tint, text], k) => [
      covering(`tapis-mousse-${k + 1}`, 'Tapis en mousse', [x - 0.44, x + 0.44], [z - 0.44, z + 0.44], ['plaster', TOYS[tint]], 0.012),
      { ...painted(`tapis-chiffre-${k + 1}`, text, [x, z], [0.6, 0.6], '#fff6dc'), position: [x, 0.018, z] } as ReturnType<typeof painted>,
    ]),
    // The rings to stack, the counting frame: the rest of the toy box.
    ...(['red', 'yellow', 'green', 'blue'] as const).map((tint, k) => form(`anneau-${k + 1}`, 'Anneau à empiler (pièce unique)', 'cylinder', { r: 0.44 - k * 0.08, h: 0.2 }, [23.55, 0.1 + k * 0.2, 3.15], TOYS[tint], { solid: true })),
    form('anneau-boule', 'Boule de la pyramide', 'sphere', { r: 0.12 }, [23.55, 0.91, 3.15], TOYS.red),
    ...[22.85, 24.15].map((x, k) => box(`boulier-montant-${k + 1}`, 'Boulier', [x, 0.65, 9.72], [0.07, 1.3, 0.16], TOYS.red, { surface: { material: 'plaster', tint: TOYS.red } })),
    box('boulier-haut', 'Boulier', [23.5, 1.33, 9.72], [1.44, 0.07, 0.16], TOYS.red, { surface: { material: 'plaster', tint: TOYS.red } }),
    ...[0.45, 0.95].flatMap((y, row) => [
      box(`boulier-tige-${row + 1}`, 'Tige du boulier', [23.5, y, 9.72], [1.24, 0.02, 0.02], '#5d666e', { solid: false }),
      ...[0, 1, 2].map(k => form(`boulier-perle-${row + 1}-${k + 1}`, 'Perle du boulier', 'cylinder', { r: 0.17, h: 0.18, n: 10 }, [23.05 + k * 0.2 + (k > 1 - row ? 0.44 : 0), y, 9.72], TOYS[(['yellow', 'blue'] as const)[row]!])),
    ]),
    // Under the table, for who falls in.
    sign('sous-table', 'SOUS LA TABLE : HORS SUJET', [29.13, 0.27, 5.25], 'west', [1.7, 0.2], { background: '#22262a', color: '#ffd84d' }),
    sign('sous-table-sortie', '← SORTIE DU HORS SUJET', [24.67, 0.27, 6.4], 'east', [1.6, 0.16], { background: '#1e8a4c' }),
    ...[0, 1, 2].map(k => box(`toboggan-bande-${k + 1}`, 'Bande du toboggan', [25.2, 0.54 * (0.25 + k * 0.5) / 1.8 + 0.008, 9.725 - k * 0.5], [0.8, 0.03, 0.1], '#fff6dc', { solid: false, surface: { material: 'plaster', tint: '#fff6dc' } })),
    // A mobile, over a cradle for forklifts.
    box('mobile-barre', 'Mobile', [22.2, 2.75, 7.9], [1.7, 0.03, 0.03], '#5d666e', { solid: false }),
    box('mobile-tige', 'Mobile', [22.2, 3.08, 7.9], [0.02, 0.64, 0.02], '#5d666e', { solid: false }),
    ...([[21.4, 2.1, 'sphere', { r: 0.18 }, 'red'], [22.2, 1.9, 'prism', { r: 0.22, h: 0.12, n: 3 }, 'green'], [23, 2.15, 'cylinder', { r: 0.18, h: 0.3, n: 4 }, 'blue']] as const).flatMap(([x, y, shape, params, tint], k) => [
      form(`mobile-forme-${k + 1}`, 'Forme du mobile', shape, params, [x, y, 7.9], TOYS[tint]),
      box(`mobile-fil-${k + 1}`, 'Fil du mobile', [x, (y + 2.75) / 2 + 0.08, 7.9], [0.012, 2.75 - y - 0.16, 0.012], '#5d666e', { solid: false }),
    ]),
  );
}

/** Test 2: the gymnasium, its padded walls, its mats, its slogans; the heights are written on the walls. */
function mobilite({ add }: Kit) {
  const pad = ['plaster', '#2f5f9e'] as const;
  add(
    cladding('rembourrage-nord-1', 'Mur rembourré', 'mobilite', 'north', [20.09, 24.33], [0, 1.2], pad),
    cladding('rembourrage-nord-2', 'Mur rembourré', 'mobilite', 'north', [25.67, 31.91], [0, 1.2], pad),
    cladding('rembourrage-est', 'Mur rembourré', 'mobilite', 'east', [10.09, 21.91], [0, 1.2], pad),
    cladding('rembourrage-sud', 'Mur rembourré', 'mobilite', 'south', [20.09, 31.91], [0, 1.2], pad),
    cladding('rembourrage-ouest-1', 'Mur rembourré', 'mobilite', 'west', [10.09, 14.38], [0, 1.2], pad),
    cladding('rembourrage-ouest-2', 'Mur rembourré', 'mobilite', 'west', [15.62, 21.91], [0, 1.2], pad),
    ...([[28.4, 19.7, 2.9, 2.6], [30.7, 16.9, 1.8, 2.6]] as const).map(([x, z, w, d], k) => covering(`tapis-chute-${k + 1}`, 'Tapis de réception', [x - w / 2, x + w / 2], [z - d / 2, z + d / 2], ['plaster', '#b8574a'], 0.012)),
    // Under every slab that gives way: one mat, in two pieces round the foot of the tower.
    ...LANDING.map(([x0, x1, z0, z1], k) => covering(`tapis-dalles-${k + 1}`, 'Tapis de réception des dalles', [x0, x1], [z0, z1], ['plaster', '#b8574a'], 0.012)),
    ...[2, 3, 4].flatMap(y => [
      sign(`hauteur-est-${y}`, `${y} m`, [31.915, y + 0.17, 12.2], 'west', [0.5, 0.22], { background: '#e6ebee', color: '#1d2730' }),
      sign(`hauteur-sud-${y}`, `${y} m`, [23, y + 0.17, 21.915], 'north', [0.5, 0.22], { background: '#e6ebee', color: '#1d2730' }),
    ]),
    ...[13, 16.4, 19.8].map((z, k) => box(`poutre-${k + 1}`, 'Poutre du gymnase', [26, 5.36, z], [11.84, 0.3, 0.14], '#3a444c', { solid: false })),
    // The motto of the house.
    ...([[29.3, 13, 'PLUS HAUT'], [21.6, 13, 'PLUS VITE'], [27.6, 16.4, 'PLUS REMPLAÇABLE']] as const).flatMap(([x, z, text], k) => [
      box(`banniere-${k + 1}`, 'Bannière', [x, 4.75, z], [2.5, 0.56, 0.03], '#1d2730', { solid: false }),
      ...([['north', -0.022], ['south', 0.022]] as const).map(([way, dz]) => sign(`banniere-${way}-${k + 1}`, text, [x, 4.75, z + dz], way, [2.44, 0.5], { background: ['#d8452e', '#2f7fd0', '#3f9a4a'][k]! })),
    ]),
    // The score so far.
    box('marque-fond', 'Tableau de marque', [20.095, 2.5, 12.4], [0.04, 1.2, 2.2], '#14181b', { solid: false }),
    sign('marque-titre', 'CANDIDATS · SOL', [20.122, 2.92, 12.4], 'east', [2, 0.26], { background: '#14181b' }),
    sign('marque-score', '0 : 412', [20.122, 2.4, 12.4], 'east', [2, 0.66], { background: '#14181b', color: '#ff6a3a' }),
    // Wall bars, too far apart for anyone; a bench for the substitutes.
    ...[23.2, 24.2, 25.2].map((x, k) => box(`espalier-montant-${k + 1}`, 'Espalier', [x, 1.25, 21.87], [0.06, 2.5, 0.1], '#c79a62', { solid: false, surface: { material: 'wood', tint: '#c79a62' } })),
    box('banc-assise', 'Banc des remplaçants', [20.42, 0.4, 12.2], [0.34, 0.05, 2], '#c79a62', { surface: { material: 'wood', tint: '#c79a62' } }),
    ...[11.4, 13].map((z, k) => box(`banc-pied-${k + 1}`, 'Pied du banc', [20.42, 0.19, z], [0.28, 0.37, 0.06], '#5d666e')),
    symbol('mire-cible', 'Cible de réception', 'circle', [27.8, 1.05, 21.03], 'north', 0.42, '#d8452e'),
  );
}

/** Test 3: the court of the direction. Dark wood, dark red, a table of judges who did not come. */
function observation({ put, add }: Kit) {
  const wood = ['wood', '#a87450'] as const, drape = ['corrugated', '#c22c34'] as const;
  add(
    cladding('boiserie-nord', 'Boiserie', 'observation', 'north', [10.09, 19.91], [0, 1.05], wood),
    cladding('boiserie-sud', 'Boiserie', 'observation', 'south', [10.09, 19.91], [0, 1.05], wood),
    cladding('boiserie-est-1', 'Boiserie', 'observation', 'east', [12.09, 14.38], [0, 1.05], wood),
    cladding('boiserie-est-2', 'Boiserie', 'observation', 'east', [15.62, 17.91], [0, 1.05], wood),
    cladding('boiserie-ouest-1', 'Boiserie', 'observation', 'west', [12.09, 14.12], [0, 1.05], wood),
    cladding('boiserie-ouest-2', 'Boiserie', 'observation', 'west', [15.88, 17.91], [0, 1.05], wood),
    ...[13.55, 16.45].map((x, k) => box(`rideau-${k + 1}`, 'Rideau de la direction', [x, 1.4, 12.13], [0.8, 2.7, 0.1], drape[1], { solid: false, surface: { material: drape[0], tint: drape[1] } })),
    box('rideau-tringle', 'Cantonnière', [15, 2.72, 12.14], [3.9, 0.14, 0.13], '#c9992e', { solid: false }),
    covering('tapis-entree', 'Tapis de la direction', [17.25, 19.9], [14.55, 15.45], ['carpet', '#d8404a']),
    covering('tapis-sortie', 'Tapis de la direction', [10.1, 14.05], [14.55, 15.45], ['carpet', '#d8404a']),
    // The jury, in front of its chairs.
    box('jury-table', 'Table du jury', [15, 0.36, 16.88], [4.4, 0.72, 0.36], '#c08a5c', { surface: { material: 'wood', tint: '#c08a5c' } }),
    ...([[13.4, 'JURÉ 1\nabsent'], [15, 'JURÉ 2\nexcusé'], [16.6, 'JURÉ 3\nautomatisé']] as const).map(([x, text], k) => sign(`jury-nom-${k + 1}`, text, [x, 0.42, 16.692], 'north', [0.8, 0.3], { background: '#e6dcc0', color: '#2a1d08', font: 'serif' })),
    // The gallery of who sat here before.
    ...([[11.7, '2011 - 2012'], [15.8, 'mars'], [18.4, 'l’actuelle']] as const).flatMap(([x, years], k) => [
      framed(`directeur-${k + 1}`, `Portrait de direction · ${years}`, 'portrait', [x, 2.1, 17.913], 'north', [0.5, 0.64]),
      sign(`directeur-nom-${k + 1}`, years, [x, 1.68, 17.913], 'north', [0.5, 0.1], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    ]),
    framed('courbe-recales', 'Candidats recalés, par heure', 'chart', [10.085, 1.8, 13.1], 'east', [1.2, 0.8], 'metal'),
    sign('courbe-recales-nom', 'CANDIDATS RECALÉS', [10.085, 1.3, 13.1], 'east', [1.2, 0.14], { background: '#7a2420', color: '#ffe9a8' }),
    sign('silence', 'SILENCE\nON VOUS JUGE', [10.085, 1.8, 16.9], 'east', [1.3, 0.5], { background: '#7a2420', color: '#ffe9a8' }),
    sign('sortie-jugee', 'SORTIE DES CANDIDATS JUGÉS', [10.085, 2.4, 15], 'east', [2, 0.2], { background: '#22262a' }),
  );
  for (const [k, z] of [12.75, 13.3].entries()) put('kit:filing-cabinet', `dossiers-${k + 1}`, 'Dossiers des candidats (vides, à charge)', [10.4, z], {}, 1);
}

/** The party store: lights that still work, a cake, presents for nobody. */
function fete({ add }: Kit) {
  const drape = '#a8433f';
  const gift = (rank: number, x: number, z: number, size: number, tint: string, ribbon: string) => [
    box(`cadeau-${rank}`, 'Cadeau (vide)', [x, size / 2, z], [size, size, size], tint, { surface: { material: 'plaster', tint } }),
    box(`cadeau-ruban-${rank}-a`, 'Ruban', [x, size / 2 + 0.003, z], [size * 0.16, size + 0.008, size + 0.012], ribbon, { solid: false }),
  ];
  add(
    ...[11.35, 16.65].map((z, k) => box(`rideau-scene-${k + 1}`, 'Rideau de scène', [-3.88, 1.6, z], [0.08, 3, 0.75], drape, { solid: false, surface: { material: 'corrugated', tint: drape } })),
    // East, on each side of the door: the parties of before.
    ...([[11.2, 'FÊTE 1998'], [13, 'FÊTE 2004'], [17.2, 'FÊTE 2011 (dernière)']] as const).flatMap(([z, year], k) => [
      framed(`souvenir-${k + 1}`, `Photo souvenir · ${year}`, 'team-photo', [9.913, 2.2, z], 'west', [1, 0.7]),
      sign(`souvenir-nom-${k + 1}`, year, [9.913, 1.74, z], 'west', [0.8, 0.13], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    ]),
    // The cake, on its table with a cloth.
    box('gateau-table', 'Table du gâteau', [3.1, 0.22, 12.9], [0.8, 0.44, 0.55], '#f4efe6', { surface: { material: 'plaster', tint: '#f4efe6' } }),
    ...([[0.24, 0.16, '#f4d7dc'], [0.17, 0.14, '#fff6ec'], [0.1, 0.12, '#f4d7dc']] as const).map(([r, h, tint], k) => form(`gateau-${k + 1}`, 'Gâteau (en plâtre)', 'cylinder', { r, h }, [3.1, [0.52, 0.67, 0.8][k]!, 12.9], tint)),
    box('gateau-bougie', 'Bougie', [3.1, 0.91, 12.9], [0.025, 0.1, 0.025], '#d8452e', { solid: false }),
    sign('gateau-mot', 'BRAVO [NOM DU CANDIDAT]', [3.1, 0.24, 13.181], 'south', [0.76, 0.16], { background: '#d8452e' }),
    ...gift(1, 0.35, 16.9, 0.42, '#2f7fd0', '#f2b632'), ...gift(2, 0.75, 17.3, 0.3, '#d8452e', '#fff6ec'), ...gift(3, 0.2, 17.4, 0.26, '#3f9a4a', '#f2b632'),
    // The cupboard.
    sign('cagibi-regle', 'PENSEZ À ÉTEINDRE\nLE CANDIDAT', [2.915, 1.35, 21.6], 'west', [0.8, 0.26], { background: '#e6dcc0', color: '#1b1f23' }),
  );
}

/** A garland of lights between two walls: it hangs a little. */
const lights = (rank: number, x0: number, x1: number, color: 'warm' | 'amber') => glow(`guirlande-lumiere-${rank}`, 'ceiling',
  [0, 1, 2, 3, 4, 5, 6].map(k => [x0 + (x1 - x0) * k / 6, 3.95 - 0.55 * Math.sin(Math.PI * k / 6), 10.12 + 9.76 * k / 6] as const), color, 0.03, 0.4);
/** The ring of light round the stand of test 3. */
const RING = Array.from({ length: 25 }, (_, k) => [15 + 0.99 * Math.cos(k * Math.PI / 12), 0.3, 15.2 + 0.99 * Math.sin(k * Math.PI / 12)] as const);

export default {
  entities: kit => { for (const dress of [stockage, accueil, formes, mobilite, observation, fete]) dress(kit); },
  routes: [
    // ---- Store: the way out in light, a night light under each capsule.
    glow('contour-sortie-basse', 'east', [[5.925, 0.03, 4.05], [5.925, 0.6, 4.05], [5.925, 0.6, 4.95], [5.925, 0.03, 4.95]], 'green', 0.012),
    ...[0.955, 1.515].flatMap((y, k) => [
      glow(`veille-nord-${k + 1}`, 'north', [[0.95, y, 2.73], [4.6, y, 2.73]], 'blue', 0.012, 0.6),
      glow(`veille-sud-${k + 1}`, 'south', [[0.95, y, 6.27], [4.6, y, 6.27]], 'blue', 0.012, 0.6),
    ]),
    // ---- Waiting room: the new side glows, the old one has a painted line and the marks of its queue.
    glow('led-robots', 'south', round('accueil', 1.08, [['west', 5.4, 8.9], ['south', 6.1, 19.9], ['east', 8.9, 6.75]]), 'blue', 0.02),
    glow('led-robots-sol', 'floor', [[6.1, 0.004, 5.45], [19.9, 0.004, 5.45]], 'blue', 0.012),
    { id: 'usure-attente', profile: 'floor-line', style: 'steps', width: 0.6, strength: 0.45, points: [[11, 1.2], [15, 1.3], [17.4, 1.3]] },
    // ---- Test 1: a line between the two colours of the walls.
    band('frise-formes-1', 'south', round('formes', 0.84, [['west', 5.33, 2.1], ['north', 20.1, 29.9], ['east', 2.1, 9.9], ['south', 29.9, 25.67]]), 'white', 0.04),
    band('frise-formes-2', 'south', round('formes', 0.84, [['south', 24.33, 20.1], ['west', 9.9, 6.67]]), 'white', 0.04),
    glow('sous-table-nord', 'north', [[24.7, 0.44, 2.56], [29.1, 0.44, 2.56]], 'warm', 0.015),
    // ---- Test 2: heights on the walls, lines of the court, wall bars.
    ...[2, 3, 4].map(y => band(`hauteur-ligne-${y}`, 'east', round('mobilite', y, [['east', 10.1, 21.9], ['south', 31.9, 20.1]]), 'white', 0.02, 'dashes')),
    { id: 'terrain-bord', profile: 'floor-line', color: 'white', width: 0.06, points: [[20.7, 10.7], [31.3, 10.7], [31.3, 21.3], [20.7, 21.3], [20.7, 10.7]] },
    { id: 'terrain-rond', profile: 'floor-line', color: 'blue', width: 0.06, points: Array.from({ length: 25 }, (_, k) => [26 + 1.8 * Math.cos(k * Math.PI / 12), 16 + 1.8 * Math.sin(k * Math.PI / 12)]) },
    ...[0.4, 1, 1.6, 2.2].map((y, k) => rail(`espalier-barre-${k + 1}`, 'south', [[23.2, y, 21.925], [25.2, y, 21.925]], 'wood')),
    ...[13, 16.4, 19.8].map((z, k) => glow(`poutre-led-${k + 1}`, 'ceiling', [[20.4, 5.21, z], [31.6, 5.21, z]], 'white', 0.03)),
    // ---- Test 3: a gold line on the panelling, a red glow at its foot, the ring of the stand.
    band('filet-nord', 'north', along('observation', 'north', [10.1, 19.9], 1.08), 'yellow', 0.012), band('filet-sud', 'south', along('observation', 'south', [10.1, 19.9], 1.08), 'yellow', 0.012),
    glow('lueur-nord', 'north', along('observation', 'north', [10.1, 19.9], 0.05), 'red', 0.012), glow('lueur-sud', 'south', along('observation', 'south', [10.1, 19.9], 0.05), 'red', 0.012),
    glow('anneau-estrade', 'floor', RING, 'red', 0.014),
    // ---- Party: the lights still work.
    lights(1, -1.5, -0.4, 'warm'), lights(2, 1.6, 2.6, 'amber'), lights(3, 4.9, 5.6, 'warm'), lights(4, 8.1, 8.6, 'amber'),
    glow('rampe-scene', 'east', [[-0.895, 0.1, 11.4], [-0.895, 0.1, 16.6]], 'warm', 0.025, 0.3),
  ],
} satisfies NiveauPart;

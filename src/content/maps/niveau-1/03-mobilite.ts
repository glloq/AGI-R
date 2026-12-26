// Level 1, room 03: test 2, the climb (docs/183). A real course goes up round the room: jumps, a lift
// that starts under R-01, a springboard, a big turntable, a slab with a time limit, a shuttle, slabs that fall. Just before the top it gives
// way, once. The way out, behind the partition, only had to be pushed.
import { piece, say, turnOff, turnOn } from '../../demos/demo-kit';
import { CABINET_COLORS, MINI_GAMES } from '../../mini-games';
import type { Entity } from '../../room';
import { add as count, box, first, painted, paper, platform, poster, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** Seconds in the room, or battery left (%), from which ZIA gives the way out away. */
export const HINT_AFTER = 300;
export const HINT_BATTERY = 25;

/** The course, in order: its decks (centre, height of the top, width along x, depth along z). */
export interface Deck { readonly id: string; readonly label: string; readonly at: readonly [number, number]; readonly top: number; readonly w: number; readonly d: number }
export const COURSE = [
  { id: 'marche-1', label: 'Première marche', at: [25.6, 13], top: 0.12, w: 1.6, d: 1.4 },
  { id: 'marche-2', label: 'Deuxième marche', at: [27.2, 13], top: 0.38, w: 1.2, d: 1.3 },
  { id: 'marche-3', label: 'Troisième marche', at: [28.7, 13], top: 0.66, w: 1.2, d: 1.2 },
  { id: 'monte-charge', label: 'Monte-charge', at: [30.3, 13], top: 0.72, w: 1.2, d: 1.2 },
  { id: 'passerelle', label: 'Passerelle', at: [30.7, 14.9], top: 1.76, w: 1, d: 2.2 },
  { id: 'tremplin', label: 'Tremplin', at: [30.7, 16.5], top: 1.7, w: 0.9, d: 0.9 },
  { id: 'palier-haut', label: 'Palier du tremplin', at: [30.6, 18.2], top: 2.3, w: 1.3, d: 2.1 },
  { id: 'plateau', label: 'Grand plateau tournant', at: [28.4, 19.7], top: 2.36, w: 2.9, d: 2.9 },
  { id: 'dalle-minute', label: 'Dalle minutée', at: [26.1, 20.3], top: 2.5, w: 0.9, d: 0.9 },
  { id: 'navette', label: 'Plateforme navette', at: [24.7, 20.6], top: 2.55, w: 0.9, d: 0.9 },
  { id: 'dalle-1', label: 'Dalle provisoire', at: [21.5, 20.3], top: 2.7, w: 0.9, d: 0.9 },
  { id: 'dalle-2', label: 'Dalle provisoire', at: [21.5, 18.9], top: 2.88, w: 0.8, d: 0.8 },
  { id: 'dalle-3', label: 'Dalle provisoire', at: [21.8, 17.6], top: 3.04, w: 0.8, d: 0.8 },
  { id: 'dernier-palier', label: 'Dernier palier', at: [22.7, 16.5], top: 3.16, w: 1.1, d: 1.1 },
  { id: 'sommet', label: 'Sommet', at: [24.6, 16.5], top: 3.32, w: 2, d: 2 },
] as const satisfies readonly Deck[];
const deck = (id: (typeof COURSE)[number]['id']) => COURSE.find(item => item.id === id)! as Deck;
/** How far the lift takes R-01 up, and the shuttle across. */
export const LIFT_UP = 1;
export const SHUTTLE = -2;
/** The floor under the slabs with a time limit, kept clear for who falls: [x0, x1, z0, z1]. */
export const LANDING = [[20.95, 26.85, 17.95, 21.15], [20.95, 23.5, 15.75, 17.95]] as const;
/** The partition that hides the way out from the entrance: along z, from the north wall. */
export const PARTITION = { x: 22.3, z0: 10.08, z1: 14.2, height: 2.6 } as const;
/** The turntable: degrees a second. Its slab holds R-01 for so long (s), the time for the shuttle to come. */
export const SPIN = -24;
export const SLAB = 2.6;

/** Arrows painted on the decks: [id, x, y, z, quarter turns]; they point to the next one. */
const top = (id: (typeof COURSE)[number]['id']) => deck(id).top + 0.008;
const ARROWS: readonly (readonly [string, number, number, number, 0 | 1 | 2 | 3])[] = [
  ['marche-1', 25.7, top('marche-1'), 13, 3], ['marche-2', 27.2, top('marche-2'), 13, 3], ['marche-3', 28.7, top('marche-3'), 13, 3],
  ['passerelle', 30.7, top('passerelle'), 15.2, 2], ['palier-haut', 30.5, top('palier-haut'), 18.7, 1], ['sommet', 24.4, top('sommet'), 16.5, 3],
];
/** The same on the walls, for who looks up. */
const WALL_ARROWS = [
  ['est', 31.915, 2.6, 14.6, 'west', 'OBJECTIF →'], ['sud', 28.2, 3.5, 21.915, 'north', 'OBJECTIF →'], ['ouest', 20.085, 3.9, 18.6, 'east', 'OBJECTIF →'],
] as const;

export default {
  memories: [
    { id: 'effondrement', label: 'Le dernier palier a déjà cédé', kind: 'flag', initial: false },
    { id: 'sommet-atteint', label: 'Test 2 : sommet atteint', kind: 'flag', initial: false },
    { id: 'indice-sortie', label: 'Test 2 : ZIA a donné la sortie', kind: 'flag', initial: false },
    { id: 'passage-libre', label: 'Test 2 : la porte battante cède', kind: 'flag', initial: true },
    { id: 'passage-direct', label: 'Test 2 : passage pris sans monter', kind: 'flag', initial: false },
    { id: 'saut-installe', label: 'Amélioration « saut » installée', kind: 'flag', initial: false },
    { id: 'borne-jouee', label: 'Borne : R-01 vient d’y passer du temps', kind: 'flag', initial: false },
    { id: 'borne-gagnee', label: 'Borne : ZIA a commenté la victoire', kind: 'flag', initial: false },
    { id: 'borne-parties', label: 'Borne : passages commentés', kind: 'counter', min: 0, max: 9, initial: 0 },
    { id: 'mobilite-passee', label: 'Test 2 : quitté par la porte battante', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    const plate = (id: (typeof COURSE)[number]['id'], params: Record<string, number>, extra: Partial<Entity> = {}) => {
      const { label, at, top, w, d } = deck(id);
      add(platform(id, label, at, top, { w, d, h: Math.max(0.06, top), style: 4, edge: 2, ...params }, extra));
    };
    // mount: 0 a block, 1 floating, 2 legs, 3 brackets, 4 rods from the ceiling.
    for (const id of ['marche-1', 'marche-2', 'marche-3'] as const) plate(id, { style: 0 });
    plate('monte-charge', { mount: 1 }, { route: { points: [[0, LIFT_UP, 0]], mode: 'auto', speed: 0.6, dwell: 2 } } as Partial<Entity>);
    plate('passerelle', { mount: 2, style: 1 });
    plate('tremplin', { mount: 2, tint: 2 }, { spring: { height: 1.1 } } as Partial<Entity>);
    plate('palier-haut', { mount: 2, style: 1 });
    plate('plateau', { kind: 1, mount: 1, edge: 2, style: 0 }, { spin: SPIN } as Partial<Entity>);
    plate('dalle-minute', { mount: 1, tint: 5 }, { trap: { kind: 'collapse', after: SLAB, back: 2 } } as Partial<Entity>);
    plate('navette', { mount: 1, tint: 2 }, { route: { points: [[SHUTTLE, 0, 0]], mode: 'cycle', speed: 0.8, dwell: 1.6 } } as Partial<Entity>);
    for (const id of ['dalle-1', 'dalle-2', 'dalle-3'] as const) plate(id, { mount: 1, tint: 5 }, { trap: { kind: 'collapse', after: 1.4, back: 3 } } as Partial<Entity>);
    plate('dernier-palier', { mount: 1, tint: 3 }, { trap: { kind: 'signal', on: 'largage', after: 1, back: 3 } } as Partial<Entity>);
    plate('sommet', { mount: 1, tint: 3 });
    // The tower: its four legs, and on its face the goal in big, what the player sees first from the door.
    const tower = deck('sommet');
    for (const [k, [dx, dz]] of ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).entries()) add(box(`sommet-pied-${k + 1}`, 'Pied de la tour', [tower.at[0] + dx * 0.92, (tower.top - 0.06) / 2, tower.at[1] + dz * 0.92], [0.08, tower.top - 0.06, 0.08], '#5d666e'));
    add(box('objectif-toile', 'Panneau de la tour', [tower.at[0], 1.95, 15.52], [1.9, 1.7, 0.04], '#1d2730'),
      sign('objectif-tour', 'OBJECTIF', [tower.at[0], 2.5, 15.494], 'north', [1.8, 0.5], { background: '#f2b632', color: '#1d2730' }),
      ...[-0.6, 0, 0.6].map((dx, k) => ({ id: `objectif-fleche-${k + 1}`, label: 'Flèche vers le sommet', position: [tower.at[0] + dx, 1.7, 15.494], size: [0.55, 0.85, 0.01], color: '#f2b632', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'symbol', symbol: 'arrow-up', frame: 'none', clue: false, reveal: 'always' } } as Entity)));
    // The axle of the turntable, from the floor to its hub.
    const hub = deck('plateau');
    add(box('axe-plateau', 'Axe du plateau tournant', [hub.at[0], (hub.top - 0.06) / 2, hub.at[1]], [0.3, hub.top - 0.07, 0.3], '#5d666e'));
    // Lit when the slab lets go: the lamp is the signal of its trap.
    const palier = deck('dernier-palier'), sommet = deck('sommet');
    put('kit:signal-lamp', 'largage', 'Voyant « charge maximale »', [sommet.at[0] - 0.9, 17.4], { position: [sommet.at[0] - 0.9, sommet.top + 0.08, 17.4], mechanism: { type: 'lamp' } });
    add(
      zone('zone-palier', 'Zone · dernier palier', [palier.at[0], palier.top + 0.3, palier.at[1]], [0.7, 0.6, 0.9]),
      zone('zone-sommet', 'Zone · sommet', [sommet.at[0] + 0.15, sommet.top + 0.3, sommet.at[1]], [1.6, 0.6, 1.8]),
      // ---- The goal, lit and signed, faces the door: with the first step under it, the first thing seen.
      box('objectif-panneau', 'Panneau « objectif »', [sommet.at[0], 4.55, 15.55], [2.4, 0.7, 0.06], '#1d2730', { solid: false }),
      sign('objectif', '★ OBJECTIF ★', [sommet.at[0], 4.55, 15.513], 'north', [2.3, 0.6], { background: '#f2b632', color: '#1d2730' }),
      ...[-1.1, 1.1].map((dx, k) => box(`objectif-suspente-${k + 1}`, 'Suspente', [sommet.at[0] + dx, 5.23, 15.55], [0.03, 0.7, 0.03], '#5d666e', { solid: false })),
      sign('plaque-sommet', 'BRAVO.\nLA SORTIE EST EN BAS.', [sommet.at[0], 4.55, 15.587], 'south', [2.3, 0.6], { background: '#22262a', color: '#ffd84d' }),
      sign('depart', 'DÉPART', [27.6, 1.15, 13.9], 'north', [1.2, 0.3], { background: '#1e8a4c' }),
      ...ARROWS.map(([id, x, y, z, turn]) => ({ id: `fleche-${id}`, label: 'Flèche vers l’objectif', position: [x, y, z], size: [0.5, 0.01, 0.5], color: '#f2b632', solid: false, yaw: turn,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'arrow-up', frame: 'none', clue: false, reveal: 'always' } } as Entity)),
      ...WALL_ARROWS.map(([id, x, y, z, way, text]) => sign(`fleche-${id}`, text, [x, y, z], way, [1.6, 0.34], { background: '#f2b632', color: '#1d2730' })),
      { id: 'phare-objectif', label: 'Éclairage de l’objectif', position: [sommet.at[0], 4.4, 13.6], size: [0.12, 0.12, 0.12], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 4, range: 5, angle: 0.8, yaw: Math.PI, pitch: -0.7, on: true, shadows: false } } as unknown as Entity,
    );
    put('kit:trophy-cabinet', 'coupe', 'Vitrine à coupes (vide)', [25.25, 16.5], { position: [25.3, sommet.top + 0.3, 16.5], size: [0.3, 0.6, 0.7] });
    // ---- West, a partition before the way out (greg, 2026-12-26): posters and an arcade cabinet on the side of the entrance, two leaves to push behind it, shut like any wall.
    add(box('cloison', 'Cloison', [PARTITION.x, PARTITION.height / 2, (PARTITION.z0 + PARTITION.z1) / 2], [0.12, PARTITION.height, PARTITION.z1 - PARTITION.z0], '#e8dfc8', { surface: { material: 'plaster', tint: '#e8dfc8' } }),
      poster('affiche-idee', 'agir-idee', [PARTITION.x + 0.066, 1.5, 11], 'east', [0.8, 0.8]),
      poster('affiche-equilibre', 'agir-equilibre', [PARTITION.x + 0.066, 1.5, 13.55], 'east', [0.8, 0.8]),
      zone('zone-borne', 'Zone · devant la borne', [23.3, 0.4, 12.3], [0.5, 0.8, 0.7]));
    // The game leads nowhere: it only makes ZIA think aloud. The world goes on while R-01 plays.
    const game = MINI_GAMES.crossing;
    put('kit:arcade-cabinet', 'borne', 'Borne « Traverser la route »', [22.7, 12.3], { color: CABINET_COLORS.crossing,
      mechanism: { type: 'terminal', prompt: 'Traverser la route', answers: [game.label.toLowerCase()], grid: { game: 'crossing', size: 3, seed: 3001, live: true, window: { frame: 'arcade', accent: CABINET_COLORS.crossing } } } }, 1);
    put('kit:exit-sign', 'balise-sortie', 'Bloc « Sortie »', [20.13, 15.9], { position: [20.13, 1.6, 15.9], mechanism: { type: 'lamp' } }, 1);
    add(sign('sortie-discrete', 'pousser', [20.085, 2.3, 15], 'east', [0.36, 0.1], { background: '#1e8a4c' }),
      // The leaves give way when R-01 leans on them, and swing back behind it.
      zone('zone-battants', 'Zone · porte battante', [20, 0.4, 15], [1.1, 0.8, 1]));
    // ---- The jump: a floppy on a yellow square, in the lane right behind the door (greg, 2026-12-26).
    add(box('disquette-saut-tapis', 'Carré jaune de la disquette', [25, 0.006, 11.1], [0.8, 0.012, 0.8], '#f2b632', { solid: false, surface: { material: 'plaster', tint: '#f2b632' } }),
      { ...painted('disquette-saut-mot', 'SAUT', [25, 11.38], [0.6, 0.18], '#1d2730'), position: [25, 0.016, 11.38], yaw: 2 } as Entity,
      { ...piece(structure, 'floppy', 'disquette-saut', 'Disquette « Saut »', [25, 11], { color: '#d8452e', mechanism: { type: 'item', disk: { kind: 'system', label: 'SAUT' } } }) });
    // ---- Around: safety for show, a charger, the rules.
    put('capsule-station', 'recharge-mobilite', 'Station de recharge', [20.47, 17.2], {}, 1);
    put('kit:traffic-cone', 'cone-1', 'Cône', [24.3, 11.9]);
    put('kit:traffic-cone', 'cone-2', 'Cône', [27.3, 17.7]);
    put('kit:stepladder', 'escabeau', 'Escabeau (réservé aux humains)', [31.4, 21.4]);
    put('kit:fire-extinguisher', 'extincteur-mobilite', 'Extincteur', [23.6, 10.16], { position: [23.6, 0.75, 10.16] });
    put('kit:calibration-target', 'mire', 'Mire de réception des chutes', [27.8, 21.2]);
    put('kit:first-aid-cabinet', 'boulons', 'Boulons de rechange', [31.85, 19.8], { position: [31.85, 1, 19.8] }, 3);
    add(
      sign('test-2', 'TEST 2 · PRENDRE DE LA HAUTEUR', [28.6, 3.4, 10.085], 'south', [3.8, 0.42]),
      sign('test-2-regle', 'Rejoignez la sortie.', [28.6, 3.02, 10.085], 'south', [3.8, 0.24], { background: '#e6ebee', color: '#22313c' }),
      paper('accidents', 'SÉCURITÉ', ['Jours sans accident : 0', 'Jours sans déclaration', 'd’accident : 4 218'], [26.6, 1.4, 10.085], 'south', [0.46, 0.6]),
      poster('affiche-chemin', 'agir-chemin', [31.915, 1.4, 17.4], 'west', [0.8, 0.8]),
      { ...painted('sol-depart', 'DÉPART', [25.05, 11.9], [0.9, 0.24], '#d8452e'), yaw: 2 } as Entity,
      // On the mat, not under it.
      { ...painted('sol-chute', 'ZONE DE CHUTE', [23.9, 19.2], [2.4, 0.36], '#ffffff'), position: [23.9, 0.018, 19.2] } as Entity,
    );
  },
  reactions: [
    { id: 'mobilite-debut', label: 'Test 2 : ZIA montre la disquette de saut', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-mobilite' }],
      do: [wait(0.8), when([{ memory: 'saut-installe', is: false }], [zia('Test deux : la mobilité. La disquette de saut est devant vous, par terre. C’est notre façon de remettre du matériel.', 'happy'), wait(25),
        when([{ memory: 'saut-installe', is: false }, { entity: 'zone-mobilite', is: true }], [zia('La disquette de saut est toujours à l’entrée, sur le carré jaune. Elle ne sautera pas toute seule.', 'mischief')])])] },
    { id: 'saut-pris', label: 'Disquette : le saut est installé', group: '03 Test 2', once: true, when: [{ on: 'activated', entity: 'disquette-saut' }],
      do: [set('saut-installe', true), { do: 'capability', capability: 'jump', op: 'grant' }, { do: 'sound', cue: 'insert' }, say('Bouton « Saut » ou [Espace]. Restez appuyé pour sauter plus haut.', 7), wait(5),
        zia('La consigne est simple : rejoignez la sortie. Nous n’avons pas précisé laquelle est la plus longue.', 'neutral')] },
    // The cabinet (greg, 2026-12-26): no use but what ZIA makes of it. Stopping before it is needed, not passing by.
    { id: 'borne-approche', label: 'Borne : ZIA la présente', group: '03 Test 2', once: true, when: [{ on: 'held', entity: 'zone-borne', seconds: 1.5 }],
      do: [zia('Cette borne ne fait pas partie du test. Elle mesure le temps que vous ne passez pas à travailler.', 'curious')] },
    // What she thinks of a game waits until R-01 leaves: the window of the game hides her messages.
    { id: 'borne-jeu', label: 'Borne : R-01 y passe du temps', group: '03 Test 2', when: [{ on: 'held', entity: 'zone-borne', seconds: 8 }], do: [set('borne-jouee', true)] },
    { id: 'borne-quittee', label: 'Borne : ce que ZIA en pense', group: '03 Test 2', rerun: 'ignore', when: [{ on: 'turns-off', entity: 'zone-borne' }], if: { mode: 'all', terms: [{ memory: 'borne-jouee', is: true }] },
      do: [set('borne-jouee', false), first([
        [[{ entity: 'borne', is: true }, { memory: 'borne-gagnee', is: false }], [set('borne-gagnee', true), zia('Route traversée. Productivité : nulle. Réflexes : en progrès. L’entreprise garde les réflexes.', 'proud')]],
        [[{ memory: 'borne-parties', compare: 'equal', value: 0 }], [count('borne-parties'), zia('Vous avez traversé une route qui ne mène nulle part. Au moins, cela améliore vos réflexes.', 'mischief')]],
        [[{ memory: 'borne-parties', compare: 'equal', value: 1 }], [count('borne-parties'), zia('Votre productivité reste à zéro. Elle est stable. Nous apprécions la stabilité.', 'concerned')]],
      ])] },
    { id: 'battants-poussee', label: 'Porte battante : R-01 la pousse', group: '03 Test 2', rerun: 'restart', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-battants', is: true }, { memory: 'passage-libre', is: true }] } }],
      do: [turnOn('plan-door-passage-direct'), { do: 'sound', cue: 'door-open' }, set('mobilite-passee', true)] },
    { id: 'battants-retour', label: 'Porte battante : elle revient', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-off', entity: 'zone-battants' }],
      do: [wait(0.6), when([{ entity: 'zone-battants', is: false }], [turnOff('plan-door-passage-direct')])] },
    // Just before the top, once: the slab lets go, R-01 is back at the foot, the way out in sight.
    { id: 'effondre', label: 'Le dernier palier cède (une seule fois)', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-palier' }],
      do: [set('effondrement', true), wait(0.25), turnOn('largage'), { do: 'sound', cue: 'thud' }, wait(2.5),
        zia('Un incident technique vous ramène au départ. Votre progression a été enregistrée. Votre position, non.', 'concerned'), wait(3), turnOff('largage')] },
    { id: 'sommet', label: 'Sommet atteint', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-sommet' }],
      do: [set('sommet-atteint', true), { do: 'sound', cue: 'success' },
        when([{ memory: 'reponse-fausse', is: true }], [zia('Vous y êtes. D’ici, on aperçoit presque l’accueil. Presque.', 'proud')], [zia('Le sommet. Personne n’y va jamais : la sortie est en bas. Admirez la vue, elle est comprise dans le test.', 'proud')])] },
    { id: 'sortie-indice', label: 'Trop long, ou batterie faible : ZIA montre la sortie', group: '03 Test 2', once: true,
      when: [{ on: 'memory-reaches', memory: 'temps-mobilite', compare: 'at-least', value: HINT_AFTER }, { on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-mobilite', is: true }, { memory: 'temps-mobilite', compare: 'at-least', value: 60 }, { stat: 'battery-left', compare: 'at-most', value: HINT_BATTERY }] } }],
      if: { mode: 'all', terms: [{ entity: 'zone-mobilite', is: true }] },
      do: [set('indice-sortie', true), zia('Nous cherchons des employés qui savent prendre de la hauteur, pas qui y passent leur journée.', 'concerned'), wait(5),
        zia('La porte n’a jamais été verrouillée. Derrière la cloison. Il suffisait de pousser. Nous apprécions votre capacité à transformer une tâche simple en projet complexe.', 'mischief'), turnOn('balise-sortie'), wait(90), turnOff('balise-sortie')] },
  ],
  routes: [
    { id: 'ligne-parcours', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[25, 11.6], [25, 12.2]] },
    { id: 'ligne-sortie', profile: 'floor-line', color: 'green', width: 0.05, points: [[21.6, 15], [20.2, 15]] },
    { id: 'zone-chute', profile: 'floor-line', color: 'yellow', width: 0.14, style: 'hazard', points: [[20.88, 15.68], [23.57, 15.68], [23.57, 17.88], [26.92, 17.88], [26.92, 21.22], [20.88, 21.22], [20.88, 15.68]] },
    { id: 'tuyau-mobilite', profile: 'pipe', color: 'blue', radius: 0.08, clamps: true, points: [[31.6, 5.5, 10.4, 4], [31.6, 5.5, 21.6, 4]] },
  ],
} satisfies NiveauPart;

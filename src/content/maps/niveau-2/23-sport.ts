// Level 2, room 23, test 06: the legs R-01 has not got. Two lanes: west to east at full speed round
// three barriers, stop in the braking zone, back west between the cones, through a timed door, then a
// low passage. Two countdowns, on the player's screen: up to the stop, then up to the door. The time
// is counted by the world (30 steps a second whatever the display does).
import { piece, turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import { add as plus, call, first, painted, poster, set, sign, wait, when, zia, zone, type NiveauPart } from '../niveau-1/commun';
import { cladding, floorSymbol, mockDoor } from '../niveau-1/surfaces';
import { box, COURSE_LIMITS, INK, NAVY, PAPER, ROOMS, YELLOW } from './commun';

/** The walls inside the room: between the lanes (z), before the arrival (x), over the low passage (z). */
export const LANES = { divider: 17.2, west: 5, crawl: 21.2, strip: 21.2 } as const;
/** The timed door, in the west partition; the way back to the start after a failure, in the divider. */
export const TIMED = { z: 19.2, width: 1.3 } as const;
export const RETURN = { x: 5.9, width: 1.2 } as const;
/** The low passage: a folded R-01 is 0.28 m high. */
export const CRAWL = { x: 2.5, width: 1.1, height: 0.33 } as const;
export const START = { x: 2.3, z: 15.65 } as const;
export const BRAKE = { x0: 15.9, x1: 16.9 } as const;
/** The six cones, all on the line of the timed door, and the four barriers that make R-01 go round them. */
export const CONES = [15.4, 13.65, 11.9, 10.15, 8.4, 6.65] as const;
export const BARRIERS = [[14.5, 'n'], [12.8, 's'], [11.05, 'n'], [9.3, 's']] as const;
/** The three barriers of the sprint: the boost is held round them, or the time runs out. */
export const HURDLES = [[7.2, 's'], [9.7, 'n'], [12.2, 's']] as const;
/** State of the course: 0 waiting, 1 sprint, 2 slalom, 3 past the timed door, 4 arrived. */
const STATE = 'course', CHRONO = 'chrono', LIMIT = 'chrono-limite', FIFTH = 'chrono-cinquieme', LEFT = 'temps-restant';
const at = (value: number) => ({ memory: STATE, compare: 'equal', value }) as const;
/** A new countdown: `tenths` from now. */
const countFrom = (tenths: number) => [set(CHRONO, 0), set(FIFTH, 0), set(LIMIT, tenths), set(LEFT, tenths), ...TIME_LAMPS.map(k => turnOn(`chrono-${k}`))];
/** The countdown of leg 0 (sprint) or 1 (slalom), longer after 3 failures, then after 6. */
const leg = (rank: 0 | 1) => first([
  [[{ memory: 'course-echecs', compare: 'at-least', value: 6 }], countFrom(COURSE_LIMITS[2][rank])],
  [[{ memory: 'course-echecs', compare: 'at-least', value: 3 }], countFrom(COURSE_LIMITS[1][rank])],
], countFrom(COURSE_LIMITS[0][rank]));
const HIGH = 0.95, TIME_LAMPS = [1, 2, 3, 4, 5] as const;

const wall = (id: string, label: string, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], [y0, y1]: readonly [number, number], tint = '#cdd7dc'): Entity =>
  box(id, label, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], tint);
/** A gate that slides into the wall beside it. */
const gate = (id: string, label: string, position: readonly [number, number, number], size: readonly [number, number, number], travel: readonly [number, number, number]): Entity =>
  ({ id, label, position: [...position], size: [...size], color: YELLOW, solid: true, surface: { material: 'hazard' }, mechanism: { type: 'door', travel: [...travel], seconds: 0.5 } }) as unknown as Entity;

export default {
  memories: [
    { id: 'boost-donne', label: 'Test 06 : l’accélération est installée', kind: 'flag', initial: false },
    { id: STATE, label: 'Test 06 : étape de la course', kind: 'counter', min: 0, max: 4, initial: 0 },
    { id: CHRONO, label: 'Test 06 : chronomètre (dixièmes)', kind: 'counter', min: 0, max: 9999, initial: 0 },
    { id: LIMIT, label: 'Test 06 : temps accordé (dixièmes)', kind: 'counter', min: 0, max: 9999, initial: COURSE_LIMITS[0][0] },
    { id: LEFT, label: 'Temps restant', kind: 'counter', min: 0, max: 9999, initial: 0, hud: 'tenths' },
    { id: FIFTH, label: 'Test 06 : cinquièmes du temps écoulés', kind: 'counter', min: 0, max: 99, initial: 0 },
    { id: 'course-echecs', label: 'Test 06 : échecs', kind: 'counter', min: 0, max: 999, initial: 0 },
    { id: 'test06-pass', label: 'Test 06 réussi', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    const { divider, west, crawl, strip } = LANES;
    const [gateFrom, gateTo] = [RETURN.x - RETURN.width / 2, RETURN.x + RETURN.width / 2];
    const [timedFrom, timedTo] = [TIMED.z - TIMED.width / 2, TIMED.z + TIMED.width / 2];
    const [lowFrom, lowTo] = [CRAWL.x - CRAWL.width / 2, CRAWL.x + CRAWL.width / 2];
    add(
      // ---- The walls of the course.
      wall('mur-couloirs-1', 'Mur entre les couloirs', [0.08, gateFrom], [divider - 0.06, divider + 0.06], [0, HIGH]),
      wall('mur-couloirs-2', 'Mur entre les couloirs', [gateTo, 15.6], [divider - 0.06, divider + 0.06], [0, HIGH]),
      gate('portillon-retour', 'Portillon de retour', [RETURN.x, 0.45, divider], [RETURN.width, 0.86, 0.06], [RETURN.width, 0, 0]),
      wall('cloison-ouest-1', 'Cloison d’arrivée', [west - 0.06, west + 0.06], [divider + 0.06, timedFrom], [0, HIGH]),
      wall('cloison-ouest-2', 'Cloison d’arrivée', [west - 0.06, west + 0.06], [timedTo, 23.92], [0, HIGH]),
      gate('porte-chrono', 'Porte temporisée', [west, 0.45, TIMED.z], [0.06, 0.86, TIMED.width], [0, 0, TIMED.width]),
      wall('muret-decor', 'Muret des vestiaires', [west + 0.06, 17.92], [strip - 0.05, strip + 0.05], [0, 0.6]),
      wall('passage-gauche', 'Portique bas', [0.08, lowFrom], [crawl - 0.1, crawl + 0.1], [0, HIGH]),
      wall('passage-droite', 'Portique bas', [lowTo, west - 0.06], [crawl - 0.1, crawl + 0.1], [0, HIGH]),
      wall('passage-linteau', 'Linteau du passage compact', [lowFrom, lowTo], [crawl - 0.1, crawl + 0.1], [CRAWL.height, HIGH], '#d9a92a'),
      sign('passage-texte', 'PASSAGE COMPACT', [CRAWL.x, 0.62, crawl - 0.11], 'north', [1.05, 0.2], { background: YELLOW, color: INK }),
      wall('amortisseur', 'Mur amortisseur', [17.6, 17.92], [14.1, 17.1], [0, 0.8], '#a8433f'),
      // ---- The start: a gantry with its two lights, a mark on the floor.
      ...[14.35, 16.95].map((z, k) => box(`portique-pied-${k + 1}`, 'Portique de départ', [4, 0.8, z], [0.1, 1.6, 0.1], '#3a444c')),
      box('portique-poutre', 'Portique de départ', [4, 1.65, 15.65], [0.14, 0.14, 2.7], '#3a444c', { solid: false }),
      sign('portique-depart', 'ATTENDEZ LE FEU VERT', [3.92, 1.95, 15.65], 'west', [2.4, 0.3], { background: YELLOW, color: INK }),
      zone('zone-depart', 'Zone · départ', [START.x, 0.5, START.z], [1.3, 1, 2]),
      { ...painted('sol-depart', 'DÉPART', [START.x, START.z], [1.6, 0.42], YELLOW), yaw: 3 },
      { ...painted('sol-sprint', 'SPRINT', [5.4, 14.75], [1.6, 0.4], '#ffffff'), yaw: 3 },
      { ...painted('sol-frein', 'STOP', [(BRAKE.x0 + BRAKE.x1) / 2, START.z], [1.1, 0.42], '#ffffff'), yaw: 3 },
      zone('zone-freinage', 'Zone · freinage', [(BRAKE.x0 + BRAKE.x1) / 2, 0.5, 15.6], [BRAKE.x1 - BRAKE.x0, 1, 3]),
      // R-01 under the door when the time runs out has made it: nothing shuts behind it.
      zone('zone-seuil', 'Zone · seuil de la porte temporisée', [west, 0.5, TIMED.z], [0.56, 1, TIMED.width]),
      zone('zone-porte-passee', 'Zone · porte temporisée passée', [2.45, 0.5, 19.15], [4.6, 1, 3.7]),
      zone('zone-arrivee', 'Zone · arrivée', [2.45, 0.5, 22.75], [4.6, 1, 2.1]),
      { ...painted('sol-arrivee', 'ARRIVÉE', [2.5, 22.5], [1.7, 0.42], '#ffffff'), yaw: 2 },
      ...[[13.65, 20.1], [11.9, 18.3], [7.5, 18.3]].map(([x, z], k) => floorSymbol(`slalom-fleche-${k + 1}`, 'Sens du slalom', 'arrow', [x!, 0.006, z!], 0.5, YELLOW, 2)),
      // ---- The time, over the timed door: five lamps go out one after the other.
      ...[-1.25, 1.25].map((dz, k) => box(`chrono-pied-${k + 1}`, 'Pied du chronomètre', [west, 1.3, TIMED.z + dz], [0.06, 0.7, 0.06], '#3a444c', { solid: false })),
      box('chrono-tableau', 'Chronomètre de la porte', [west, 1.75, TIMED.z], [0.08, 0.36, 2.7], '#14181b', { solid: false }),
      sign('chrono-titre', 'TEMPS RESTANT', [west + 0.046, 1.75, TIMED.z], 'east', [2.4, 0.24], { background: '#14181b', color: YELLOW }),
    );
    for (const [id, z, tint] of [['feu-rouge', 15.2, '#e0483e'], ['feu-vert', 16.1, '#3fae5a']] as const) add({ ...piece(structure, 'kit:rotating-beacon', id, id === 'feu-rouge' ? 'Feu rouge' : 'Feu vert', [4, z], { position: [3.9, 1.42, z], size: [0.26, 0.3, 0.26], color: tint }), mechanism: { type: 'lamp' } } as Entity);
    for (const k of TIME_LAMPS) put('kit:signal-lamp', `chrono-${k}`, `Temps restant ${k}`, [west, TIMED.z], { position: [west, 2.01, TIMED.z + 1.1 - (k - 1) * 0.55], color: '#ffb000', mechanism: { type: 'lamp' } });
    CONES.forEach((x, k) => put('kit:traffic-cone', `cone-${k + 1}`, `Cône ${k + 1}`, [x, TIMED.z]));
    // Stopped as a whole: a folded R-01 would pass under its boards, so a kick board shows that it does not.
    const barrier = (id: string, label: string, x: number, z: number) => {
      put('kit:site-barrier', id, label, [x, z], { size: [0.3, 0.8, 1.3], position: [x, 0.4, z], colliders: undefined }, 1);
      add(box(`${id}-bas`, 'Plinthe de barrière', [x, 0.17, z], [0.04, 0.26, 1.14], YELLOW, { solid: false, surface: { material: 'hazard' } }));
    };
    BARRIERS.forEach(([x, side], k) => barrier(`barriere-${k + 1}`, `Barrière ${k + 1}`, x, side === 'n' ? 17.94 : 20.47));
    HURDLES.forEach(([x, side], k) => barrier(`haie-${k + 1}`, `Haie ${k + 1}`, x, side === 'n' ? 14.76 : 16.48));
    // ---- Around: what a gymnasium needs, and what R-01 does not.
    put('capsule-station', 'recharge-sport', 'Station de recharge', [7.4, 14.42]);
    put('kit:diagnostic-station', 'terminal-sport', 'Terminal du médecin du sport', [0.42, 16.55], {}, 1);
    put('kit:robot-lockers', 'armoire-sport', 'Casiers à muscles (vides)', [17.6, 23], {}, 3);
    put('kit:changing-bench', 'banc-sport', 'Banc de vestiaire', [15.2, 23.6], {}, 2);
    put('kit:water-cooler', 'fontaine-sport', 'Fontaine à eau (sueur obligatoire)', [13.9, 23.7], {}, 2);
    put('kit:stretcher', 'brancard', 'Brancard (déjà sorti)', [11.6, 23.2], {}, 1);
    const padded = ['rubber-floor', '#3b5468'] as const;
    add(
      sign('test-06', 'TEST 06 · APTITUDE SPORTIVE', [7.4, 2.85, 14.085], 'south', [4.4, 0.42], { background: NAVY }),
      sign('test-06-regle', 'Sprint accéléré. Arrêt. Slalom.\nPorte temporisée. Passage compact.', [7.4, 2.4, 14.085], 'south', [4.4, 0.36], { background: PAPER, color: INK }),
      ...mockDoor('vestiaires', 'human', 'VESTIAIRES\nCONDAMNÉS', 'east', [17.925, 22.4]),
      cladding('soubassement-nord-1', 'Soubassement renforcé', ROOMS.sport, 'north', [0.08, 10.43], [0, 0.7], padded),
      cladding('soubassement-nord-2', 'Soubassement renforcé', ROOMS.sport, 'north', [12.07, 17.92], [0, 0.7], padded),
      cladding('soubassement-ouest', 'Soubassement renforcé', ROOMS.sport, 'west', [14.08, 23.92], [0, 0.7], padded),
      cladding('soubassement-sud', 'Soubassement renforcé', ROOMS.sport, 'south', [3.32, 17.92], [0, 0.7], padded),
      cladding('soubassement-est', 'Soubassement renforcé', ROOMS.sport, 'east', [14.08, 21.9], [0, 0.7], padded),
      poster('affiche-sport-1', 'agir-vite', [13.6, 1.75, 14.085], 'south', [0.9, 0.9]),
      poster('affiche-sport-2', 'effort', [15.4, 1.75, 14.085], 'south', [0.9, 0.9]),
      poster('affiche-sport-4', 'agir-performances', [0.085, 1.75, 20], 'east', [0.9, 0.9]),
    );
  },
  reactions: [
    { id: 'sport-debut', label: 'Test 06 : l’accélération', group: '23 Test 06', once: true, when: [{ on: 'turns-on', entity: 'zone-sport' }],
      do: [turnOn('feu-rouge'), wait(0.6), { do: 'capability', capability: 'boost', op: 'grant' }, { do: 'sound', cue: 'insert' }, set('boost-donne', true),
        zia('L’activité sportive est obligatoire, y compris pour les employés ne possédant aucun muscle.', 'neutral'),
        { do: 'say', text: 'Maintenez [Maj] ou le bouton d’accélération en avançant. Essayez dans la ligne droite, vers la gauche.', seconds: 8 }, wait(6),
        zia('Le chronomètre part au feu vert, sur la case DÉPART. Vous pouvez vous échauffer avant. Rien ne chauffera.', 'neutral')] },
    { id: 'course-depart', label: 'Test 06 : à vos marques', group: '23 Test 06', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-depart', is: true }, { memory: 'boost-donne', is: true }, { memory: 'test06-pass', is: false }, at(0)] } }],
      do: [turnOff('portillon-retour'), turnOff('porte-chrono'), turnOff('feu-vert'), turnOn('feu-rouge'), { do: 'sound', cue: 'lamp' }, wait(1), { do: 'sound', cue: 'lamp' }, wait(1),
        // Left the mark before the light: nothing starts, the mark is there to be taken again.
        when([{ entity: 'zone-depart', is: true }], [leg(0), set(STATE, 1), turnOff('feu-rouge'), turnOn('feu-vert'), { do: 'sound', cue: 'success' }, { do: 'say', text: 'Partez ! Accélérez jusqu’à la zone STOP.', seconds: 3 }],
          [turnOn('portillon-retour'), zia('Faux départ. Reprenez la case.', 'neutral')])] },
    { id: 'chronometre', label: 'Test 06 : chronomètre', group: '23 Test 06', when: [{ on: 'every', seconds: 0.1 }], if: { mode: 'any', terms: [at(1), at(2)] },
      do: [plus(CHRONO), { do: 'calc', memory: FIFTH, a: { memory: CHRONO }, op: 'multiply', b: 5 }, { do: 'calc', memory: FIFTH, a: { memory: FIFTH }, op: 'divide', b: { memory: LIMIT } },
        { do: 'calc', memory: LEFT, a: { memory: LIMIT }, op: 'subtract', b: { memory: CHRONO } }] },
    // The last three seconds are heard, faster and faster.
    ...[30, 20, 10, 5].map(tenths => ({ id: `chrono-bip-${tenths}`, label: `Test 06 : plus que ${String(tenths / 10).replace('.', ',')} s`, group: '23 Test 06', when: [{ on: 'memory-reaches' as const, memory: LEFT, compare: 'at-most' as const, value: tenths }], if: { mode: 'any' as const, terms: [at(1), at(2)] }, do: [{ do: 'sound' as const, cue: 'detect' as const }] })),
    ...TIME_LAMPS.map(k => ({ id: `chrono-eteint-${k}`, label: `Test 06 : ${k} cinquième(s) du temps`, group: '23 Test 06', when: [{ on: 'memory-reaches' as const, memory: FIFTH, compare: 'at-least' as const, value: k }], do: [turnOff(`chrono-${k}`)] })),
    { id: 'freinage', label: 'Test 06 : arrêt dans la zone, la porte s’ouvre', group: '23 Test 06', when: [{ on: 'held', entity: 'zone-freinage', seconds: 0.5 }], if: { mode: 'all', terms: [at(1)] },
      do: [set(STATE, 2), leg(1), turnOn('porte-chrono'), { do: 'sound', cue: 'door-open' }, { do: 'say', text: 'Arrêt validé. Retour par le slalom, avant la fermeture !', seconds: 3 }] },
    { id: 'course-echec', label: 'Test 06 : temps écoulé', group: '23 Test 06', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ a: { memory: CHRONO }, compare: 'at-least', b: { memory: LIMIT } }, { is: true, group: { mode: 'any', terms: [at(1), at(2)] } }] } }],
      do: [set(STATE, 0), set(LEFT, 0), turnOff('porte-chrono'), turnOff('feu-vert'), turnOn('feu-rouge'), turnOn('portillon-retour'), { do: 'sound', cue: 'error' }, plus('course-echecs'),
        first([
          [[{ memory: 'course-echecs', compare: 'equal', value: 1 }], [zia('Temps écoulé. L’accélération n’était pas décorative. Reprenez au départ.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'equal', value: 3 }], [zia('Temps écoulé. Nous avons mal réglé le chronomètre. Il est maintenant réglé pour vous.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'equal', value: 6 }], [zia('Temps écoulé. La porte attendra davantage. Elle est en contrat à durée indéterminée.', 'neutral')]],
        ], [zia('Temps écoulé. Votre endurance à l’échec est notée.', 'neutral')])] },
    { id: 'porte-passee', label: 'Test 06 : porte temporisée passée', group: '23 Test 06', // Also after the time (0): R-01 slipped through while the door was closing must never stay shut in there (greg, 2026-12-27).
      when: [
        { on: 'becomes-true', if: { mode: 'all', terms: [at(2), { entity: 'zone-seuil', is: true }] } },
        { on: 'becomes-true', if: { mode: 'all', terms: [{ memory: STATE, compare: 'at-most', value: 2 }, { memory: 'boost-donne', is: true }, { entity: 'zone-porte-passee', is: true }] } },
      ],
      do: [set(STATE, 3), set(LEFT, 0), turnOn('porte-chrono'), turnOff('feu-rouge'), turnOn('portillon-retour'), { do: 'sound', cue: 'detect' }, { do: 'say', text: 'La porte reste ouverte. Repliez-vous pour le passage bas : [1].', seconds: 5 }] },
    { id: 'course-pass', label: 'Test 06 : arrivée', group: '23 Test 06', once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [at(3), { entity: 'zone-arrivee', is: true }] } }], do: [set(STATE, 4), call('test06-pass')] },
    { id: 'test06-pass', label: 'Test 06 réussi : les résultats s’ouvrent', group: '23 Test 06', once: true, when: [],
      do: [set('test06-pass', true), ...TIME_LAMPS.map(k => turnOff(`chrono-${k}`)), { do: 'sound', cue: 'success' },
        first([
          [[{ memory: 'course-echecs', compare: 'equal', value: 0 }], [zia('Test 06 validé au premier essai. Aucun muscle n’a été détecté. Aucun n’a manqué.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'at-most', value: 3 }], [zia('Test 06 validé. Vos essais précédents seront comptés comme de l’échauffement.', 'neutral')]],
        ], [zia('Test 06 validé. La persévérance n’était pas évaluée. Dommage.', 'neutral')]),
        turnOn('plan-door-resultats'), { do: 'sound', cue: 'door-open' }] },
  ],
  routes: [
    { id: 'ligne-sprint', profile: 'floor-line', color: 'white', width: 0.08, arrows: 'forward', points: [[3.4, 15.65], [5.6, 15.4], [7.2, 14.95], [9.7, 16.2], [12.2, 14.95], [14, 15.4], [15.6, 15.6]] },
    { id: 'bord-freinage', profile: 'floor-line', color: 'red', width: 0.14, style: 'hazard', points: [[BRAKE.x0, 14.2], [BRAKE.x1, 14.2], [BRAKE.x1, 17], [BRAKE.x0, 17], [BRAKE.x0, 14.2]] },
    { id: 'case-depart', profile: 'floor-line', color: 'yellow', width: 0.1, points: [[1.6, 14.6], [3, 14.6], [3, 16.7], [1.6, 16.7], [1.6, 14.6]] },
    { id: 'seuil-chrono', profile: 'floor-line', color: 'yellow', width: 0.14, style: 'hazard', points: [[5.2, 18.6], [5.2, 19.8]] },
    { id: 'gaine-sport', profile: 'pipe', color: 'metal', radius: 0.12, clamps: true, points: [[0.6, 3.7, 14.4, 4], [17.4, 3.7, 14.4, 4]] },
    { id: 'chemin-cables', profile: 'cable', look: 'tray', color: 'black', radius: 0.03, sag: 0, points: [[0.09, 3.4, 14.6, 1], [0.09, 3.4, 23.6, 1]] },
  ],
} satisfies NiveauPart;

// Level 1, room 03: test 2, the climb (docs/183). A real course goes up round the room: jumps, a lift
// that starts under R-01, walkways, a moving platform, slabs that fall. Just before the top it gives
// way, once. The way out, behind the tower, has been open all along.
import { say, turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import { painted, paper, platform, poster, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** Seconds in the room, or battery left (%), from which ZIA gives the way out away. */
export const HINT_AFTER = 300;
export const HINT_BATTERY = 25;

/** The course, in order: its decks (centre, height of the top, width along x, depth along z). */
export interface Deck { readonly id: string; readonly label: string; readonly at: readonly [number, number]; readonly top: number; readonly w: number; readonly d: number }
export const COURSE = [
  { id: 'marche-1', label: 'Première marche', at: [28.6, 11.4], top: 0.12, w: 1.4, d: 1.4 },
  { id: 'marche-2', label: 'Deuxième marche', at: [30.4, 11.4], top: 0.38, w: 1.6, d: 1.4 },
  { id: 'monte-charge', label: 'Monte-charge', at: [30.6, 12.95], top: 0.44, w: 1.2, d: 1.2 },
  { id: 'passerelle-1', label: 'Passerelle', at: [30.6, 14.6], top: 1.5, w: 1, d: 1.9 },
  { id: 'passerelle-2', label: 'Passerelle', at: [30.6, 17.1], top: 1.6, w: 1, d: 2.2 },
  { id: 'plot-1', label: 'Plot', at: [30.6, 19.3], top: 1.85, w: 1, d: 1 },
  { id: 'navette', label: 'Plateforme navette', at: [29.2, 20.6], top: 1.85, w: 1, d: 1 },
  { id: 'plot-2', label: 'Plot', at: [25.2, 20.6], top: 2, w: 1, d: 1.1 },
  { id: 'dalle-1', label: 'Dalle provisoire', at: [23.9, 20.6], top: 2.2, w: 0.8, d: 0.8 },
  { id: 'dalle-2', label: 'Dalle provisoire', at: [22.7, 20.2], top: 2.4, w: 0.8, d: 0.8 },
  { id: 'dalle-3', label: 'Dalle provisoire', at: [22.7, 19], top: 2.6, w: 0.8, d: 0.8 },
  { id: 'dernier-palier', label: 'Dernier palier', at: [22.7, 17.6], top: 2.75, w: 1.2, d: 1.2 },
  { id: 'sommet', label: 'Sommet', at: [22.7, 15.6], top: 2.95, w: 1.8, d: 1.8 },
] as const satisfies readonly Deck[];
const deck = (id: (typeof COURSE)[number]['id']) => COURSE.find(item => item.id === id)! as Deck;
/** How far the lift takes R-01 up, and the shuttle across. */
export const LIFT_UP = 1;
export const SHUTTLE = -2.7;

export default {
  memories: [
    { id: 'effondrement', label: 'Le dernier palier a déjà cédé', kind: 'flag', initial: false },
    { id: 'sommet-atteint', label: 'Test 2 : sommet atteint', kind: 'flag', initial: false },
    { id: 'indice-sortie', label: 'Test 2 : ZIA a donné la sortie', kind: 'flag', initial: false },
    { id: 'passage-direct', label: 'Test 2 : passage pris sans monter', kind: 'flag', initial: false },
    { id: 'saut-installe', label: 'Amélioration « saut » installée', kind: 'flag', initial: false },
  ],
  entities: ({ put, add }) => {
    const plate = (id: (typeof COURSE)[number]['id'], params: Record<string, number>, extra: Partial<Entity> = {}) => {
      const { label, at, top, w, d } = deck(id);
      add(platform(id, label, at, top, { w, d, h: Math.max(0.06, top), style: 4, edge: 2, ...params }, extra));
    };
    // mount: 0 a block, 1 floating, 2 legs, 3 brackets, 4 rods from the ceiling.
    plate('marche-1', { style: 0 });
    plate('marche-2', { style: 0 });
    plate('monte-charge', { mount: 1 }, { route: { points: [[0, LIFT_UP, 0]], mode: 'auto', speed: 0.6, dwell: 2 } } as Partial<Entity>);
    for (const id of ['passerelle-1', 'passerelle-2', 'plot-1', 'plot-2'] as const) plate(id, { mount: 2, style: id.startsWith('plot') ? 4 : 1 });
    plate('navette', { mount: 1, tint: 2 }, { route: { points: [[SHUTTLE, 0, 0]], mode: 'cycle', speed: 0.7, dwell: 1.5 } } as Partial<Entity>);
    for (const id of ['dalle-1', 'dalle-2', 'dalle-3'] as const) plate(id, { mount: 1, tint: 5 }, { trap: { kind: 'collapse', after: 1.4, back: 3 } } as Partial<Entity>);
    plate('dernier-palier', { mount: 1, tint: 3 }, { trap: { kind: 'signal', on: 'largage', after: 1, back: 3 } } as Partial<Entity>);
    plate('sommet', { mount: 2 });
    // Lit when the slab lets go: the lamp is the signal of its trap.
    put('kit:signal-lamp', 'largage', 'Voyant « charge maximale »', [23.45, 14.8], { position: [23.45, 3.03, 14.8], mechanism: { type: 'lamp' } });
    const palier = deck('dernier-palier');
    add(
      zone('zone-palier', 'Zone · dernier palier', [palier.at[0], palier.top + 0.3, palier.at[1]], [0.9, 0.6, 0.7]),
      zone('zone-sommet', 'Zone · sommet', [22.7, 3.25, 15.6], [1.6, 0.6, 1.6]),
      // ---- The top: a trophy nobody engraved.
      sign('plaque-sommet', 'BRAVO.\nLA SORTIE EST EN BAS.', [22.7, 3.75, 14.72], 'south', [1.5, 0.5], { background: '#22262a', color: '#ffd84d' }),
    );
    put('kit:trophy-cabinet', 'coupe', 'Vitrine à coupes (vide)', [22.7, 14.95], { position: [22.7, 3.25, 14.95], size: [0.6, 0.6, 0.24] });
    // ---- At the foot of the tower, a screen of crates hides the way out from the door.
    put('kit:mobile-shelving', 'rayonnage-ecran', 'Rayonnage mobile', [23.4, 12.8], {}, 3);
    put('kit:stacked-boxes', 'cartons-mobilite', 'Cartons « issue de secours »', [22.3, 12.6]);
    put('kit:site-barrier', 'barriere-mobilite', 'Barrière', [21.2, 12.4]);
    put('kit:exit-sign', 'balise-sortie', 'Bloc « Sortie »', [20.13, 15.8], { position: [20.13, 1.6, 15.8], mechanism: { type: 'lamp' } }, 1);
    add(sign('sortie-discrete', 'sortie', [20.085, 2.25, 15], 'east', [0.32, 0.1], { background: '#1e8a4c' }));
    // ---- Around: safety for show, a charger, the rules.
    put('capsule-station', 'recharge-mobilite', 'Station de recharge', [20.47, 18.2], {}, 1);
    put('kit:traffic-cone', 'cone-1', 'Cône', [27.4, 13.2]);
    put('kit:traffic-cone', 'cone-2', 'Cône', [27.3, 18.6]);
    put('kit:stepladder', 'escabeau', 'Escabeau (réservé aux humains)', [31.4, 21.4]);
    put('kit:fire-extinguisher', 'extincteur-mobilite', 'Extincteur', [24.2, 10.16], { position: [24.2, 0.75, 10.16] });
    put('kit:calibration-target', 'mire', 'Mire de réception des chutes', [26.6, 16.4]);
    put('kit:first-aid-cabinet', 'boulons', 'Boulons de rechange', [31.85, 19.8], { position: [31.85, 1, 19.8] }, 3);
    add(
      sign('test-2', 'TEST 2 · PRENDRE DE LA HAUTEUR', [28.6, 3.4, 10.085], 'south', [3.8, 0.42]),
      sign('test-2-regle', 'Rejoignez la sortie.', [28.6, 3.02, 10.085], 'south', [3.8, 0.24], { background: '#e6ebee', color: '#22313c' }),
      paper('accidents', 'SÉCURITÉ', ['Jours sans accident : 0', 'Jours sans déclaration', 'd’accident : 4 218'], [23, 1.4, 10.085], 'south', [0.46, 0.6]),
      poster('affiche-chemin', 'agir-chemin', [31.915, 1.7, 16.2], 'west', [0.8, 0.8]),
      poster('affiche-equilibre', 'agir-equilibre', [28, 1.7, 21.915], 'north', [0.8, 0.8]),
      poster('affiche-idee', 'agir-idee', [20.085, 1.6, 20.4], 'east', [0.8, 0.8]),
      painted('sol-depart', 'DÉPART', [27, 11.5], [0.9, 0.24], '#ffd84d'),
      painted('sol-chute', 'ZONE DE CHUTE', [24.6, 18.4], [1.8, 0.26], '#ff8a65'),
    );
  },
  reactions: [
    { id: 'mobilite-debut', label: 'Test 2 : le saut est installé', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-mobilite' }],
      do: [wait(0.8), zia('Test deux : la mobilité. Voici une disquette de saut. Elle s’installe toute seule, comme la plupart de nos décisions.', 'happy', { image: 'floppy' }), wait(1),
        { do: 'capability', capability: 'jump', op: 'grant' }, set('saut-installe', true), { do: 'sound', cue: 'insert' }, say('[Espace] : saut. Gardez la touche appuyée pour sauter plus haut.', 7), wait(5),
        zia('La consigne est simple : rejoignez la sortie. Nous n’avons pas précisé laquelle est la plus longue.', 'neutral')] },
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
        zia('La porte était ouverte. Derrière les cartons. Nous apprécions votre capacité à transformer une tâche simple en projet complexe.', 'mischief'), turnOn('balise-sortie'), wait(90), turnOff('balise-sortie')] },
  ],
  routes: [
    { id: 'ligne-parcours', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[25, 10.6], [25, 11.4], [27.7, 11.4]] },
    { id: 'ligne-sortie', profile: 'floor-line', color: 'green', width: 0.05, points: [[21.6, 15], [20.2, 15]] },
    { id: 'zone-chute', profile: 'floor-line', color: 'yellow', width: 0.14, style: 'hazard', points: [[23.6, 16.8], [25.8, 16.8], [25.8, 19], [23.6, 19], [23.6, 16.8]] },
    { id: 'tuyau-mobilite', profile: 'pipe', color: 'blue', radius: 0.08, clamps: true, points: [[31.6, 5.5, 10.4, 4], [31.6, 5.5, 21.6, 4]] },
  ],
} satisfies NiveauPart;

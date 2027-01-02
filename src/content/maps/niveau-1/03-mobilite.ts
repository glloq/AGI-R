// Level 1, room 03: test 2, the climb (docs/183). A real course goes up round the room, nearly twice, in four
// stages and a finale (greg, 2026-12-27), each on mechanics of its own; a landing between two stages is where a
// fall into the pit sends R-01 back to. Just before the top it gives way, once. The way out, behind the
// partition, only had to be pushed.
import { piece, say, turnOff, turnOn } from '../../demos/demo-kit';
import { CABINET_COLORS, MINI_GAMES } from '../../mini-games';
import type { Entity } from '../../room';
import { MONTEE } from './musique-montee';
import { add as count, MUSIC_GAIN, box, first, flat, painted, paper, platform, poster, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** Seconds in the room, or battery left (%), from which ZIA gives the way out away. */
export const HINT_AFTER = 480;
export const HINT_BATTERY = 25;

/**
 * The course, in order: its decks (centre, height of the top, width along x, depth along z). `by`: what
 * makes it hard. Its gaps and rises are for a jump of 35 cm, 45 cm when held (`runtime/jump-reach.ts`).
 */
export interface Deck { readonly id: string; readonly label: string; readonly at: readonly [number, number]; readonly top: number; readonly w: number; readonly d: number; readonly by: DeckKind }
export type DeckKind = 'step' | 'ledge' | 'lift' | 'landing' | 'shuttle' | 'turntable' | 'falls' | 'pulse-a' | 'pulse-b' | 'belt' | 'spring' | 'signal' | 'top';
export const COURSE = [
  // 1 · Steps of unequal heights: the third one takes a held jump.
  { id: 'marche-1', label: 'Première marche', at: [25.6, 13], top: 0.25, w: 1.4, d: 1.4, by: 'step' },
  { id: 'marche-2', label: 'Deuxième marche', at: [27.15, 13], top: 0.55, w: 1, d: 1.2, by: 'step' },
  { id: 'marche-3', label: 'Troisième marche', at: [28.4, 13], top: 0.98, w: 0.9, d: 1, by: 'step' },
  { id: 'monte-charge', label: 'Monte-charge', at: [29.85, 13], top: 1.02, w: 1.1, d: 1.1, by: 'lift' },
  { id: 'palier-1', label: 'Palier 1', at: [30.4, 14.75], top: 2.1, w: 1.4, d: 1.6, by: 'landing' },
  // 2 · What moves: wait for the right moment.
  { id: 'navette-1', label: 'Navette', at: [30.4, 16.5], top: 2.2, w: 0.9, d: 0.9, by: 'shuttle' },
  { id: 'ascenseur', label: 'Plateforme montante', at: [30.1, 20.2], top: 2.3, w: 0.9, d: 0.9, by: 'shuttle' },
  { id: 'plateau', label: 'Plateau tournant', at: [28.1, 20], top: 3.2, w: 2.2, d: 2.2, by: 'turntable' },
  { id: 'palier-2', label: 'Palier 2', at: [26, 20.3], top: 3.35, w: 1.2, d: 1.4, by: 'landing' },
  // 3 · What does not hold: slabs that fall, a ledge to catch one's breath, then slabs that come and go in turn.
  { id: 'dalle-1', label: 'Dalle provisoire', at: [24.6, 20.3], top: 3.5, w: 0.8, d: 0.8, by: 'falls' },
  { id: 'dalle-2', label: 'Dalle provisoire', at: [23.35, 20.2], top: 3.75, w: 0.8, d: 0.8, by: 'falls' },
  { id: 'corniche', label: 'Corniche', at: [22.1, 20.2], top: 3.95, w: 0.8, d: 0.8, by: 'ledge' },
  { id: 'rythme-1', label: 'Dalle intermittente', at: [21.7, 18.9], top: 4.05, w: 0.9, d: 0.9, by: 'pulse-a' },
  { id: 'rythme-2', label: 'Dalle intermittente', at: [21.7, 17.5], top: 4.2, w: 0.9, d: 0.9, by: 'pulse-b' },
  { id: 'rythme-3', label: 'Dalle intermittente', at: [21.7, 16.1], top: 4.35, w: 0.9, d: 0.9, by: 'pulse-a' },
  { id: 'palier-3', label: 'Palier 3', at: [21.5, 14.6], top: 4.5, w: 1.3, d: 1.3, by: 'landing' },
  // 4 · What pushes: a belt that brings back, a belt that shoves aside, a springboard.
  { id: 'tapis-1', label: 'Tapis à contresens', at: [21.5, 12.3], top: 4.6, w: 0.9, d: 2.5, by: 'belt' },
  { id: 'tapis-2', label: 'Tapis de travers', at: [23.4, 11.3], top: 4.75, w: 2, d: 0.9, by: 'belt' },
  { id: 'tremplin', label: 'Tremplin', at: [25.1, 11.3], top: 4.8, w: 0.9, d: 0.9, by: 'spring' },
  { id: 'palier-4', label: 'Palier 4', at: [26.5, 11.5], top: 5.35, w: 1.3, d: 1.3, by: 'landing' },
  // 5 · The finale: one of each.
  { id: 'navette-2', label: 'Navette', at: [26.9, 13.05], top: 5.45, w: 0.9, d: 0.9, by: 'shuttle' },
  { id: 'rythme-4', label: 'Dalle intermittente', at: [29.5, 14.4], top: 5.55, w: 0.9, d: 0.9, by: 'pulse-b' },
  { id: 'dalle-3', label: 'Dalle provisoire', at: [29.5, 15.7], top: 5.7, w: 0.8, d: 0.8, by: 'falls' },
  { id: 'tapis-3', label: 'Tapis à contresens', at: [28.1, 16.2], top: 5.8, w: 1.2, d: 0.9, by: 'belt' },
  { id: 'dernier-palier', label: 'Dernier palier', at: [26.6, 16.5], top: 5.9, w: 1, d: 1, by: 'signal' },
  { id: 'sommet', label: 'Sommet', at: [24.6, 16.5], top: 6, w: 2, d: 2, by: 'top' },
] as const satisfies readonly Deck[];
type DeckId = (typeof COURSE)[number]['id'];
const deck = (id: DeckId) => COURSE.find(item => item.id === id)! as Deck;
/** Where a fall into the pit sends R-01 back to: the landings it went through. */
export const LANDINGS = COURSE.filter(({ by }) => by === 'landing');
/** How far the lift takes R-01 up, and where the platforms go: [x, y, z] from their place. */
export const LIFT_UP = 1;
export const TRIPS: Readonly<Record<string, readonly [number, number, number]>> = { 'navette-1': [0, 0, 2.2], ascenseur: [0, 0.8, 0], 'navette-2': [2.6, 0, 0] };
/** The belts: along which axis, and how fast (m/s; R-01 drives at 1,3). */
const BELTS: Readonly<Record<string, readonly ['x' | 'z', number]>> = { 'tapis-1': ['z', 0.7], 'tapis-2': ['z', 0.35], 'tapis-3': ['x', 0.7] };
/**
 * The pit under the climb: [x0, x1, z0, z1]. Along the walls, under the landings and at the foot of the tower the
 * floor stays: whoever wants to leave gets down there, and rolls to the way out, or back into the pit to take up the climb.
 */
export const PIT = [[25.7, 30.9, 14, 20.9], [21.2, 25.7, 18, 20.9]] as const;
/** The partition that hides the way out from the entrance: along z, from the north wall. */
export const PARTITION = { x: 22.3, z0: 10.08, z1: 14.2, height: 2.6 } as const;
/** The turntable: degrees a second. A slab holds R-01 for so long (s). */
export const SPIN = -40;
export const SLAB = 1.2;
/**
 * The slabs that come and go: the two halves take turns over `period` seconds, both there for `both` seconds at each
 * change, the time to jump.
 */
export const PULSE = { period: 4, both: 1.2 } as const;

/** Arrows painted on the decks: [id, x, y, z, quarter turns]; they point to the next one. */
const top = (id: DeckId) => deck(id).top + 0.008;
const ARROWS: readonly (readonly [string, number, number, number, 0 | 1 | 2 | 3])[] = [
  ['palier-1', 30.4, top('palier-1'), 15.15, 2], ['palier-2', 25.8, top('palier-2'), 20.3, 1], ['palier-3', 21.5, top('palier-3'), 14.35, 0], ['palier-4', 26.8, top('palier-4'), 11.8, 2],
];
/** The same on the walls, for who looks up. */
const WALL_ARROWS = [
  ['est', 31.915, 3.4, 17.6, 'west', 'OBJECTIF →'], ['sud', 28.2, 4.6, 21.915, 'north', 'OBJECTIF →'], ['ouest', 20.085, 5.4, 18.6, 'east', 'OBJECTIF →'],
] as const;

export default {
  memories: [
    { id: 'paliers-atteints', label: 'Test 2 : paliers atteints (la musique les suit)', kind: 'counter', min: 0, max: LANDINGS.length, initial: 0 },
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
    // How each kind of deck is built. mount: 0 a block, 1 floating, 2 legs, 5 a post in its middle.
    const build: Record<Exclude<DeckKind, 'belt'>, (id: DeckId) => readonly [Record<string, number>, object?]> = {
      step: () => [{ style: 0 }],
      ledge: () => [{ mount: 1 }],
      lift: () => [{ mount: 1 }, { route: { points: [[0, LIFT_UP, 0]], mode: 'auto', speed: 0.6, dwell: 2 } }],
      landing: id => [{ mount: deck(id).top < 4 ? 2 : 1, style: 1 }],
      shuttle: id => [{ mount: 1, tint: 2 }, { route: { points: [TRIPS[id]!], mode: 'cycle', speed: 0.8, dwell: 1.6 } }],
      turntable: () => [{ kind: 1, mount: 5, style: 0 }, { spin: SPIN }],
      falls: () => [{ mount: 1, tint: 5 }, { trap: { kind: 'collapse', after: SLAB, back: 3 } }],
      'pulse-a': () => [{ mount: 1, tint: 4 }, { trap: { kind: 'appear', on: 'rythme-a', after: 1, back: 1 } }],
      'pulse-b': () => [{ mount: 1, tint: 4 }, { trap: { kind: 'appear', on: 'rythme-b', after: 1, back: 1 } }],
      spring: () => [{ mount: 1, tint: 2 }, { spring: { height: 1.1 } }],
      // Lit when the slab lets go: the lamp is the signal of its trap.
      signal: () => [{ mount: 1, tint: 3 }, { trap: { kind: 'signal', on: 'largage', after: 1, back: 3 } }],
      top: () => [{ mount: 2, tint: 3 }],
    };
    for (const { id, label, at, top, w, d, by } of COURSE) {
      if (by === 'belt') {
        const [axis, speed] = BELTS[id]!;
        add({ id, label, position: [at[0], top - 0.1, at[1]], size: [w, 0.2, d], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis, speed, tint: '#f2b632' } } as Entity);
        continue;
      }
      const [params, extra] = build[by](id);
      add(platform(id, label, at, top, { w, d, h: Math.max(0.06, top), style: 4, edge: 2, ...params }, extra as Partial<Entity>));
    }
    // The pit, and the landings it sends back to.
    add(...PIT.map(([x0, x1, z0, z1], k) => ({ id: `fosse-${k + 1}`, label: 'Fosse', position: [(x0 + x1) / 2, 0.05, (z0 + z1) / 2], size: [x1 - x0, 0.1, z1 - z0], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true, fall: 'checkpoint' } } as Entity)),
      ...LANDINGS.map(({ id, at, top, w, d }) => ({ id: `reprise-${id}`, label: `Point de reprise · ${id.replace('palier-', 'palier ')}`, position: [at[0], top + 0.3, at[1]], size: [w - 0.2, 0.6, d - 0.2], color: '#4fc3f7', solid: false, mechanism: { type: 'zone', checkpoint: true } } as Entity)));
    // The two halves of the slabs that come and go: their lamps are the signal, on the wall beside them.
    for (const [k, half] of (['a', 'b'] as const).entries()) put('kit:signal-lamp', `rythme-${half}`, `Voyant des dalles intermittentes ${half.toUpperCase()}`, [20.2, 17.2 + k * 0.6], { position: [20.2, 4.6, 17.2 + k * 0.6], mechanism: { type: 'lamp' } });
    // The tower: on its face the goal in big, what the player sees first from the door.
    const tower = deck('sommet');
    add(box('objectif-toile', 'Panneau de la tour', [tower.at[0], 3.2, 15.52], [1.9, 4.2, 0.04], '#1d2730'),
      sign('objectif-tour', 'OBJECTIF', [tower.at[0], 4.85, 15.494], 'north', [1.8, 0.5], { background: '#f2b632', color: '#1d2730' }),
      ...[1.9, 2.9, 3.9].map((y, k) => ({ id: `objectif-fleche-${k + 1}`, label: 'Flèche vers le sommet', position: [tower.at[0], y, 15.494], size: [0.55, 0.85, 0.01], color: '#f2b632', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'symbol', symbol: 'arrow-up', frame: 'none', clue: false, reveal: 'always' } } as Entity)));
    const palier = deck('dernier-palier'), sommet = deck('sommet');
    put('kit:signal-lamp', 'largage', 'Voyant « charge maximale »', [sommet.at[0] + 0.85, 17.35], { position: [sommet.at[0] + 0.85, sommet.top + 0.08, 17.35], mechanism: { type: 'lamp' } });
    add(
      zone('zone-palier', 'Zone · dernier palier', [palier.at[0], palier.top + 0.3, palier.at[1]], [0.7, 0.6, 0.9]),
      zone('zone-sommet', 'Zone · sommet', [sommet.at[0], sommet.top + 0.3, sommet.at[1]], [1.6, 0.6, 1.8]),
      // ---- The goal, lit and signed, faces the door: with the first step under it, the first thing seen.
      box('objectif-panneau', 'Panneau « objectif »', [sommet.at[0], 7.25, 15.55], [2.4, 1.1, 0.06], '#1d2730', { solid: false }),
      sign('objectif', '★ OBJECTIF ★', [sommet.at[0], 7.05, 15.513], 'north', [2.3, 0.6], { background: '#f2b632', color: '#1d2730' }),
      // A small plate at the end of the deck, blank from below: its lamp lights with R-01 on the summit, and only then can it be read (greg, 2026-12-27).
      box('plaque-sommet-support', 'Support de la plaque', [23.66, sommet.top + 0.2, 17.12], [0.04, 0.4, 0.76], '#1d2730', { surface: { material: 'plaster', tint: '#1d2730' } }),
      flat('plaque-sommet', 'Panneau · la porte était ouverte', [23.687, sommet.top + 0.22, 17.12], 'east', [0.7, 0.32],
        { content: 'text', text: 'BRAVO.\nLA PORTE DU BAS ÉTAIT\nOUVERTE DEPUIS LE DÉBUT.', textStyle: { font: 'condensed', bold: true, align: 'center' }, reveal: 'light', light: 'lampe-sommet' }, { color: '#ffd84d' }),
      { id: 'lampe-sommet', label: 'Lampe de la plaque du sommet', position: [24.5, 7.6, 17], size: [0.12, 0.12, 0.12], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 1, range: 2.5, angle: 0.9, on: false, shadows: false } } as unknown as Entity,
      sign('depart', 'DÉPART', [27.6, 1.15, 13.9], 'north', [1.2, 0.3], { background: '#1e8a4c' }),
      ...ARROWS.map(([id, x, y, z, turn]) => ({ id: `fleche-${id}`, label: 'Flèche vers l’objectif', position: [x, y, z], size: [0.5, 0.01, 0.5], color: '#f2b632', solid: false, yaw: turn,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'arrow-up', frame: 'none', clue: false, reveal: 'always' } } as Entity)),
      ...WALL_ARROWS.map(([id, x, y, z, way, text]) => sign(`fleche-${id}`, text, [x, y, z], way, [1.6, 0.34], { background: '#f2b632', color: '#1d2730' })),
      { id: 'phare-objectif', label: 'Éclairage de l’objectif', position: [sommet.at[0], 6.9, 13.6], size: [0.12, 0.12, 0.12], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 4, range: 5, angle: 0.8, yaw: Math.PI, pitch: -0.7, on: true, shadows: false } } as unknown as Entity,
    );
    put('kit:trophy-cabinet', 'coupe', 'Vitrine à coupes (vide)', [24.8, 15.72], { position: [24.8, sommet.top + 0.3, 15.72], size: [0.7, 0.6, 0.3] });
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
    // On from the door: the landings bring the other tracks of its music in (greg, 2027-01-02).
    add(piece(structure, 'speaker', 'musique-montee', 'Haut-parleur de la montée', [23.5, 21.85], { position: [23.5, 6.4, 21.85], soundReach: 30, soundGain: MUSIC_GAIN, mechanism: { type: 'speaker', message: '♪ (la montée) ♪', tones: '', seconds: 4, music: MONTEE } }, 2));
    put('capsule-station', 'recharge-mobilite', 'Station de recharge', [20.47, 17.2], {}, 1);
    put('kit:fire-extinguisher', 'extincteur-mobilite', 'Extincteur', [23.6, 10.16], { position: [23.6, 0.75, 10.16] });
    put('kit:first-aid-cabinet', 'boulons', 'Boulons de rechange', [31.85, 19.8], { position: [31.85, 1, 19.8] }, 3);
    add(
      sign('test-2', 'TEST 2 · PRENDRE DE LA HAUTEUR', [28.6, 3.4, 10.085], 'south', [3.8, 0.42]),
      sign('test-2-regle', 'Rejoignez la sortie.', [28.6, 3.02, 10.085], 'south', [3.8, 0.24], { background: '#e6ebee', color: '#22313c' }),
      paper('accidents', 'SÉCURITÉ', ['Jours sans accident : 0', 'Jours sans déclaration', 'd’accident : 4 218'], [26.6, 1.4, 10.085], 'south', [0.46, 0.6]),
      poster('affiche-chemin', 'agir-chemin', [31.915, 1.4, 17.4], 'west', [0.8, 0.8]),
    );
  },
  reactions: [
    { id: 'mobilite-debut', label: 'Test 2 : ZIA montre la disquette de saut', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-mobilite' }],
      do: [turnOn('musique-montee'), wait(0.8), when([{ memory: 'saut-installe', is: false }], [zia('Test deux : la mobilité. La disquette de saut est devant vous, par terre. C’est notre façon de remettre du matériel.', 'happy'), wait(25),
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
    // The slabs that come and go, one half after the other, both there at each change.
    { id: 'rythme', label: 'Dalles intermittentes : une moitié, puis l’autre', group: '03 Test 2', when: [{ on: 'every', seconds: PULSE.period }],
      do: [turnOn('rythme-a'), wait(PULSE.both), turnOff('rythme-b'), wait(PULSE.period / 2 - PULSE.both), turnOn('rythme-b'), wait(PULSE.both), turnOff('rythme-a')] },
    // A landing keeps the climb: ZIA says so at the first one, a word on the screen at each.
    ...LANDINGS.map(({ id }, k) => ({ id: `reprise-${k + 1}`, label: `Point de reprise ${k + 1}`, group: '03 Test 2', once: true as const, when: [{ on: 'turns-on' as const, entity: `reprise-${id}` }],
      do: [count('paliers-atteints'), { do: 'sound' as const, cue: 'success' as const }, say(`Point de reprise ${k + 1} sur ${LANDINGS.length}`, 4),
        ...(k === 0 ? [zia('Palier enregistré. La fosse vous y ramène à chaque chute. À côté de la fosse aussi, si vous retournez vous y jeter. C’est la procédure.', 'neutral')] : [])] })),
    { id: 'fosse-commentee', label: 'Première chute dans la fosse', group: '03 Test 2', once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ stat: 'pit-falls', compare: 'at-least', value: 1 }] } }],
      do: [wait(1), zia('La fosse vous a rendu. Elle garde rarement les stagiaires.', 'mischief')] },
    // Just before the top, once: the slab lets go; the pit gives R-01 back to the last landing.
    { id: 'effondre', label: 'Le dernier palier cède (une seule fois)', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-palier' }],
      do: [set('effondrement', true), wait(0.25), turnOn('largage'), { do: 'sound', cue: 'thud' }, wait(2.5),
        zia('Un incident technique vous ramène au palier précédent. Votre progression a été enregistrée. Votre position, à peu près.', 'concerned'), wait(3), turnOff('largage')] },
    { id: 'sommet', label: 'Sommet atteint', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-sommet' }],
      do: [set('sommet-atteint', true), { do: 'sound', cue: 'success' },
        when([{ memory: 'reponse-fausse', is: true }], [zia('Vous y êtes. D’ici, on aperçoit presque l’accueil. Presque.', 'proud')], [zia('Le sommet. Personne n’y va jamais : la sortie est en bas. Admirez la vue, elle est comprise dans le test.', 'proud')])] },
    { id: 'texte-sommet', label: 'Sommet : son texte se lit d’en haut seulement', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-on', entity: 'zone-sommet' }], do: [turnOn('lampe-sommet')] },
    { id: 'texte-sommet-fin', label: 'Sommet quitté : le texte s’efface', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-off', entity: 'zone-sommet' }],
      do: [wait(1), when([{ entity: 'zone-sommet', is: false }], [turnOff('lampe-sommet')])] },
    { id: 'sortie-indice', label: 'Trop long, ou batterie faible : ZIA montre la sortie', group: '03 Test 2', once: true,
      when: [{ on: 'memory-reaches', memory: 'temps-mobilite', compare: 'at-least', value: HINT_AFTER }, { on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-mobilite', is: true }, { memory: 'temps-mobilite', compare: 'at-least', value: 60 }, { stat: 'battery-left', compare: 'at-most', value: HINT_BATTERY }] } }],
      if: { mode: 'all', terms: [{ entity: 'zone-mobilite', is: true }] },
      do: [set('indice-sortie', true), zia('Nous cherchons des employés qui savent prendre de la hauteur, pas qui y passent leur journée.', 'concerned'), wait(5),
        zia('La porte n’a jamais été verrouillée. Derrière la cloison. Il suffisait de pousser. Nous apprécions votre capacité à transformer une tâche simple en projet complexe.', 'mischief'), turnOn('balise-sortie'), wait(90), turnOff('balise-sortie')] },
  ],
  routes: [
    { id: 'ligne-parcours', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[25, 11.6], [25, 12.2]] },
    { id: 'ligne-sortie', profile: 'floor-line', color: 'green', width: 0.05, points: [[21.6, 15], [20.2, 15]] },
    // Round the two halves of the pit.
    { id: 'bord-fosse', profile: 'floor-line', color: 'yellow', width: 0.14, style: 'hazard', points: [[25.63, 13.93], [30.97, 13.93], [30.97, 20.97], [21.13, 20.97], [21.13, 17.93], [25.63, 17.93], [25.63, 13.93]] },
    { id: 'tuyau-mobilite', profile: 'pipe', color: 'blue', radius: 0.08, clamps: true, points: [[31.6, 7.6, 10.4, 4], [31.6, 7.6, 21.6, 4]] },
  ],
} satisfies NiveauPart;

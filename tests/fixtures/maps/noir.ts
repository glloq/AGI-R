import { ROOM_THEMES, type RoomTheme } from '../../../src/content/floor-plan-data';
import type { Entity, FloorPlanInput, Room, RouteData } from '../../../src/content/room';
import type { TubePoint } from '../../../src/content/route-schema';
import { board, content, cue, demoRoom, say, turnOn } from '../../../src/content/demos/demo-kit';

const HEIGHT = 2.6;
const WALL = 0.15;

type Rect = [number, number, number, number];
/** A room of the map: every one pitch dark (EX-1), no lamp at all. */
const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme) => ({
  id, label, x, z, width, depth, theme, light: 'dark' as const,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls,
});

/** Code written on the wall of the pump room, read with the robot's lamp. */
export const NOIR_CODE = '0815';

/**
 * Plan of « Noir » (EX-2): a basement without a single lamp.
 *
 *     z −7.5 ┌──────────┬──────┐
 *            │  Pompes  │Local │
 *     z −1.5 ├────┬─────┴──────┤
 *     Quai   │    Galerie      │
 *     z  1.5 └─────────────────┘
 *          x 0          6      10     (Quai: x −6..0, z −3..3)
 */
export function noirPlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.5, shadows: false },
    rooms: [
      room('quai', 'Quai', [-6, -3, 6, 6], 'storage'),
      room('galerie', 'Galerie', [0, -1.5, 10, 3], 'corridor'),
      room('pompes', 'Salle des pompes', [0, -7.5, 6, 6], 'technical'),
      room('local', 'Local de sortie', [6, -7.5, 4, 6], 'lab'),
    ],
    doors: [
      { id: 'passage-galerie', x: 0, z: 0, kind: 'passage', width: 1.2 },
      { id: 'porte-pompes', x: 3, z: -1.5, kind: 'door', auto: false, look: 'industrial' },
      { id: 'porte-local', x: 8, z: -1.5, kind: 'door', auto: false, look: 'bulkhead' },
    ],
  };
}

const on = {
  floor: (x: number, z: number, r: number): TubePoint => [x, r, z, 3],
  ceiling: (x: number, z: number, r: number): TubePoint => [x, HEIGHT - r, z, 4],
  north: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall + WALL / 2 + r, 5],
  south: (x: number, y: number, wall: number, r: number): TubePoint => [x, y, wall - WALL / 2 - r, 6],
};

/**
 * Routes: the guide cable that lights up with the quay switch and leads to the pump room door
 * (the only light of the map that is not a control's), floor lines seen under the lamp, pipes.
 */
function routes(): RouteData[] {
  const r = 0.012;
  return [
    { id: 'cable-guide', profile: 'cable', color: 'yellow', radius: r, sag: 0, signal: 'interrupteur-quai',
      points: [on.floor(-0.8, 2.8 - r, r), on.floor(-0.8, 1, r), on.floor(1, 1, r), on.floor(2.4, 1, r), on.floor(2.4, -1.2, r)] },
    { id: 'cable-capteur', profile: 'cable', color: 'red', radius: r, sag: 0, signal: 'capteur',
      points: [on.north(4.5, 0.4, -7.5, r), on.north(5.8, 0.4, -7.5, r), on.north(5.8, 2.2, -7.5, r)] },
    { id: 'ligne-galerie', profile: 'floor-line', color: 'yellow', arrows: 'forward', points: [[0.8, 0], [7.6, 0], [7.6, -1.2]] },
    { id: 'ligne-quai', profile: 'floor-line', color: 'white', style: 'dashed', points: [[-5.4, -2.4], [-5.4, 2.4]] },
    { id: 'conduite-1', profile: 'pipe', color: 'blue', radius: 0.05, clamps: true, points: [on.ceiling(0.3, 0.9, 0.05), on.ceiling(9.7, 0.9, 0.05)] },
    { id: 'conduite-2', profile: 'pipe', color: 'metal', radius: 0.07, clamps: true, points: [on.south(0.4, 1.8, -1.5, 0.07), on.south(5.6, 1.8, -1.5, 0.07)] },
  ];
}

/**
 * « Noir » (EX-2): the dark map. No lamp anywhere: the robot's lamp (F), the glow of the controls
 * and a signal cable are all the light there is.
 *
 * The way: the quay switch lights the yellow cable, which leads to the pump room door and opens
 * it. There, light the sensor with the lamp: the red cable lights and the exit room opens. Its
 * terminal wants the code written on the pump room wall, seen only under the lamp.
 */
export function noirRoom(): Room {
  return demoRoom(noirPlan(), 'carte-noir', 'Noir', {
    spawn: [-3, 0, 0],
    settings: {
      capabilities: { lamp: 'start', jump: 'off', camera: 'off', projector: 'off', gripper: 'off' },
      lightLanguage: { nightGlow: 0.2 },
      loading: { title: 'Noir', mode: 'mix', transmissions: [{ id: 'noir-1', text: 'Sous-sol : aucun éclairage. Lampe du robot requise.' }] },
    },
    entities: structure => {
      const { entities, add, put } = content(structure);
      // Quay: the switch of the guide cable, by the start.
      put('kit:wall-switch', 'interrupteur-quai', 'Interrupteur du câble guide', [-0.8, 2.905], { position: [-0.8, 0.35, 2.905] }, 2);
      put('kit:pallet', 'palette', 'Palette', [-4.8, -2]);
      put('kit:barrel', 'fut-1', 'Fût', [-1.2, -2.4]);
      put('kit:barrel', 'fut-2', 'Fût', [-1.8, -2.5]);
      add(board('panneau-quai', 'Noir', [
        '[F] ou clic droit : la lampe.',
        'L’interrupteur allume le câble jaune :',
        'il mène à la salle des pompes.',
      ], [-3, 1.3, -2.92], '+z', 1.7));
      // Pump room: the light sensor, the code on the wall.
      put('light-sensor', 'capteur', 'Capteur de lumière', [4.5, -6.9]);
      add({ id: 'code-mur', label: 'Code écrit au mur', position: [1.5, 0.45, -7.415], size: [0.8, 0.3, 0.01], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text: `SORTIE ${NOIR_CODE}`, clue: true, reveal: 'robot-lamp', frame: 'none' } } as Entity);
      put('kit:generator', 'groupe', 'Groupe électrogène', [1.5, -3.2]);
      // Exit room: terminal and exit hatch.
      put('terminal', 'terminal', 'Terminal du local', [9, -6.6], {
        mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [NOIR_CODE], hint: 'Éclairez les murs de la salle des pompes.' },
      });
      put('exit', 'sortie', 'Trappe de sortie', [7, -6.6], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      return entities;
    },
    links: [
      { from: 'interrupteur-quai', to: 'plan-door-porte-pompes' },
      { from: 'terminal', to: 'sortie', input: 'in' },
    ],
    reactions: [
      { id: 'intro', label: 'Arrivée', when: [{ on: 'level-starts' }], do: [say('Aucune lumière ici. [F] allume la lampe du robot.', 5)] },
      { id: 'guide', label: 'Câble guide', once: true, when: [{ on: 'turns-on', entity: 'interrupteur-quai' }], do: [say('Le câble jaune s’allume : suivez-le.')] },
      { id: 'capteur', label: 'Capteur éclairé', once: true, when: [{ on: 'turns-on', entity: 'capteur' }], do: [cue('success'), turnOn('plan-door-porte-local'), say('Le local de sortie s’ouvre.')] },
    ],
    objectives: {
      order: 'sequence',
      steps: [
        { id: 'guide', label: 'Allumer le câble guide', signal: 'interrupteur-quai', expected: true },
        { id: 'capteur', label: 'Éclairer le capteur avec la lampe', signal: 'capteur', expected: true },
        { id: 'code', label: 'Taper le code écrit au mur', signal: 'terminal', expected: true },
      ],
    },
    routes: routes(),
  });
}

import { ROOM_THEMES, type RoomTheme } from '../../../src/content/floor-plan-data';
import { floorPlanSchema, type Entity, type FloorPlanInput, type Room } from '../../../src/content/room';
import { storeyElevation } from '../../../src/content/floor-plan-storeys';
import type { SoundLoopKind } from '../../../src/content/sound-loops';
import { board, content, demoRoom, say } from '../../../src/content/demos/demo-kit';

/**
 * « Z Industries — Acoustic Lab » (chantier audio v2, lot A1): the reproducible scene of the audio
 * benchmarks and of the qualification of the sound engine. Nothing in it is special to the engine:
 * it is an ordinary level made of the palette's pieces, loaded by the bench (`npm run bench:audio`)
 * and openable in the Lab like the other example maps.
 *
 *  Ground storey (3 m)                                   Storey 1, over the workshop
 *     z 0 ┌──────────────────────┬─────────────┐          ┌──────────────────────┐
 *         │ Atelier : 20 convoy. │ Machines :  │          │ Ventilation : 6 fans │
 *         │ crates, stairwell    ├ 10 motors,  │          └──────────────────────┘
 *     z 8 ├──┬────────────┬──────┤ 5 pistons ──┤
 *         │      Couloir (2 fans)    ┬         │
 *    z 11 └──────────────────────────┤ Contrôle│ ZIA, the alarm tune and its terminal
 *                                    └─────────┘ z 16
 *       x 0                  16      20        26
 *
 * The sound puzzle: the alarm of the control room plays four notes; their digits (written in the
 * subtitle too, the visual fallback of docs/03) open the exit terminal.
 */
const HEIGHT = 3;

/**
 * The machine sounds of the bench (A5), as the atelier's « Son de machine » makes them with its
 * default controls (convoyeur, vérin pneumatique): three ZzFX phases per family, in the bank.
 */
const recipe = { pitch: 1, gain: 1 };
const MACHINE_SOUNDS: NonNullable<NonNullable<Room['settings']>['soundLibrary']> = {
  'son-convoyeur-depart': { label: 'Convoyeur · Démarrage', base: 'door-open', recipe, zzfx: [0.3, 0, 65, 0.25, 0.2, 0.15, 4, null, null, null, null, null, null, 1, null, null, null, null, null, null, -455] },
  'son-convoyeur-marche': { label: 'Convoyeur · Marche', base: 'lift', recipe, zzfx: [0.28, 0, 65.08, null, 1.091, 0, 4, null, null, null, null, null, 0.3636, 1, null, null, null, null, null, 0.12, -455] },
  'son-convoyeur-arret': { label: 'Convoyeur · Arrêt', base: 'door-close', recipe, zzfx: [0.28, 0, 65, 0.005, 0.05, 0.5, 4, null, -0.2, null, null, null, null, 1, null, null, null, null, null, null, -455] },
  'son-verin-depart': { label: 'Vérin · Démarrage', base: 'door-open', recipe, zzfx: [0.7, 0, 900, 0.002, 0.09, 0.15, 4, null, null, null, null, null, null, 0.4, null, null, null, 0.5, 0.02, null, 1800] },
  'son-verin-arret': { label: 'Vérin · Arrêt', base: 'door-close', recipe, zzfx: [0.8, 0, 130, 0.001, 0.01, 0.12, 1, null, null, null, -40, 0.02, null, 0.4, null, null, null, 0.3, 0.03] },
};
const WALL = 0.15;

type Rect = [number, number, number, number];
const room = (id: string, label: string, [x, z, width, depth]: Rect, theme: RoomTheme, extra: Record<string, unknown> = {}) => ({
  id, label, x, z, width, depth, theme,
  floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls, ...extra,
});

/** The digits the alarm plays: the code of the exit terminal. */
export const ACOUSTIC_LAB_CODE = '3141';

/** How many of each source the scene holds (the brief of the audio v2 chantier). */
export const ACOUSTIC_LAB_COUNTS = { conveyors: 20, fans: 10, pistons: 5, doors: 5, motors: 10 } as const;

export function acousticLabPlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.9, shadows: false },
    storeys: [{ label: 'Ateliers' }, { label: 'Ventilation' }],
    rooms: [
      room('atelier', 'Atelier des convoyeurs', [0, 0, 16, 8], 'technical'),
      room('machines', 'Salle des machines', [16, 0, 10, 8], 'technical'),
      room('couloir', 'Couloir', [0, 8, 20, 3], 'corridor'),
      room('controle', 'Salle de contrôle', [20, 8, 6, 8], 'lab'),
      room('ventilation', 'Étage de ventilation', [0, 0, 16, 8], 'storage', { storey: 1 }),
    ],
    doors: [
      { id: 'porte-atelier-1', x: 4, z: 8, kind: 'door', auto: true, look: 'industrial' },
      { id: 'porte-atelier-2', x: 12, z: 8, kind: 'door', auto: true, look: 'industrial' },
      { id: 'porte-machines', x: 16, z: 4, kind: 'door', auto: true, look: 'fire' },
      { id: 'porte-machines-couloir', x: 18, z: 8, kind: 'door', auto: true, look: 'industrial' },
      { id: 'porte-controle', x: 20, z: 9.5, kind: 'door', auto: true, look: 'bulkhead' },
    ],
    stairs: [{ id: 'cage', x: 4.1, z: 0.45, direction: '-x', width: 1, steps: 'switchback', belt: true }],
  };
}

const UP = storeyElevation(floorPlanSchema.parse(acousticLabPlan()), 1);

/** A sound point (SO-U6): nothing to see, a continuous sound coming out of a wall or a machine. */
function soundPoint(id: string, label: string, position: [number, number, number], kind: SoundLoopKind, reach: number, gain: number): Entity {
  return {
    id, label, position, size: [0.2, 0.2, 0.2], color: '#556677', solid: false, backstage: true,
    soundPurpose: 'ambience', soundDecor: true, soundReach: reach, soundLoop: { kind, gain },
    mechanism: { type: 'speaker', message: label, tones: '', seconds: 2 },
  } as Entity;
}

export function acousticLabRoom(): Room {
  return demoRoom(acousticLabPlan(), 'z-industries-acoustic-lab', 'Z Industries — Acoustic Lab', {
    spawn: [8, 0, 9.5],
    settings: {
      capabilities: { lamp: 'start', jump: 'off', camera: 'off', projector: 'off', gripper: 'off' },
      soundLibrary: MACHINE_SOUNDS,
      loading: { title: 'Acoustic Lab', mode: 'mix', transmissions: [{ id: 'acoustic-1', text: 'Z Industries : banc acoustique. Écoutez l’alarme de la salle de contrôle.' }] },
    },
    entities: structure => {
      const { entities, add, put } = content(structure);
      // 20 conveyors in four rows, each humming as it runs.
      for (let index = 0; index < ACOUSTIC_LAB_COUNTS.conveyors; index++) {
        const x = 2.5 + (index % 5) * 2.8;
        const z = 1.6 + Math.floor(index / 5) * 1.6;
        put('conveyor', `convoyeur-${index + 1}`, `Convoyeur ${index + 1}`, [x, z], {
          soundReach: 6, soundLoop: { kind: 'machine', gain: 0.35 },
          soundEvents: { start: 'son-convoyeur-depart', run: 'son-convoyeur-marche', stop: 'son-convoyeur-arret' },
        });
      }
      // 10 motors in the machine room, 5 pistons beside them.
      for (let index = 0; index < ACOUSTIC_LAB_COUNTS.motors; index++) {
        add(soundPoint(`moteur-${index + 1}`, `Moteur ${index + 1}`, [17 + (index % 5) * 2, 0.6, 1.2 + Math.floor(index / 5) * 2.2], index % 3 ? 'machine' : 'bourdon', 7, 0.6));
      }
      for (let index = 0; index < ACOUSTIC_LAB_COUNTS.pistons; index++) {
        put('slider', `verin-${index + 1}`, `Vérin ${index + 1}`, [17 + index * 2, 6.4], { soundReach: 8, soundEvents: { start: 'son-verin-depart', stop: 'son-verin-arret' } });
      }
      // 10 fans: six on the storey of ventilation, two in the corridor, two in the control room.
      const fans: [number, number, number][] = [
        [2, UP + 2.4, 1], [8, UP + 2.4, 1], [14, UP + 2.4, 1], [2, UP + 2.4, 7], [8, UP + 2.4, 7], [14, UP + 2.4, 7],
        [3, 2.6, 9.5], [15, 2.6, 9.5], [21, 2.6, 15.6], [25.6, 2.6, 12],
      ];
      fans.forEach((position, index) => add(soundPoint(`ventilateur-${index + 1}`, `Ventilateur ${index + 1}`, position, index % 4 === 3 ? 'vent' : 'ventilation', 8, 0.7)));
      // Things to push and pick up, of several materials (their rolling and impacts).
      put('push-block', 'caisse-bois', 'Caisse en bois', [10, 9.5]);
      put('push-block', 'caisse-metal', 'Caisse en métal', [13, 9.5], { surface: { material: 'corrugated' } });
      // ZIA and the sound puzzle of the control room.
      add({
        id: 'zia-hp', label: 'Haut-parleur de ZIA', position: [25.8, 1.6, 14], size: [0.1, 0.3, 0.3], color: '#333a40', solid: false, soundReach: 10,
        mechanism: { type: 'speaker', message: 'Ici ZIA. L’alarme donne le code : écoutez ses quatre notes.', tones: '', seconds: 4 },
      } as Entity);
      add({
        id: 'alarme', label: 'Alarme de la salle de contrôle', position: [21, 2, 8.2], size: [0.2, 0.2, 0.1], color: '#aa3322', solid: false, soundReach: 14,
        mechanism: { type: 'speaker', message: `Alarme : ${ACOUSTIC_LAB_CODE.split('').join(' ')}.`, tones: ACOUSTIC_LAB_CODE, seconds: 4 },
      } as Entity);
      put('switch', 'bouton-alarme', 'Bouton de l’alarme', [24, 15.4]);
      put('terminal', 'terminal', 'Terminal de sortie', [23, 12], {
        mechanism: { type: 'terminal', prompt: 'Code de l’alarme ?', answers: [ACOUSTIC_LAB_CODE], hint: 'Les quatre notes de l’alarme, écrites aussi en sous-titre.' },
      });
      put('exit', 'sortie', 'Trappe de sortie', [24.5, 10], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      add(board('panneau-banc', 'Acoustic Lab', [
        'Banc du moteur sonore (audio v2).',
        'Bouton rouge : l’alarme joue le code.',
        'Le terminal ouvre la sortie.',
      ], [8, 1.4, 10.92], '-z', 1.7));
      return entities;
    },
    links: [
      { from: 'bouton-alarme', to: 'alarme' },
      { from: 'terminal', to: 'sortie', input: 'in' },
    ],
    reactions: [
      { id: 'intro', label: 'Arrivée', when: [{ on: 'level-starts' }], do: [say('Z Industries, banc acoustique. Trouvez la salle de contrôle.', 5)] },
    ],
  });
}

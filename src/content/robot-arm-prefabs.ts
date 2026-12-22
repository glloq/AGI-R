import { bundledModel, ROBOT_ARM_MODEL, ROBOT_ARM_POSES } from './bundled-models';
import type { Prefab } from './prefabs';
import type { Entity } from './room';

/** Scale of the robot arm in the cell: 2.03 m high at rest in its file, 91 cm here (R-01: 38 cm). */
export const ROBOT_ARM_SCALE = 0.45;
/** Where the base of the arm stands in the cell (local frame, wall face at z = 0). */
export const ROBOT_ARM_BASE: Entity['position'] = [0, 0, 1.05];

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;

/**
 * The entity of the robot arm whose base stands at `base` (the model is fitted to the entity box,
 * so the box is the arm's bounds at rest scaled by `scale`, shifted by its centre).
 */
export function robotArmEntity(id: string, base: Entity['position'], scale = ROBOT_ARM_SCALE): Entity {
  const { size, center } = bundledModel(ROBOT_ARM_MODEL)!.manifest;
  const fitted = size.map(value => Number((value * scale).toFixed(4))) as Entity['position'];
  return part({
    id, label: 'Bras robotique', importedModel: ROBOT_ARM_MODEL, color: '#e0a030', solid: true,
    position: [Number((base[0] + center[0] * scale).toFixed(4)), Number((base[1] + center[1] * scale).toFixed(4)), Number((base[2] + center[2] * scale).toFixed(4))],
    size: fitted, mechanism: { type: 'articulated' },
  });
}

/** A fence of bars from `a` to `b` (x or z) of the cell, 1.2 m high: R-01 sees the arm through it. */
function fence(id: string, x: [number, number], z: [number, number]): Entity {
  const alongX = x[1] - x[0] > z[1] - z[0];
  return part({
    id, label: 'Grille de la cellule', position: [(x[0] + x[1]) / 2, 0.6, (z[0] + z[1]) / 2], size: [x[1] - x[0], 1.2, z[1] - z[0]],
    color: '#3a4148', solid: true, model: 'cell-bars', ...(alongX ? {} : { yaw: 1 }),
  });
}

const [bx] = ROBOT_ARM_BASE;
const pressAt = ROBOT_ARM_POSES.findIndex(pose => pose.label === 'Bouton') + 1;

/**
 * Robotic cell (ADR 0065): the robot arm behind a fence of bars, against a wall (its face is the
 * plane z = 0), and a selector outside the cell that chooses its pose. At « Bouton » the arm
 * presses the button of the wall, out of R-01's reach: the button lights and `pressed` is on, to
 * be linked to a door. The arm only draws the pose; the logic reads the selector.
 */
export const robotArmPrefabs: Readonly<Record<string, Prefab>> = {
  // Lot BRAS-JAUNE (greg 2026-12-21): the yellow arm alone, as Complexe's animations use it: its
  // joints are « Articulation » tracks in Animer, its liaisons opened in Meshs.
  'robot-arm': {
    label: 'Bras robotique jaune articulé',
    entities: [{ ...robotArmEntity('arm', [0, 0, 0]), label: 'Bras robotique jaune' }],
  },
  // Lot USINE-1 (docs/161): the shortest line that works, to lengthen or copy.
  'part-line': {
    label: 'Petite ligne de production',
    entities: [
      part({ id: 'belt', label: 'Convoyeur', position: [0, 0.4, 0], size: [4.6, 0.2, 0.6], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.5 } }),
      part({ id: 'source', label: 'Arrivée de pièces', position: [-1.7, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, model: 'part-chute',
        mechanism: { type: 'part-source', shape: 'cone', colors: ['#ff3424', '#f2c230', '#4cd9ff'], count: 6, every: 5, size: 0.24 } }),
      part({ id: 'press', label: 'Presse à cubes', position: [0.2, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, model: 'cube-press', mechanism: { type: 'part-station', seconds: 2, shape: 'cube' } }),
      part({ id: 'exit', label: 'Enlèvement des pièces', position: [2, 0.8, 0], size: [0.6, 0.8, 0.8], color: '#4cd9ff', solid: false, mechanism: { type: 'part-exit' } }),
    ],
  },
  'robot-arm-cell': {
    label: 'Cellule robotisée : bras, grille et sélecteur de poses',
    entities: [
      robotArmEntity('arm', ROBOT_ARM_BASE),
      fence('fence-west', [bx - 0.9, bx - 0.84], [0.06, 1.9]),
      fence('fence-east', [bx + 1.04, bx + 1.1], [0.06, 1.9]),
      fence('fence-front', [bx - 0.9, bx + 1.1], [1.9, 1.96]),
      part({ id: 'button', label: 'Bouton pressé par le bras', position: [bx, 0.38, 0.02], size: [0.15, 0.15, 0.04], color: '#2f6fd0', solid: false,
        model: 'door-opener', mechanism: { type: 'lamp' } }),
      part({ id: 'stand', label: 'Pupitre du sélecteur', position: [bx + 0.6, 0.2, 2.12], size: [0.34, 0.4, 0.24], color: '#536a76', solid: true, finish: 'industrial-wall' }),
      part({ id: 'selector', label: 'Poses du bras', position: [bx + 0.6, 0.55, 2.12], size: [0.3, 0.3, 0.12], color: '#e0a030', solid: false,
        mechanism: { type: 'selector', axis: 'z', labels: ROBOT_ARM_POSES.map(pose => pose.label) } }),
      part({ id: 'pressed', label: 'Bras sur le bouton', position: [bx + 1, 0.01, 2.3], size: [0.05, 0.02, 0.05], color: '#444444', solid: false,
        mechanism: { type: 'compare', mode: 'equal', value: pressAt }, backstage: true }),
    ],
    links: [
      { from: 'selector', to: 'arm', input: 'value' },
      { from: 'selector', to: 'pressed' },
      { from: 'pressed', to: 'button' },
    ],
  },
};

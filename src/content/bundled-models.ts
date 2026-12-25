import { modelManifestSchema, type ModelManifest } from './model-manifest';

/**
 * Models shipped with the game (ADR 0065): GLB files of the repository, each with a manifest
 * written here and checked by the tests (hash of the bytes, analysis by the importer). They are
 * imported models like the author's own (docs/37): drawn over an ordinary entity, loaded only when
 * a room names them, and a room that cannot load one stays playable with the kit.
 */
export interface BundledModel {
  readonly id: string;
  readonly label: string;
  /** Path of the GLB under the public folder of the game. */
  readonly file: string;
  readonly manifest: ModelManifest;
}

/**
 * Poses of the robot arm (`assets/bras-robotique-low-poly`), one per step of the number it
 * receives: degrees added to the rest pose of each joint. Base about y (+90° swings the arm from
 * +x to −z), shoulder, elbow and wrist about z (+ raises), fingers about z (gripper closed with
 * −10° on the left one and +10° on the right one).
 */
export const ROBOT_ARM_POSES = [
  { label: 'Repos', angles: [0, 0, 0, 0, 0, 0] },
  { label: 'Inspection', angles: [45, 15, 20, 10, 0, 0] },
  { label: 'Bouton', angles: [90, -30, 20, 30, -10, 10] },
  { label: 'Haut', angles: [90, 25, 35, 20, 0, 0] },
] as const;

const ARM_JOINTS = [
  ['base', 'pivot_base', 'y'], ['epaule', 'pivot_epaule', 'z'], ['coude', 'pivot_coude', 'z'],
  ['poignet', 'pivot_poignet', 'z'], ['pince-gauche', 'pince_gauche', 'z'], ['pince-droite', 'pince_droite', 'z'],
] as const;

/** Id of the robot arm: `mdl-` and the first 16 hex digits of the SHA-256 of its GLB. */
export const ROBOT_ARM_MODEL = 'mdl-0791f799eb73d81c';

/** The same arm with a tool as wide as R-01's straitjacket (SORTIE-4, tools/robot-arm/make-grabber.mjs). */
export const GRABBER_ARM_MODEL = 'mdl-59f44374586d4c51';

export const bundledModels: readonly BundledModel[] = [{
  id: ROBOT_ARM_MODEL,
  label: 'Bras robotique',
  file: 'robot/agi-r-bras.glb',
  manifest: modelManifestSchema.parse({
    version: 1,
    label: 'Bras robotique',
    // Bounds of the arm at rest, measured by the importer (it leans towards +x).
    size: [2.4802, 2.0327, 1.06],
    center: [0.6501, 1.0164, 0],
    role: 'articulated',
    solid: true,
    // Travel 100°: a position of the table is then the joint's angle in degrees.
    parts: ARM_JOINTS.map(([id, node, axis], joint) => ({
      id, node, kind: 'turn', axis, travel: 100, input: 'value', seconds: joint < 4 ? 1.2 : 0.5,
      positions: { table: ROBOT_ARM_POSES.map(pose => pose.angles[joint]!) },
    })),
  }),
}, {
  id: GRABBER_ARM_MODEL,
  label: 'Bras à pince large',
  file: 'robot/agi-r-bras-pince.glb',
  manifest: modelManifestSchema.parse({
    version: 1,
    label: 'Bras à pince large',
    size: [2.474, 2.0327, 1.06],
    center: [0.647, 1.0164, 0],
    role: 'articulated',
    solid: true,
    // The joints of the yellow arm (a share of 1 is 100°), then the tool: it turns on itself (1 is
    // a full turn) and its two jaws slide apart (1 is 10 cm of the file, each).
    parts: [
      ...ARM_JOINTS.slice(0, 4).map(([id, node, axis]) => ({ id, node, kind: 'turn', axis, travel: 100, input: 'value', seconds: 1.2 })),
      { id: 'outil', node: 'pivot_outil', kind: 'turn', axis: 'y', travel: 360, input: 'value', seconds: 0.8 },
      { id: 'machoire-gauche', node: 'machoire_gauche', kind: 'slide', axis: 'z', travel: -0.1, input: 'value', seconds: 0.4 },
      { id: 'machoire-droite', node: 'machoire_droite', kind: 'slide', axis: 'z', travel: 0.1, input: 'value', seconds: 0.4 },
    ],
  }),
}];

export function bundledModel(id: string) {
  return bundledModels.find(model => model.id === id);
}

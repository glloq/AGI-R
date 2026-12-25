import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Box3, Matrix4 } from 'three';
import { expect, it } from 'vitest';
import { bundledModel, bundledModels, ROBOT_ARM_MODEL, ROBOT_ARM_POSES } from '../src/content/bundled-models';
import { labCatalog } from './fixtures/scenes/catalog';
import { MODEL_ID } from '../src/content/model-manifest';
import { ROBOT_ARM_BASE, ROBOT_ARM_SCALE, robotArmPrefabs } from '../src/content/robot-arm-prefabs';
import { robotArmRoom } from './fixtures/scenes/robot-arm-lab';
import { sandboxObjectives } from './fixtures/scenes/sandbox-objectives';
import { analyseModel, findPartNode, ModelRig } from '../src/rendering/imported-model';
import { World } from '../src/runtime/world';
import { act } from './hands-kit';

const glb = (file: string) => {
  const bytes = readFileSync(`public/${file}`);
  return { bytes, buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
};

it('chaque modèle fourni est le fichier que son identifiant désigne, et l’importeur l’accepte tel que déclaré', async () => {
  for (const model of bundledModels) {
    const { bytes, buffer } = glb(model.file);
    expect(model.id).toMatch(MODEL_ID);
    expect(`mdl-${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}`).toBe(model.id);
    const analysed = await analyseModel(buffer, model.file, model.manifest);
    try {
      expect(analysed.report.errors).toEqual([]);
      expect(analysed.match.broken).toEqual([]);
      // The declared bounds are the measured ones.
      analysed.manifest.size.forEach((value, k) => expect(value).toBeCloseTo(model.manifest.size[k]!, 3));
      analysed.manifest.center!.forEach((value, k) => expect(value).toBeCloseTo(model.manifest.center[k]!, 3));
      for (const part of model.manifest.parts) expect(findPartNode(analysed.scene, part), part.id).toBeDefined();
    } finally {
      analysed.dispose();
    }
  }
});

it('l’importeur ne propose pas les primitives d’un maillage à plusieurs matériaux comme pièces mobiles', async () => {
  const { buffer } = glb(bundledModel(ROBOT_ARM_MODEL)!.file);
  const analysed = await analyseModel(buffer, 'agi-r-bras.glb');
  try {
    const nodes = (analysed.manifest.parts ?? []).map(part => part.node);
    expect(nodes).toContain('pivot_epaule');
    expect(nodes.filter(node => /_\d+$/.test(node ?? ''))).toEqual([]);
  } finally {
    analysed.dispose();
  }
});

/** World box of the gripper of the cell's arm at pose `step` (1-based), the model fitted to its entity. */
async function gripperAt(step: number) {
  const { buffer } = glb(bundledModel(ROBOT_ARM_MODEL)!.file);
  const analysed = await analyseModel(buffer, 'agi-r-bras.glb', bundledModel(ROBOT_ARM_MODEL)!.manifest);
  const rig = new ModelRig(analysed.scene, bundledModel(ROBOT_ARM_MODEL)!.manifest, []);
  // Long after the change: every joint has reached its pose.
  rig.update(false, step, 0);
  rig.update(false, step, 5);
  analysed.scene.updateMatrixWorld(true);
  const box = new Box3();
  for (const node of ['pince_gauche', 'pince_droite']) box.expandByObject(findPartNode(analysed.scene, { id: 'x', node })!);
  const arm = new Box3().setFromObject(analysed.scene);
  analysed.dispose();
  // world = entity position + (p − center) · scale = base + p · scale.
  const fit = new Matrix4().makeScale(ROBOT_ARM_SCALE, ROBOT_ARM_SCALE, ROBOT_ARM_SCALE).setPosition(...ROBOT_ARM_BASE);
  const world = (b: Box3) => b.clone().applyMatrix4(fit);
  return { gripper: world(box), arm: world(arm) };
}

it('sur « Bouton », la pince du bras touche le bouton du mur ; dans toutes les poses, le bras reste dans sa grille', async () => {
  const cell = robotArmPrefabs['robot-arm-cell']!;
  const button = cell.entities.find(entity => entity.id === 'button')!;
  const press = ROBOT_ARM_POSES.findIndex(pose => pose.label === 'Bouton') + 1;
  const { gripper } = await gripperAt(press);
  const [bx, by, bz] = button.position;
  const [sx, sy, sz] = button.size;
  // In front of the button's face, at most 4 cm from it, and over its face.
  expect(gripper.min.z).toBeGreaterThanOrEqual(bz - sz / 2);
  expect(gripper.min.z).toBeLessThan(bz + sz / 2 + 0.04);
  expect(gripper.max.x).toBeGreaterThan(bx - sx / 2);
  expect(gripper.min.x).toBeLessThan(bx + sx / 2);
  expect(gripper.max.y).toBeGreaterThan(by - sy / 2);
  expect(gripper.min.y).toBeLessThan(by + sy / 2);
  const bars = cell.entities.filter(entity => entity.id.startsWith('fence-'));
  const inner = {
    west: Math.max(...bars.filter(b => b.id === 'fence-west').map(b => b.position[0] + b.size[0] / 2)),
    east: Math.min(...bars.filter(b => b.id === 'fence-east').map(b => b.position[0] - b.size[0] / 2)),
    front: Math.min(...bars.filter(b => b.id === 'fence-front').map(b => b.position[2] - b.size[2] / 2)),
  };
  for (let step = 1; step <= ROBOT_ARM_POSES.length; step++) {
    const { arm } = await gripperAt(step);
    expect(arm.min.x, ROBOT_ARM_POSES[step - 1]!.label).toBeGreaterThan(inner.west);
    expect(arm.max.x, ROBOT_ARM_POSES[step - 1]!.label).toBeLessThan(inner.east);
    expect(arm.max.z, ROBOT_ARM_POSES[step - 1]!.label).toBeLessThan(inner.front);
    // Never through the wall behind (the button stands 4 cm out of it).
    expect(arm.min.z, ROBOT_ARM_POSES[step - 1]!.label).toBeGreaterThan(-0.005);
  }
});

it('scène « bras-robotique » : la porte du réduit ne s’ouvre que sur la pose « Bouton », et R-01 atteint la plaque', () => {
  const entry = labCatalog.find(item => item.key === 'bras-robotique')!;
  expect(entry.roomId).toBe('robot-arm-lab');
  expect(sandboxObjectives['bras-robotique']).toBeDefined();
  const room = robotArmRoom();
  expect(room.entities.find(entity => entity.id === 'robot-arm-cell-1-arm')?.importedModel).toBe(ROBOT_ARM_MODEL);
  expect(room.entities.some(entity => entity.id === 'door-office-1-front')).toBe(false);
  const world = new World(room);
  const selector = room.entities.find(entity => entity.id === 'robot-arm-cell-1-selector')!;
  // R-01 in front of the selector, facing the cell.
  world.player.splice(0, 3, selector.position[0], 0, selector.position[2] + 0.55);
  world.heading = Math.PI;
  const drive = (x: number, z: number, frames: number) => { for (let i = 0; i < frames; i++) world.step(x, z, 1 / 30); };
  // The selector starts at « Repos »; R-01 turns it through every pose.
  for (let step = 0; step < ROBOT_ARM_POSES.length; step++) {
    if (step > 0) expect(act(world, { type: 'set-step', entity: selector.id, index: step })).toBe(true);
    drive(0, 0, 3);
    const pressing = ROBOT_ARM_POSES[step]!.label === 'Bouton';
    expect(world.active('robot-arm-cell-1-button'), ROBOT_ARM_POSES[step]!.label).toBe(pressing);
    expect(world.active('door-office-1-door'), ROBOT_ARM_POSES[step]!.label).toBe(pressing);
  }
  // Closed: R-01 stays in the hall.
  world.player.splice(0, 3, 2.7, 0, 0);
  drive(0, -1, 90);
  expect(world.player[2]).toBeGreaterThan(-1.2);
  expect(world.active('goal')).toBe(false);
  // Held open by the arm: R-01 drives through to the plate.
  world.player.splice(0, 3, selector.position[0], 0, selector.position[2] + 0.55);
  world.heading = Math.PI;
  expect(act(world, { type: 'set-step', entity: selector.id, index: ROBOT_ARM_POSES.findIndex(pose => pose.label === 'Bouton') })).toBe(true);
  drive(0, 0, 30);
  world.player.splice(0, 3, 2.7, 0, 0);
  drive(0, -1, 50);
  expect(world.active('goal')).toBe(true);
});

import { Object3D, type BufferAttribute } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { hasKitJoints } from '../src/content/jointed-models';
import { kitAssets } from '../src/content/kit-catalog';
import { kitJoints } from '../src/content/kit-joint-list';
import { jointShare } from '../src/content/kit-joints';
import { MACHINE_JOINTS, type JointedMachine } from '../src/content/machine-joints';
import { kitMotions } from '../src/content/model-manifest';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs } from '../src/rendering/kit/rigs';
import { machineAsset } from '../src/rendering/mesh-asset/machine-source';

// Lot JOINTS-1 (docs/201 § 7): the other robots, arms and machines of the kit have sliders in « Animer ».
const models = Object.keys(MACHINE_JOINTS) as JointedMachine[];
beforeAll(async () => { await loadKitAssets(models); });

const rigged = (model: JointedMachine) => kitRigs[model]!({ size: [...kitAssets[model].size], color: '#5b8bb0', home: kitAssets[model].size[1] / 2, takesOff: true });
type Rig = ReturnType<typeof rigged>;
const points = (rig: Rig) => Array.from((rig.geometry.getAttribute('position') as BufferAttribute).array);
const furthest = (a: readonly number[], b: readonly number[]) => a.reduce((most, value, k) => Math.max(most, Math.abs(value - b[k]!)), 0);
const object = new Object3D();
object.updateMatrixWorld();

describe('articulations des machines du kit', () => {
  it.each(models)('%s : au repos rien ne change, chaque curseur bouge sa pièce, lâché il la rend', model => {
    const rig = rigged(model);
    object.position.y = kitAssets[model].size[1] / 2;
    rig.update(object, 0);
    const rest = points(rig);
    for (const joint of kitJoints(model)!) {
      const zero = jointShare(joint, 0);
      expect(zero, joint.id).toBeGreaterThanOrEqual(0);
      expect(zero, joint.id).toBeLessThanOrEqual(1);
      expect(joint.label).toMatch(/^[A-ZÀ-Ý]/);
      rig.pose!(joint.id, zero);
      rig.update(object, 0);
      // The bar of the reading gantry only shows at work: held, it is there.
      if (model !== 'check-gantry') expect(furthest(rest, points(rig)), joint.id).toBeLessThan(1e-4);
      // A quarter of a turn of a wheel, an end of any other.
      rig.pose!(joint.id, joint.to - joint.from === 720 ? 0.6 : zero < 0.5 ? 1 : 0);
      expect(rig.update(object, 0), joint.id).toBe(true);
      expect(furthest(rest, points(rig)), joint.id).toBeGreaterThan(0.004);
      expect(rig.update(object, 0), joint.id).toBe(false);
      rig.release!(joint.id);
      expect(rig.update(object, 0), joint.id).toBe(true);
      expect(furthest(rest, points(rig)), joint.id).toBeLessThan(1e-4);
    }
    rig.dispose();
  });

  it('les courses contiennent ce que la machine fait d’elle-même', () => {
    for (const model of models) {
      if (model === 'robot-arm') continue;
      const { asset } = machineAsset(model, 'ast-0123456789abcdef', '2026-12-27T00:00:00.000Z', { color: '#5b8bb0', solid: true });
      expect(asset.config.parts.map(part => part.id)).toEqual(MACHINE_JOINTS[model].map(joint => joint.id));
      for (const part of asset.config.parts) {
        const joint = MACHINE_JOINTS[model].find(item => item.id === part.id)!;
        // What turns without end: a turn each way.
        if (joint.to - joint.from === 720) continue;
        const slack = joint.kind === 'turn' ? 0.5 : 0.002, ends = [part.min ?? 0, part.travel];
        expect(Math.min(...ends), `${model} ${part.id}`).toBeGreaterThanOrEqual(joint.from - slack);
        expect(Math.max(...ends), `${model} ${part.id}`).toBeLessThanOrEqual(joint.to + slack);
      }
    }
  });

  it('une pièce portée suit celle qui la porte, prise ou non', () => {
    const rig = rigged('stacker-arm'), size = kitAssets['stacker-arm'].size;
    object.position.y = size[1] / 2;
    rig.update(object, 0);
    const front = Math.max(...points(rig).filter((_, k) => k % 3 === 2));
    rig.pose!('tourelle', 0.75);
    rig.update(object, 0);
    // A quarter turn: what reached forward reaches sideways.
    expect(Math.max(...points(rig).filter((_, k) => k % 3 === 0))).toBeCloseTo(front, 1);
    rig.pose!('main', 0.75);
    rig.update(object, 0);
    expect(Math.max(...points(rig).filter((_, k) => k % 3 === 0))).toBeGreaterThan(front - 0.25);
  });

  it('en jeu, une articulation est prise et rendue sans à-coup, la machine travaille toujours', () => {
    const rig = rigged('cube-press');
    object.position.y = kitAssets['cube-press'].size[1] / 2;
    rig.update(object, 0, { on: true, share: 0.5 });
    let before = points(rig), most = 0;
    rig.pose!('verin', 1);
    for (let k = 1; k <= 12; k++) {
      rig.update(object, k / 30, { on: true, share: 0.5 });
      const now = points(rig);
      most = Math.max(most, furthest(before, now));
      before = now;
    }
    expect(most).toBeLessThan(0.08);
    const up = points(rig);
    rig.update(object, 1, { on: true, share: 0.05 });
    // The jaws still follow the work, the ram stays where the animation holds it.
    expect(furthest(up, points(rig))).toBeGreaterThan(0.05);
  });

  it('le bras orange garde son dessin', () => {
    const rig = rigged('robot-arm');
    const { body } = buildKitAsset('robot-arm', { size: [...kitAssets['robot-arm'].size], color: '#5b8bb0' });
    // Drawn with its hidden faces, which show once it moves: the same box.
    for (const axis of [0, 1, 2]) for (const end of [Math.min, Math.max]) {
      const reach = (list: readonly number[]) => list.filter((_, k) => k % 3 === axis).reduce((a, b) => end(a, b));
      expect(reach(points(rig))).toBeCloseTo(reach(body.positions), 3);
    }
  });
});

it('une animation du niveau peut tenir ces articulations', () => {
  for (const model of models) {
    expect(hasKitJoints(model), model).toBe(true);
    const [motion] = kitMotions(model)!, { size } = kitAssets[model];
    const parsed = roomSchema.safeParse({
      schemaVersion: ROOM_SCHEMA_VERSION, id: 'essai', title: 'Essai', spawn: [0, 0, 6], links: [],
      entities: [{ id: 'machine', label: 'Machine', position: [0, size[1] / 2, 0], size: [...size], color: '#5b8bb0', solid: true, model }],
      animations: { clips: [{ id: 'clip', label: 'Clip', duration: 1, tracks: [{ type: 'keys', id: 'p', targets: ['machine'], property: 'model.part', part: motion!.id, keys: [{ t: 0, v: 0 }, { t: 1, v: 1 }] }] }] },
    });
    expect(parsed.error?.issues ?? [], model).toEqual([]);
  }
});

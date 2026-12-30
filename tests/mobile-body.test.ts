import { Object3D } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { moveKeys } from '../src/apps/move-keys';
import { extraGestures, moveClip } from '../src/content/built-moves';
import { layMoods } from '../src/content/character-ends';
import { kitAssets } from '../src/content/kit-catalog';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import { MOBILE_ROBOTS } from '../src/content/mobile-robots';
import { createPiece } from '../src/content/pieces';
import { roomSchema } from '../src/content/room-migrations';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs } from '../src/rendering/kit/rigs';

// Lot ROBOTS-3 (docs/238 § 10): a robot on wheels, or a drone, speaks with its body.
const models = Object.keys(MOBILE_ROBOTS).filter(model => model !== 'quadruped') as ('agv' | 'drone')[];
beforeAll(async () => { await loadKitAssets(models); });
const put = (model: string) => createPiece({ entities: [] }, `kit:${model}` as never, 0, 0);

describe('le corps des robots mobiles', () => {
  it.each(models)('%s : ses gestes bougent son corps, sans passer sous le sol, et le rendent', async model => {
    const size = kitAssets[model].size, rig = kitRigs[model]!({ size: [...size], color: '#5b8bb0', home: size[1] / 2, takesOff: true }), object = new Object3D();
    object.position.y = size[1] / 2;
    object.updateMatrixWorld();
    const points = () => Array.from(rig.geometry.getAttribute('position').array as Float32Array), far = (a: number[], b: number[]) => a.reduce((most, value, k) => Math.max(most, Math.abs(value - b[k]!)), 0);
    rig.update(object, 0);
    const rest = points(), entity = put(model), low = Math.min(...rest.filter((_, k) => k % 3 === 1)), extras = extraGestures(entity);
    expect(extras.length).toBeGreaterThan(5);
    for (const [id, { seconds }] of extras) {
      const keys = await moveKeys(entity, id);
      let most = 0;
      for (let t = 0; t <= seconds; t += 0.05) {
        for (const { part, keys: track } of keys) {
          const next = Math.max(1, track.findIndex(([time]) => time >= t)), [t1, v1] = track[next] ?? track.at(-1)!, [t0, v0] = track[next - 1]!;
          rig.pose!(part, v0 + (v1 - v0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
        }
        rig.update(object, 0);
        const now = points();
        most = Math.max(most, far(now, rest));
        expect(Math.min(...now.filter((_, k) => k % 3 === 1)), `${id} à ${t.toFixed(2)} s`).toBeGreaterThan(low - 0.01);
      }
      expect(most, id).toBeGreaterThan(0.004);
      for (const { part } of keys) rig.release!(part);
      rig.update(object, 0);
      expect(far(points(), rest), id).toBeLessThan(1e-4);
    }
    rig.dispose();
  });

  it('l’aspirateur en panne se met de travers ; un geste tout fait devient une animation du niveau', async () => {
    const room = personnagesRoom(), vacuum = room.entities.find(({ id }) => id === CAST.vacuum)!, pose = vacuum.modeTraits!['En panne']!.moves!.rests!;
    expect(room.animations!.clips.find(({ id }) => id === pose)!.tracks.map(track => 'part' in track && track.part)).toContain('corps-penche');
    const [id, gesture] = extraGestures(vacuum)[0]!, made = moveClip(room, vacuum, { ...gesture, role: 'action' }, await moveKeys(vacuum, id))!;
    expect(roomSchema.safeParse({ ...room, animations: { ...room.animations, clips: [...room.animations!.clips, made] } }).error?.issues ?? []).toEqual([]);
    // Without a mood of its own yet: the pose comes with it.
    const agv = { ...put('agv'), id: 'agv', label: 'AGV' }, laid = layMoods(roomSchema.parse({ ...room, entities: [...room.entities, { ...agv, position: [2, agv.position[1], 3] }] }), 'agv', 'broken');
    expect(laid.entities.find(entity => entity.id === 'agv')!.modeTraits!['En panne']!.moves).toHaveProperty('rests');
  });
});

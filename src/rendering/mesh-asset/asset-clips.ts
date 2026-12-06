import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import type { MeshAsset } from '../../content/mesh-asset';
import type { PartBucket } from '../../content/mesh-asset-parts';
import { decompose } from '../../geometry/matrix';

/**
 * The asset's clips (version 5, docs/49 § 7.6 bis) as GLB animations: one per clip, named by the
 * clip's id, with one track per part on its `PIVOT_` node. Each pose is the one the room's
 * `ModelRig` gives a part (`rendering/imported-model.ts`): for a turn `rest × axisAngle`, for a
 * slide the rest position moved along the rest-rotated axis. Shares go linearly between keys, as
 * the atelier shows them; a turn between two keys is cut into steps of 90° at most so that the
 * quaternion interpolation (always the shortest way) turns the asked way and by the asked angle.
 */
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
const STEP = 90;

export function assetAnimations(asset: Pick<MeshAsset, 'config'>, parts: readonly PartBucket[], nodeName: (id: string) => string): AnimationClip[] {
  const buckets = new Map(parts.map(bucket => [bucket.part.id, bucket]));
  return asset.config.clips.map(clip => {
    const tracks = clip.parts.flatMap((id, column) => {
      const bucket = buckets.get(id);
      if (!bucket) return [];
      const { part } = bucket;
      const { position, rotation } = decompose(bucket.local);
      const rest = new Quaternion().setFromEuler(new Euler(...(rotation.map(value => (value * Math.PI) / 180) as [number, number, number]), 'XYZ'));
      const axis = AXES[part.axis];
      const times: number[] = [];
      const values: number[] = [];
      if (part.kind === 'slide') {
        const along = axis.clone().applyQuaternion(rest);
        for (const key of clip.keys) {
          times.push(key.at);
          values.push(...new Vector3(...position).addScaledVector(along, part.travel * key.shares[column]!).toArray());
        }
        return [new VectorKeyframeTrack(`${nodeName(id)}.position`, times, values)];
      }
      const push = (time: number, share: number) => {
        times.push(time);
        values.push(...rest.clone().multiply(new Quaternion().setFromAxisAngle(axis, (part.travel * share * Math.PI) / 180)).toArray());
      };
      clip.keys.forEach((key, k) => {
        if (k) {
          const before = clip.keys[k - 1]!;
          const from = before.shares[column]!;
          const to = key.shares[column]!;
          const steps = Math.ceil(Math.abs(part.travel * (to - from)) / STEP);
          for (let step = 1; step < steps; step++) push(before.at + ((key.at - before.at) * step) / steps, from + ((to - from) * step) / steps);
        }
        push(key.at, key.shares[column]!);
      });
      return [new QuaternionKeyframeTrack(`${nodeName(id)}.quaternion`, times, values)];
    });
    return new AnimationClip(clip.id, clip.keys[clip.keys.length - 1]!.at, tracks);
  });
}

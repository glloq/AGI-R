import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import type { AssetPart, MeshAsset } from '../../content/mesh-asset';
import { clipPoints, partAmount } from '../../content/mesh-asset-parts';
import { decompose } from '../../geometry/matrix';

/**
 * The asset's clips (version 5, docs/53 § 7.6 bis) as GLB animations: one per clip, named by the
 * clip's id, with one track per part on the node that moves it (`PIVOT_<id>` in the game's GLB,
 * the part's own node in the Blender export). Each pose is the one the room's
 * `ModelRig` gives a part (`rendering/imported-model.ts`): for a turn `rest × axisAngle`, for a
 * slide the rest position moved along the rest-rotated axis. Shares go straight between the
 * clip's break points (`clipPoints`: keys, pieces of smooth arrivals, holds before sharp ones), as
 * the atelier shows them; a turn between two points is cut into steps of 90° at most so that the
 * quaternion interpolation (always the shortest way) turns the asked way and by the asked angle.
 */
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
const STEP = 90;

/**
 * A node a part moves: its rest matrix relative to its parent (`local`) and the name a track
 * finds it by (a node name, or the object's uuid when names are not unique).
 */
export interface ClipTarget {
  readonly part: AssetPart;
  readonly local: readonly number[];
  readonly name: string;
}

export function assetAnimations(asset: Pick<MeshAsset, 'config'>, targets: readonly ClipTarget[]): AnimationClip[] {
  const buckets = new Map(targets.map(target => [target.part.id, target]));
  return asset.config.clips.map(clip => {
    const points = clipPoints(clip);
    const tracks = clip.parts.flatMap((id, column) => {
      const bucket = buckets.get(id);
      if (!bucket) return [];
      const { part } = bucket;
      const { position, rotation } = decompose([...bucket.local]);
      const rest = new Quaternion().setFromEuler(new Euler(...(rotation.map(value => (value * Math.PI) / 180) as [number, number, number]), 'XYZ'));
      const axis = AXES[part.axis];
      const times: number[] = [];
      const values: number[] = [];
      if (part.kind === 'slide') {
        const along = axis.clone().applyQuaternion(rest);
        for (const key of points) {
          times.push(key.at);
          values.push(...new Vector3(...position).addScaledVector(along, partAmount(part, key.shares[column]!)).toArray());
        }
        return [new VectorKeyframeTrack(`${bucket.name}.position`, times, values)];
      }
      const push = (time: number, share: number) => {
        times.push(time);
        values.push(...rest.clone().multiply(new Quaternion().setFromAxisAngle(axis, (partAmount(part, share) * Math.PI) / 180)).toArray());
      };
      points.forEach((key, k) => {
        if (k) {
          const before = points[k - 1]!;
          const from = before.shares[column]!;
          const to = key.shares[column]!;
          const steps = Math.ceil(Math.abs((part.travel - (part.min ?? 0)) * (to - from)) / STEP);
          for (let step = 1; step < steps; step++) push(before.at + ((key.at - before.at) * step) / steps, from + ((to - from) * step) / steps);
        }
        push(key.at, key.shares[column]!);
      });
      return [new QuaternionKeyframeTrack(`${bucket.name}.quaternion`, times, values)];
    });
    return new AnimationClip(clip.id, clip.keys[clip.keys.length - 1]!.at, tracks);
  });
}

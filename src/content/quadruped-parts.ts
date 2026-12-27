import type { KitPart } from './clerk-parts';
import { QUADRUPED_JOINTS } from './kit-joints';

/**
 * The quadruped opened in Meshs (lot CHIEN-2, docs/201 § 8): one moving part per joint, under the same
 * name, so that the game moves a published copy: its walk, its gestures and its animations.
 */
export const QUADRUPED_PARTS: readonly KitPart[] = QUADRUPED_JOINTS.map(joint => ({
  id: joint.id, joint, label: joint.label, kind: joint.unit === 'm' ? 'slide' : 'turn', sign: 1, from: joint.from - joint.rest, to: joint.to - joint.rest,
}));

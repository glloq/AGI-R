import type { PartKeys } from '../content/animation/edit';
import { hasBodyJoints } from '../content/body-joints';
import { gestureKeysFor } from '../content/clerk-copy';
import { BODY_JOINTS } from '../content/kit-joint-list';
import { jointTitle } from '../content/kit-joints';
import { MOBILE_GESTURES, mobileKeys } from '../content/mobile-gestures';
import { knownModel } from '../content/model-pieces';
import { GOES } from '../content/own-moves';
import { puppetOf } from '../content/puppets';
import type { Entity } from '../content/room';
import { SLIME_GESTURES, SLIME_MOVES, slimeKeys } from '../content/slime-gestures';
import { puppetGestureKeys } from './puppet-keys';

const bodyTitle = (id: string) => jointTitle(BODY_JOINTS.find(joint => joint.id === id)!);
/** Of a walk, so few steps that each is a pose worth setting; the paws still follow the ground. */
const STRIDE_STEPS = 8;
/** The same movement with every joint keyed at the same instants: read, and set, pose by pose. */
function together(keys: readonly PartKeys[], steps: number): PartKeys[] {
  const end = Math.max(...keys.map(joint => joint.keys.at(-1)![0]));
  const at = (joint: PartKeys, t: number) => {
    const next = joint.keys.findIndex(([time]) => time >= t - 1e-6), [t1, v1] = joint.keys[next]!, [t0, v0] = joint.keys[Math.max(0, next - 1)]!;
    return Math.round((t1 > t0 ? v0 + (v1 - v0) * (t - t0) / (t1 - t0) : v1) * 1000) / 1000;
  };
  return keys.map(joint => ({ ...joint, keys: Array.from({ length: steps + 1 }, (_, k) => { const t = Math.round(end * k / steps * 1000) / 1000; return [t, at(joint, Math.min(t, end))] as const; }) }));
}

/** A movement of a character, or one of the gestures it may be given, as keys of its joints. None: nothing of its body moves then. */
export async function moveKeys(entity: Entity, move: string): Promise<readonly PartKeys[]> {
  if (entity.slime) {
    const gesture = { ...SLIME_MOVES, ...SLIME_GESTURES }[move as keyof typeof SLIME_MOVES];
    return gesture ? slimeKeys(gesture) : [];
  }
  if (hasBodyJoints(entity.model)) {
    const gesture = MOBILE_GESTURES[move as keyof typeof MOBILE_GESTURES];
    return gesture ? mobileKeys(gesture, bodyTitle) : [];
  }
  const puppet = puppetOf(entity);
  // Its walk moves every joint: the game does it from how far it goes.
  const walks = puppet?.id === 'companion' && move === GOES;
  if (!puppet || (!walks && !puppet.gestures[move])) return [];
  const keys = await puppetGestureKeys(puppet, walks ? 'walk' : move, walks);
  return gestureKeysFor(walks ? together(keys, STRIDE_STEPS) : keys, entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined);
}

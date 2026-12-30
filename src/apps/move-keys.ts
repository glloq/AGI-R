import type { PartKeys } from '../content/animation/edit';
import { gestureKeysFor } from '../content/clerk-copy';
import { knownModel } from '../content/model-pieces';
import { GOES } from '../content/own-moves';
import { puppetOf } from '../content/puppets';
import type { Entity } from '../content/room';
import { SLIME_GESTURES, SLIME_MOVES, slimeKeys } from '../content/slime-gestures';
import { puppetGestureKeys } from './puppet-keys';

/** A movement of a character, or one of the gestures it may be given, as keys of its joints. None: nothing of its body moves then. */
export async function moveKeys(entity: Entity, move: string): Promise<readonly PartKeys[]> {
  if (entity.slime) {
    const gesture = { ...SLIME_MOVES, ...SLIME_GESTURES }[move as keyof typeof SLIME_MOVES];
    return gesture ? slimeKeys(gesture) : [];
  }
  const puppet = puppetOf(entity);
  // Its walk moves every joint: the game does it from how far it goes.
  const walks = puppet?.id === 'companion' && move === GOES;
  if (!puppet || (!walks && !puppet.gestures[move])) return [];
  return gestureKeysFor(await puppetGestureKeys(puppet, walks ? 'walk' : move, walks), entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined);
}

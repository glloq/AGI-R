import { triggerObjects, walkSteps } from './reactions';
import type { Room } from './room';

/** Whether a reaction waits for this quadruped or asks it a gesture (lot CHIEN-1): it must go on minding R-01. */
export const companionUsed = (room: Pick<Room, 'reactions'>, id: string) => (room.reactions ?? []).some(reaction => reaction.when.some(trigger => trigger.on === 'companion' && triggerObjects(trigger).includes(id))
  || [...walkSteps(reaction.do)].some(({ step }) => step.do === 'companion' && step.entity === id));

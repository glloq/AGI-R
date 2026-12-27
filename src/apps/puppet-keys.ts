import type { PartKeys } from '../content/animation/edit';
import type { ClerkGesture } from '../content/clerk-gestures';
import type { CompanionGesture } from '../content/companion';
import type { Puppet } from '../content/puppets';
import type { ZPetGesture } from '../content/z-pet';

/** A gesture of a character of the kit as keys of its joints. CLERK's are worked out on its model, loaded here. */
export async function puppetGestureKeys(puppet: Puppet, gesture: string): Promise<readonly PartKeys[]> {
  if (puppet.id === 'clerk') return (await import('../rendering/kit/assets-decor-40')).clerkGestureKeys(gesture as ClerkGesture);
  if (puppet.id === 'companion') return (await import('../rendering/kit/quadruped')).quadrupedGestureKeys(gesture as CompanionGesture);
  return (await import('../content/z-pet-gestures')).zPetGestureKeys(gesture as ZPetGesture);
}

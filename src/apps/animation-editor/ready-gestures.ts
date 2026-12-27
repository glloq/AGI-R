import { isClerk } from '../../content/clerk';
import { gestureKeysFor } from '../../content/clerk-copy';
import { CLERK_GESTURES, type ClerkGesture } from '../../content/clerk-gestures';
import { COMPANION_GESTURES, COMPANION_MODEL, type CompanionGesture } from '../../content/companion';
import type { PartKeys } from '../../content/animation/edit';
import type { ModelManifest } from '../../content/model-manifest';
import type { Entity } from '../../content/room';

/** The gestures an object of the kit has ready made (lots CLERK-2 and CHIEN-1), and how to lay them as keys. */
export interface ReadyGestures {
  /** Ends the name of an animation made of one. */
  readonly who: string;
  readonly gestures: Readonly<Record<string, { readonly label: string; readonly seconds: number; readonly loop?: true }>>;
  keys(id: string, manifest: ModelManifest | undefined): Promise<readonly PartKeys[]>;
}

export function readyGestures(entity: Entity): ReadyGestures | undefined {
  if (isClerk(entity)) return {
    who: 'CLERK', gestures: CLERK_GESTURES,
    keys: async (id, manifest) => gestureKeysFor((await import('../../rendering/kit/assets-decor-40')).clerkGestureKeys(id as ClerkGesture), manifest),
  };
  if (entity.model === COMPANION_MODEL && !entity.importedModel) return {
    who: 'robot chien', gestures: COMPANION_GESTURES,
    keys: async id => (await import('../../rendering/kit/quadruped')).quadrupedGestureKeys(id as CompanionGesture),
  };
  return undefined;
}

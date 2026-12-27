import { clerkEventWords, clerkEvents, type ClerkEvent } from './clerk';
import { CLERK_GESTURES, type ClerkGesture } from './clerk-gestures';
import { CLERK_PARTS, kitPartsIn, type KitPart, type Travel } from './clerk-parts';
import type { Step } from './reactions';
import type { Entity } from './room';
import { zPetEventWords, type ZPetEvent, type ZPetGesture } from './z-pet';
import { Z_PET_GESTURES } from './z-pet-gestures';
import { Z_PET_PARTS } from './z-pet-parts';

/*
 * The characters of the kit an author animates (CLERK, docs/197; the Z-PET, docs/199): their gestures,
 * the moments they have, the moving parts of their copy in Meshs. Meshs, « Animer », the sheet of the
 * object and Orchestrer read them here: a new character is a new row.
 */
export interface PuppetGesture { readonly label: string; readonly seconds: number; readonly loop?: true }
export interface Puppet {
  /** Its mechanism, which is also the name of its trigger and of its action in the reactions. */
  readonly id: 'clerk' | 'z-pet';
  readonly kit: 'clerk-station' | 'z-pet';
  readonly name: string;
  readonly gestures: Readonly<Record<string, PuppetGesture>>;
  /** The gesture Meshs shows first. */
  readonly first: string;
  readonly parts: readonly KitPart[];
  /** Each moment of its sheet, « Quand il… », and what it does by itself then. */
  readonly moments: readonly { readonly event: string; readonly words: string; readonly gesture: string }[];
  /** Its gesture has a voice, which stays when an animation of the level takes its moves. */
  readonly voiced: boolean;
  /** Where its joints are, for the note under its gestures. */
  readonly joints: string;
}

const clerkMoments: Readonly<Record<ClerkEvent, ClerkGesture>> = { arrives: 'wave', checks: 'check', stamps: 'stamp', denied: 'refuse', pestered: 'patience', leaves: 'type', passed: 'type' };
/** Not its sleep nor its waking: a gesture asked then would wake it up again. */
const zPetMoments: Readonly<Partial<Record<ZPetEvent, ZPetGesture>>> = { sees: 'hello', pressed: 'joy', annoyed: 'no', leaves: 'call' };

const CLERK: Puppet = {
  id: 'clerk', kit: 'clerk-station', name: 'CLERK', gestures: CLERK_GESTURES, first: 'type', parts: CLERK_PARTS, voiced: false, joints: 'buste, tête, bras et pinces',
  moments: clerkEvents.map(event => ({ event, words: clerkEventWords[event], gesture: clerkMoments[event] })),
};
const Z_PET: Puppet = {
  id: 'z-pet', kit: 'z-pet', name: 'Z-PET', gestures: Z_PET_GESTURES, first: 'dance', parts: Z_PET_PARTS, voiced: true, joints: 'oreilles, paupières, regard, bec et corps',
  moments: (Object.entries(zPetMoments) as [ZPetEvent, ZPetGesture][]).map(([event, gesture]) => ({ event, words: zPetEventWords[event], gesture })),
};
export const PUPPETS = { clerk: CLERK, 'z-pet': Z_PET } as const;
export const puppetOf = (entity: Pick<Entity, 'mechanism'>): Puppet | undefined => PUPPETS[entity.mechanism?.type as keyof typeof PUPPETS];

/** The character a model made in Meshs is a copy of, with its parts; undefined: of none. */
export function puppetIn<T extends Travel>(parts: readonly T[]) {
  for (const puppet of Object.values(PUPPETS)) {
    const found = kitPartsIn(puppet.parts, parts);
    if (found) return { puppet, parts: found };
  }
  return undefined;
}

/** The action that asks it for a gesture. */
export const gestureStep = (puppet: Puppet, entity: string, gesture: string) => ({ do: puppet.id, entity, gesture }) as Step;
/** The gesture an action asks of it. */
export const stepGesture = (puppet: Puppet, entity: string, step: Step): string | undefined => ((step.do === 'clerk' || step.do === 'z-pet') && step.do === puppet.id && step.entity === entity ? step.gesture : undefined);

import { clerkEventWords, clerkEvents, type ClerkEvent } from './clerk';
import { CLERK_GESTURES, type ClerkGesture } from './clerk-gestures';
import { CLERK_PARTS, kitPartsIn, type KitPart, type Travel } from './clerk-parts';
import { COMPANION_GESTURES, COMPANION_MARK, COMPANION_MODEL, companionEvents, companionEventWords } from './companion';
import { QUADRUPED_PARTS } from './quadruped-parts';
import type { Step } from './reactions';
import type { Entity } from './room';
import { zPetEventWords, type ZPetEvent, type ZPetGesture } from './z-pet';
import { Z_PET_GESTURES } from './z-pet-gestures';
import { Z_PET_PARTS } from './z-pet-parts';

/*
 * The characters of the kit an author animates (CLERK, docs/197; the Z-PET, docs/199; the quadruped, docs/201): their gestures,
 * the moments they have, the moving parts of their copy in Meshs. Meshs, « Animer », the sheet of the
 * object and Orchestrer read them here: a new character is a new row.
 */
export interface PuppetGesture { readonly label: string; readonly seconds: number; readonly loop?: true }
export interface Puppet {
  /** The name of its trigger and of its action in the reactions; its mechanism too, when it has one. */
  readonly id: 'clerk' | 'z-pet' | 'companion';
  readonly kit: 'clerk-station' | 'z-pet' | typeof COMPANION_MODEL;
  readonly name: string;
  readonly gestures: Readonly<Record<string, PuppetGesture>>;
  /** What Meshs plays besides, never asked by a reaction. */
  readonly tries?: Readonly<Record<string, PuppetGesture>>;
  /** What Meshs shows first. */
  readonly first: string;
  readonly parts: readonly KitPart[];
  /** The part without which a model is not its copy. */
  readonly mark?: string;
  /** Each moment of its sheet, « Quand il… », and what it does by itself then (absent: nothing). `route`: only on a route. */
  readonly moments: readonly { readonly event: string; readonly words: string; readonly gesture?: string; readonly route?: true; /** Only for one that feels the blows of R-01. */ readonly knock?: true }[];
  /** Its gesture has a voice, which stays when an animation of the level takes its moves. */
  readonly voiced: boolean;
  /** Where its joints are, for the note under its gestures. */
  readonly joints: string;
  /** What else to know of its gestures. */
  readonly note?: string;
}

const clerkMoments: Readonly<Record<ClerkEvent, ClerkGesture>> = { arrives: 'wave', checks: 'check', stamps: 'stamp', denied: 'refuse', pestered: 'patience', leaves: 'type', passed: 'type', hears: 'knock' };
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
const COMPANION: Puppet = {
  id: 'companion', kit: COMPANION_MODEL, name: 'Robot chien', gestures: COMPANION_GESTURES, tries: { walk: { label: 'Marcher', seconds: 0.5, loop: true } }, first: 'walk', parts: QUADRUPED_PARTS, mark: COMPANION_MARK, voiced: false, joints: 'corps, tête, antenne et pattes',
  note: 'Un geste qui demande ses pattes l’arrête sur son trajet, puis il repart.',
  // While it staggers or falls it makes no other gesture: it answers once up.
  moments: companionEvents.filter(event => event !== 'staggers' && event !== 'falls').map(event => ({ event, words: companionEventWords[event], ...(event === 'blocked' ? { route: true as const } : {}), ...(event === 'rises' ? { knock: true as const } : {}) })),
};
export const PUPPETS = { clerk: CLERK, 'z-pet': Z_PET, companion: COMPANION } as const;
export const puppetOf = (entity: Pick<Entity, 'mechanism' | 'model'>): Puppet | undefined => {
  const type = entity.mechanism?.type;
  return type === 'clerk' || type === 'z-pet' ? PUPPETS[type] : entity.model === COMPANION_MODEL ? COMPANION : undefined;
};

/** The character a model made in Meshs is a copy of, with its parts; undefined: of none. */
export function puppetIn<T extends Travel>(parts: readonly T[]) {
  for (const puppet of Object.values(PUPPETS)) {
    const { mark }: Puppet = puppet;
    if (mark && !parts.some(part => part.id === mark)) continue;
    const found = kitPartsIn(puppet.parts, parts);
    if (found) return { puppet, parts: found };
  }
  return undefined;
}

/** The action that asks it for a gesture. */
export const gestureStep = (puppet: { readonly id: string }, entity: string, gesture: string) => ({ do: puppet.id, entity, gesture }) as Step;
/** The gesture an action asks of it. */
export const stepGesture = (puppet: { readonly id: string }, entity: string, step: Step): string | undefined => ((step.do === 'clerk' || step.do === 'z-pet' || step.do === 'companion') && step.do === puppet.id && step.entity === entity ? step.gesture : undefined);

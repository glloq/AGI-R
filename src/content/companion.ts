import { hasBodyJoints } from './body-joints';
import type { Entity } from './room';

/**
 * A quadruped that minds R-01 (lot CHIEN-1, docs/201, ADR 0273): it sees it come, may look at it and
 * wait for it, makes the gestures the reactions ask, and tells them what happens. Its route stays
 * the ordinary one (docs/133).
 */
export interface Companion {
  /** How near R-01 is seen (m). */
  readonly range: number;
  /** Its head stays on R-01 while it is near. */
  readonly watch?: true | undefined;
  /** It stops on its route while R-01 is near. */
  readonly wait?: true | undefined;
  /** What a blow of R-01 on its side does to it (docs/238 § 9); absent: it does not feel it. */
  readonly knock?: Knock | undefined;
}
export interface Knock {
  /** The speed R-01 must lose against it to throw it down (m/s); under it, it only staggers. */
  readonly falls: number;
  /** How long it lies there before it gets up (s). */
  readonly down: number;
}
/** R-01 reaches 1.3 m/s by itself: the boost throws it down, an ordinary shock makes it stagger. */
export const NEW_KNOCK: Knock = { falls: 1.4, down: 1.5 };
export const KNOCK_LIMITS = { falls: [0.7, 2.5], down: [1, 8] } as const;
/** The models of the kit that have gestures of their own. */
export const COMPANION_MODEL = 'quadruped';
/** Its box as placed (m); a copy made in Meshs keeps its shape in it (lot CHIEN-2, docs/201 § 8). */
export const COMPANION_SIZE = [0.56, 0.5, 0.56] as const;
/** The part that tells its copy: one made before that lot has its legs only, and a clip that holds them. */
export const COMPANION_MARK = 'corps-cabre';
export const NEW_COMPANION: Companion = { range: 1.5, watch: true, knock: NEW_KNOCK };

export const companionEvents = ['arrives', 'leaves', 'blocked', 'staggers', 'falls', 'rises'] as const;
export type CompanionEvent = (typeof companionEvents)[number];
export const companionEventWords: Readonly<Record<CompanionEvent, string>> = { arrives: 'voit R-01 approcher', leaves: 'voit R-01 s’éloigner', blocked: 'est arrêté par R-01 sur son trajet', staggers: 'est bousculé et perd l’équilibre', falls: 'est renversé par R-01', rises: 'se relève' };

/**
 * What it does with its body: asked by « Orchestrer », or laid as keys in « Animer », where the author
 * changes them. `seconds`: how long once; `loop`: it goes round while it lasts; `moves`: it keeps
 * walking meanwhile, the others stop it on its route.
 */
export const COMPANION_GESTURES = {
  sit: { label: 'S’asseoir', seconds: 4 },
  lie: { label: 'Se coucher', seconds: 5 },
  sleep: { label: 'Dormir', seconds: 6, loop: true },
  paw: { label: 'Donner la patte', seconds: 3 },
  stretch: { label: 'S’étirer', seconds: 3 },
  hop: { label: 'Sauter de joie', seconds: 1.8 },
  dance: { label: 'Danser', seconds: 3.2, loop: true },
  sniff: { label: 'Renifler le sol', seconds: 3 },
  stagger: { label: 'Perdre l’équilibre', seconds: 1.3 },
  fall: { label: 'Tomber sur le côté', seconds: 2.7 },
  shake: { label: 'S’ébrouer', seconds: 1.6 },
  nod: { label: 'Approuver', seconds: 1.4, moves: true },
  refuse: { label: 'Refuser de la tête', seconds: 1.4, moves: true },
  search: { label: 'Chercher du regard', seconds: 3.6, moves: true },
  wag: { label: 'Remuer l’antenne', seconds: 1.6, moves: true },
} as const satisfies Record<string, { readonly label: string; readonly seconds: number; readonly loop?: true; readonly moves?: true }>;
export type CompanionGesture = keyof typeof COMPANION_GESTURES;
export const companionGestures = Object.keys(COMPANION_GESTURES) as [CompanionGesture, ...CompanionGesture[]];

/** Whether an object has these gestures: the quadruped of the kit. */
/** Whether an object may mind R-01: a quadruped, with its gestures; a robot on wheels or a drone, with the animations of its author (docs/238 § 10). */
export const canMind = (entity: Pick<Entity, 'model' | 'importedModel'>) => canCompanion(entity) || (hasBodyJoints(entity.model) && !entity.importedModel);
export const canCompanion = (entity: Pick<Entity, 'model'>) => entity.model === COMPANION_MODEL;

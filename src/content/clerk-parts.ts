import { CLERK_JOINTS, type KitJoint } from './kit-joints';

/**
 * CLERK opened in Meshs (lot CLERK-3, docs/197 § 8): one moving part per joint, two for a hand, whose
 * fingers go each their way. A part starts from the pose it has at work: 0 there, and the joint's
 * travel around it. A copy published for a counter is moved by the game through these names.
 */
export interface KitPart {
  readonly id: string;
  readonly joint: KitJoint;
  readonly label: string;
  readonly kind: 'turn' | 'slide';
  /** What one unit of the joint is worth on the part. */
  readonly sign: number;
  readonly from: number;
  readonly to: number;
}
const partOf = (joint: KitJoint, id = joint.id, label = joint.label): KitPart => {
  // The button goes down; everything else goes the way its joint says.
  const sign = joint.id === 'bouton' ? -1 : 1;
  return { id, joint, label, kind: joint.unit === '°' ? 'turn' : 'slide', sign, from: sign * (joint.from - joint.rest), to: sign * (joint.to - joint.rest) };
};
export const CLERK_PARTS: readonly KitPart[] = CLERK_JOINTS.filter(joint => joint.unit !== '%').flatMap(joint => (joint.id.startsWith('pince')
  ? [partOf(joint, joint.id, 'Pince, premier doigt'), partOf(joint, `${joint.id}-2`, 'Pince, second doigt')] : [partOf(joint)]));
export interface Travel { readonly id: string; readonly travel: number; readonly min?: number | undefined }
/** The parts of a model that are CLERK's, whatever else the author gave it; undefined: it is not a copy of CLERK. */
export const clerkPartsOf = <T extends Travel>(parts: readonly T[]) => kitPartsIn(CLERK_PARTS, parts);
/** The parts of a model that are those of an object of the kit (CLERK, the Z-PET); fewer than four: it is not a copy of it. */
export function kitPartsIn<T extends Travel>(kits: readonly KitPart[], parts: readonly T[]): { readonly part: T; readonly kit: KitPart }[] | undefined {
  const found = parts.flatMap(part => { const kit = kits.find(({ id }) => id === part.id); return kit ? [{ part, kit }] : []; });
  return found.length >= 4 ? found : undefined;
}
/** The share of a part (0 at its low end) that gives its joint `value`, within the limits set in Meshs. `span`: a published part, whose travel starts at its low end. */
export function partShareOf(kit: KitPart, part: Omit<Travel, 'id'>, value: number, span = false) {
  const from = part.min ?? 0, travel = span ? part.travel : part.travel - from;
  return travel ? Math.min(1, Math.max(0, (kit.sign * (value - kit.joint.rest) - from) / travel)) : 0;
}
/** The value of the joint for a share of a published part. */
export const partValueOf = (kit: KitPart, part: Omit<Travel, 'id'>, share: number) => kit.joint.rest + kit.sign * ((part.min ?? 0) + part.travel * share);

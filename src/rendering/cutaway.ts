import type { Entity } from '../content/room';

/** From this size (m), a solid can hide the room from the editor's camera. */
const LARGE = 1.2;

/**
 * What the « dollhouse » view may hide between the camera and the focus: walls, ceilings, doors and
 * wide partitions. A tall and narrow piece (an arcade cabinet, a cupboard, a pillar) hides little:
 * it stays, or an object placed at the centre of the view would vanish (LIENS-11, docs/140).
 */
export function cutsView(entity: Pick<Entity, 'solid' | 'size' | 'structure' | 'mechanism'>): boolean {
  if (!entity.solid) return false;
  const [, middle, largest] = [...entity.size].sort((a, b) => a - b) as [number, number, number];
  return largest >= LARGE && (middle >= LARGE || entity.structure !== undefined || entity.mechanism?.type === 'door');
}

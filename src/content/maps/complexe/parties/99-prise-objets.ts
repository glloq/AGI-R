// Complexe, lot RIG-11 (greg 2026-12-21): R-01 takes things with its arms. Next to the unboxing
// station, where the robot is freed and gets its gripper: a small box (one hand) and a wide one
// (both hands). « R » brings the arms out (RIG-12), « G » takes the thing in front, « G » again puts it down: watch the arm reach, the
// hand shut on it, the thing carried in the hand, then put down where R-01 faces.
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';

export const SMALL_BOX = 'prise-petite-boite';
export const WIDE_BOX = 'prise-grande-boite';
export const SMALL_AT: [number, number] = [1.6, 5.0];
export const WIDE_AT: [number, number] = [1.95, 5.65];

export default {
  entities: ({ add }) => {
    add(
      { id: SMALL_BOX, label: 'Petite boîte (une main)', position: [SMALL_AT[0], 0.03, SMALL_AT[1]], size: [0.06, 0.06, 0.06], color: '#d0603a', solid: false, grippable: true } as Entity,
      { id: WIDE_BOX, label: 'Grande boîte (deux mains)', position: [WIDE_AT[0], 0.05, WIDE_AT[1]], size: [0.18, 0.1, 0.12], color: '#3a7fd0', solid: false, grippable: true } as Entity,
    );
  },
} satisfies ComplexePart;

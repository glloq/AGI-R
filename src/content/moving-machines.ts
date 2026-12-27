import type { KitAssetId } from './asset-kit';

/**
 * The machines and robots of the kit that open in Meshs in their moving parts, with the movement of
 * the game (MESHS-9, docs/169). Kept apart from what builds them (`mesh-asset/machine-source.ts`,
 * loaded on demand). The oven, the stack of pallets and the pallet place are not here: nothing in
 * them turns or slides. CLERK (CLERK-3) opens with its joints, and its gestures in place of a cycle.
 */
export const MOVING_MACHINES = [
  'part-chute', 'wash-tunnel', 'cool-tunnel', 'polish-tunnel', 'part-grinder', 'cube-press', 'paint-booth', 'check-gantry',
  'part-drill', 'dice-stamper', 'cube-saw', 'cube-molder', 'laser-marker', 'part-labeller', 'carton-packer', 'carton-strapper', 'part-rounder', 'part-assembler', 'carton-opener', 'pallet-wrapper', 'part-pusher', 'part-gate', 'part-welder', 'part-scale', 'part-lift',
  'stacker-arm', 'fork-arm', 'pallet-agv', 'pallet-truck', 'agv', 'robot-vacuum', 'quadruped', 'drone', 'clerk-station', 'z-pet',
] as const satisfies readonly KitAssetId[];
export type MovingMachine = (typeof MOVING_MACHINES)[number];

export const isMovingMachine = (id: string): id is MovingMachine => (MOVING_MACHINES as readonly string[]).includes(id);

import type { KitAssetId } from './asset-kit';
import type { PhysicsConfig } from './physics-materials';

/**
 * Small floor props R-01 may push (lot POUSSE-1, greg 2026-12-21: « si on ajoute un cône de
 * signalisation il devrait pouvoir être poussé »). Studio side only: what « Poussable par R-01 »
 * writes the first time, the author changes it afterwards in « Propriétés physiques ».
 *
 * Each one falls off a ledge (`gravity`) and weighs what the real thing weighs, so that a cone
 * goes at once and a safe needs the tank. The engine pushes it as a box (it turns, it never rolls).
 */
const presets: Partial<Record<KitAssetId, PhysicsConfig>> = {
  'traffic-cone': { material: 'plastic', mass: 2 },
  'fire-extinguisher': { material: 'metal', mass: 9 },
  'terracotta-pots': { mass: 6 },
  chair: { material: 'wood', mass: 5 },
  'meeting-chair': { material: 'plastic', mass: 6 },
  'lab-stool': { material: 'metal', mass: 4 },
  'computer-tower': { material: 'metal', mass: 8 },
  'hand-truck': { material: 'metal', mass: 15 },
  'welding-cart': { material: 'metal', mass: 40 },
  stepladder: { material: 'metal', mass: 8 },
  'robot-crate': { material: 'wood', mass: 25 },
  'smashed-crate': { material: 'wood', mass: 8 },
  'archive-boxes': { material: 'wood', mass: 8 },
  'bread-crates': { material: 'plastic', mass: 5 },
  'harvest-crates': { material: 'plastic', mass: 6 },
  'robot-parts-bin': { material: 'plastic', mass: 10 },
  stockpot: { material: 'metal', mass: 8 },
  'laundry-hamper': { material: 'plastic', mass: 3 },
  'vacuum-cleaner': { material: 'plastic', mass: 6 },
  suitcases: { material: 'plastic', mass: 12 },
  'umbrella-stand': { material: 'metal', mass: 3 },
  'medical-waste-bin': { material: 'plastic', mass: 4 },
  'soil-bags': { material: 'gravel', mass: 25 },
  'rain-barrel': { material: 'plastic', mass: 20 },
  pump: { material: 'metal', mass: 30 },
  footlocker: { material: 'wood', mass: 15 },
  'lost-and-found': { material: 'plastic', mass: 6 },
  'hose-reel': { material: 'plastic', mass: 8 },
  'pedestal-fan': { material: 'plastic', mass: 5 },
  'water-cooler': { material: 'plastic', mass: 15 },
  'office-safe': { material: 'metal', mass: 120 },
  quadruped: { material: 'metal', mass: 20 },
  'compost-bin': { material: 'wood', mass: 15 },
  'tray-stack': { material: 'plastic', mass: 4 },
};

/** A prop up to this mass (kg) may be dragged too as soon as it is pushable (MAINS-5). */
export const DRAG_PRESET = 12;

/** The kit props of POUSSE-1 (the kit's rules list `push-block` for each, tests check both agree). */
export const pushPresetAssets = Object.keys(presets) as KitAssetId[];

/** Physics a prop gets when the author makes it pushable (undefined: none, the block of before v60). */
export function pushPreset(model: string | undefined): PhysicsConfig | undefined {
  const preset = model ? presets[model as KitAssetId] : undefined;
  return preset && { ...preset, gravity: true };
}

/**
 * Pushed blocks a room of the plan should hold at most (POUSSE-1 study, 2026-12-21): each one is
 * drawn apart from the merged batches, the Normal budget of moving bodies (`BODY_BUDGET`).
 */
export const PUSHED_PER_ROOM = 15;

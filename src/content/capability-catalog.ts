import { capabilityIds, capabilityLabels, type CapabilityId } from './level-settings';
import { robotModeIds, robotModeLabels, type RobotModeId } from './robot-modes';

/**
 * How the capability HUD presents each robot capability (ADR 0087): its glyph in the shared SVG
 * sprite, its keyboard shortcut and its place in the bar. Pure data: no DOM, no rendering.
 *
 * Adding a capability: add its id to `capabilityIds` (content/level-settings.ts) with its engine
 * guards (World.can at its point of authority), then its entry here; the record type refuses to
 * compile until it exists. A glyph not yet used by an engine capability may wait in
 * `capabilityGlyphs` (the laser, which has no engine yet: docs/30 § 2 forbids showing a function
 * that does not work). The robot modes (ADR 0092) have their own glyphs, in the same sprite.
 */
export const capabilityGlyphs = [
  'gripper', 'laser', 'camera', 'projector', 'zoom', 'lamp', 'floppy', 'jump', 'boost', 'notebook', 'lock',
  'mode-compact', 'mode-tall', 'mode-humanoid', 'arms',
] as const;
export type CapabilityGlyph = typeof capabilityGlyphs[number];

export interface CapabilityDescriptor {
  readonly id: CapabilityId;
  readonly label: string;
  readonly glyph: CapabilityGlyph;
  /** Keys as the player reads them (AZERTY, as the controls help). */
  readonly keys: string;
}

const entries: Readonly<Record<CapabilityId, Omit<CapabilityDescriptor, 'id' | 'label'>>> = {
  gripper: { glyph: 'gripper', keys: 'R : bras · G : saisir · R / T : tourner l’objet tenu' },
  camera: { glyph: 'camera', keys: 'A puis E' },
  projector: { glyph: 'projector', keys: 'P' },
  zoom: { glyph: 'zoom', keys: '+ / − · molette (vue du robot)' },
  lamp: { glyph: 'lamp', keys: 'F ou clic droit · maintenu : boost' },
  photoMemory: { glyph: 'floppy', keys: 'Vue robot : mémoriser' },
  jump: { glyph: 'jump', keys: 'Espace' },
  boost: { glyph: 'boost', keys: 'Maj maintenue (en avançant ou en tournant sur place)' },
  notebook: { glyph: 'notebook', keys: 'M' },
};

/** Order of the bar, left to right: the hands first, then sight, light, memory and movement. */
const order: readonly CapabilityId[] = ['gripper', 'camera', 'projector', 'zoom', 'lamp', 'photoMemory', 'jump', 'boost', 'notebook'];

export const capabilityCatalog: readonly CapabilityDescriptor[] = Object.freeze(
  order.map(id => Object.freeze({ id, label: capabilityLabels[id], ...entries[id] })),
);

/** Every capability has exactly one place in the bar (checked once, at load). */
if (order.length !== capabilityIds.length || capabilityIds.some(id => !order.includes(id))) {
  throw new Error('Barre des capacités : ordre incomplet.');
}

export interface RobotModeDescriptor {
  readonly id: RobotModeId;
  readonly label: string;
  readonly glyph: CapabilityGlyph;
}

/** The robot mode selector (ADR 0092), left to right: from the lowest shape to the highest. */
export const robotModeCatalog: readonly RobotModeDescriptor[] = Object.freeze(robotModeIds.map(id => Object.freeze({
  id, label: robotModeLabels[id], glyph: `mode-${id}` as const,
})));

/** Keys of the mode selector, as the player reads them. */
/** The keys of the robot's modes (HJ-3): 1 compact, 2 tank, 3 humanoid, in `robotModeIds` order. */
export const ROBOT_MODE_KEYS = '1 · 2 · 3 · clic molette : compact';

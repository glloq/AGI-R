import { capabilityIds, capabilityLabels, type CapabilityId } from './level-settings';

/**
 * How the capability HUD presents each robot capability (ADR 0086): its glyph in the shared SVG
 * sprite, its keyboard shortcut and its place in the bar. Pure data: no DOM, no rendering.
 *
 * Adding a capability: add its id to `capabilityIds` (content/level-settings.ts) with its engine
 * guards (World.can at its point of authority), then its entry here; the record type refuses to
 * compile until it exists. A glyph not yet used by an engine capability may wait in
 * `capabilityGlyphs` (the laser and the transformation, which have no engine yet: docs/30 § 2
 * forbids showing a function that does not work).
 */
export const capabilityGlyphs = [
  'gripper', 'laser', 'camera', 'projector', 'zoom', 'lamp', 'floppy', 'transform', 'jump', 'notebook', 'lock',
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
  gripper: { glyph: 'gripper', keys: 'G · R / T' },
  camera: { glyph: 'camera', keys: 'A puis E' },
  projector: { glyph: 'projector', keys: 'P' },
  zoom: { glyph: 'zoom', keys: 'B · + / −' },
  lamp: { glyph: 'lamp', keys: 'F' },
  photoMemory: { glyph: 'floppy', keys: 'Vue robot : mémoriser' },
  jump: { glyph: 'jump', keys: 'Espace' },
  notebook: { glyph: 'notebook', keys: 'N' },
};

/** Order of the bar, left to right: the hands first, then sight, light, memory and movement. */
const order: readonly CapabilityId[] = ['gripper', 'camera', 'projector', 'zoom', 'lamp', 'photoMemory', 'jump', 'notebook'];

export const capabilityCatalog: readonly CapabilityDescriptor[] = Object.freeze(
  order.map(id => Object.freeze({ id, label: capabilityLabels[id], ...entries[id] })),
);

/** Every capability has exactly one place in the bar (checked once, at load). */
if (order.length !== capabilityIds.length || capabilityIds.some(id => !order.includes(id))) {
  throw new Error('Barre des capacités : ordre incomplet.');
}

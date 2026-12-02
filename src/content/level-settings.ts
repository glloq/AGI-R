import * as z from 'zod/mini';

/**
 * Robot capabilities that a level or a campaign may give from the start, lock behind a floppy, or
 * forbid (docs/30-parametres-niveau.md § 3 bis). Pure data and functions: no DOM, no rendering.
 */
export const capabilityIds = ['lamp', 'jump', 'camera', 'projector', 'zoom', 'gripper', 'photoMemory', 'notebook'] as const;
export type CapabilityId = typeof capabilityIds[number];

/**
 * `start`: available at once. `disk`: available once a floppy that grants it was installed in an
 * AGI-R console. `off`: forbidden here, even if already acquired (the acquisition is kept).
 */
export const capabilitySources = ['start', 'disk', 'off'] as const;
export type CapabilitySource = typeof capabilitySources[number];

const source = z.optional(z.enum(capabilitySources));
/** Same block in `room.settings.capabilities` and in the campaign manifest; every key optional. */
export const capabilitySourcesSchema = z.strictObject({
  lamp: source, jump: source, camera: source, projector: source,
  zoom: source, gripper: source, photoMemory: source, notebook: source,
});
export type CapabilitySources = z.infer<typeof capabilitySourcesSchema>;

/**
 * Behaviour of a capability nobody configured: what the engine did before level settings. The
 * photo memory (`photoMemory`: recording on and projecting from carried photo floppies) still
 * needs a photo floppy whatever its source: the floppy is where the photo is kept.
 */
export const DEFAULT_CAPABILITY_SOURCES: Readonly<Record<CapabilityId, CapabilitySource>> = {
  lamp: 'start', jump: 'start', camera: 'start', projector: 'start',
  zoom: 'start', gripper: 'start', photoMemory: 'start', notebook: 'start',
};

/** The level wins over the campaign, the campaign over the engine default. */
export function capabilitySource(id: CapabilityId, room?: CapabilitySources, campaign?: CapabilitySources): CapabilitySource {
  return room?.[id] ?? campaign?.[id] ?? DEFAULT_CAPABILITY_SOURCES[id];
}

export type CapabilityContext = {
  /** Level settings (`room.settings.capabilities`). */
  readonly room?: CapabilitySources;
  /** Campaign manifest `capabilities`; absent outside a campaign (Lab, Studio test). */
  readonly campaign?: CapabilitySources;
  /** Capabilities installed by floppy during this game. */
  readonly acquired?: ReadonlySet<CapabilityId>;
};

/** Whether one capability can be used now. Cheap: resolved on room entry and on installs, never per frame. */
export function capabilityAvailable(id: CapabilityId, context: CapabilityContext): boolean {
  const value = capabilitySource(id, context.room, context.campaign);
  if (value === 'off') return false;
  if (value === 'start') return true;
  return Boolean(context.acquired?.has(id));
}

/** `ready`: usable now; `locked`: waits for its floppy; `off`: forbidden in this level. */
export type CapabilityStatus = 'ready' | 'locked' | 'off';

export function capabilityStatus(id: CapabilityId, context: CapabilityContext): CapabilityStatus {
  if (capabilityAvailable(id, context)) return 'ready';
  return capabilitySource(id, context.room, context.campaign) === 'off' ? 'off' : 'locked';
}

/** Player-facing names (HUD, Studio). */
export const capabilityLabels: Readonly<Record<CapabilityId, string>> = {
  lamp: 'Lampe', jump: 'Saut', camera: 'Appareil photo', projector: 'Projecteur',
  zoom: 'Zoom', gripper: 'Pince', photoMemory: 'Mémoire photo', notebook: 'Carnet',
};

/** Short reason shown when an action is refused for want of a capability. */
export function capabilityRefusal(id: CapabilityId, status: CapabilityStatus): string {
  const label = capabilityLabels[id];
  if (status === 'off') return `${label} : désactivé dans cette salle`;
  return `${label} : module à installer (disquette)`;
}

/** Every capability at once, as an immutable record. */
export function resolveCapabilities(context: CapabilityContext): Readonly<Record<CapabilityId, boolean>> {
  return Object.freeze(Object.fromEntries(capabilityIds.map(id => [id, capabilityAvailable(id, context)])) as Record<CapabilityId, boolean>);
}

/**
 * Seconds without any key or mouse input before R-01's waiting reactions (glances, sighs, sleep,
 * vertigo at an edge: docs/34-animations-robot.md § 5). Set per level in « Réglages niveau ».
 */
export const IDLE_DELAY = { min: 10, max: 120, default: 30 } as const;

/** Delay of the waiting reactions of a level, or null when the level turns them off. */
export function idleDelay(settings: { readonly idleReactions?: { readonly enabled: boolean; readonly delay: number } } | undefined): number | null {
  const reactions = settings?.idleReactions;
  if (!reactions) return IDLE_DELAY.default;
  return reactions.enabled ? reactions.delay : null;
}

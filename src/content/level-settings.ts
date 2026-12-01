import * as z from 'zod/mini';

/**
 * Robot capabilities that a level or a campaign may give from the start, lock behind a floppy, or
 * forbid (docs/28-parametres-niveau.md § 3 bis). Pure data and functions: no DOM, no rendering.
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
 * photo memory already needed its red floppy (carried), so it defaults to `disk`.
 */
export const DEFAULT_CAPABILITY_SOURCES: Readonly<Record<CapabilityId, CapabilitySource>> = {
  lamp: 'start', jump: 'start', camera: 'start', projector: 'start',
  zoom: 'start', gripper: 'start', photoMemory: 'disk', notebook: 'start',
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
  /** The robot carries the red photo floppy (`disk.kind: 'photo'`), which satisfies `photoMemory`. */
  readonly carriesPhotoDisk?: boolean;
};

/** Whether one capability can be used now. Cheap: resolved on room entry and on installs, never per frame. */
export function capabilityAvailable(id: CapabilityId, context: CapabilityContext): boolean {
  const value = capabilitySource(id, context.room, context.campaign);
  if (value === 'off') return false;
  if (value === 'start') return true;
  return Boolean(context.acquired?.has(id)) || (id === 'photoMemory' && Boolean(context.carriesPhotoDisk));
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
  return id === 'photoMemory' ? `${label} : disquette photo ou module à installer` : `${label} : module à installer (disquette)`;
}

/** Every capability at once, as an immutable record. */
export function resolveCapabilities(context: CapabilityContext): Readonly<Record<CapabilityId, boolean>> {
  return Object.freeze(Object.fromEntries(capabilityIds.map(id => [id, capabilityAvailable(id, context)])) as Record<CapabilityId, boolean>);
}

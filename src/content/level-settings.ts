import * as z from 'zod/mini';

/**
 * Robot capabilities that a level or a campaign may give from the start, lock behind a floppy, or
 * forbid (docs/30-parametres-niveau.md § 3 bis). Pure data and functions: no DOM, no rendering.
 */
export const capabilityIds = ['lamp', 'jump', 'camera', 'projector', 'zoom', 'gripper', 'photoMemory', 'notebook', 'boost', 'laser'] as const;
export type CapabilityId = typeof capabilityIds[number];
/**
 * The notebook left the game (greg, 2026-12-22, docs/142): its id is still read in the levels,
 * floppies, reactions and saves that name it, does nothing, and is offered nowhere.
 */
export type OfferedCapabilityId = Exclude<CapabilityId, 'notebook'>;
export const offeredCapabilityIds: readonly OfferedCapabilityId[] = capabilityIds.filter((id): id is OfferedCapabilityId => id !== 'notebook');

/**
 * `start`: available at once. `disk`: available once a floppy that grants it was installed in an
 * AGI-R console. `off`: forbidden here, even if already acquired (the acquisition is kept).
 */
export const capabilitySources = ['start', 'disk', 'off'] as const;
export type CapabilitySource = typeof capabilitySources[number];

/** One optional entry per capability, keys from `capabilityIds` only (a strict object). */
function perCapability<T extends z.core.SomeType>(entry: T) {
  return z.strictObject(Object.fromEntries(capabilityIds.map(id => [id, z.optional(entry)])) as { [K in CapabilityId]: z.ZodMiniOptional<T> });
}

/** Same block in `room.settings.capabilities` and in the campaign manifest; every key optional. */
export const capabilitySourcesSchema = perCapability(z.enum(capabilitySources));
export type CapabilitySources = z.infer<typeof capabilitySourcesSchema>;

/**
 * How a capability starts in a level besides its source (v40, ADR 0087): `hidden`, unknown to the
 * player (absent from the HUD until revealed, installed or used by a reaction); `faulty`, out of
 * order until a reaction or the floppy that grants it repairs it. Absent: known and working.
 */
export const capabilityStartSchema = perCapability(z.strictObject({
  hidden: z.optional(z.literal(true)),
  faulty: z.optional(z.literal(true)),
}));
export type CapabilityStart = z.infer<typeof capabilityStartSchema>;

/**
 * What a reaction may do to a capability while playing (v40, ADR 0087): show it in the HUD or hide
 * it, break or repair it, switch it off or back on, install it as its floppy would, or show on the
 * screen how to use it until the player has done so once (`teach`). None of them
 * goes past the level: a capability `off` here stays off.
 */
export const capabilityOps = ['reveal', 'hide', 'fault', 'repair', 'disable', 'enable', 'grant', 'teach'] as const;
export type CapabilityOp = typeof capabilityOps[number];
/** The capabilities whose use can be shown to the player, step by step on the screen (`runtime/photo-lesson.ts`). */
export const taughtCapabilities: readonly CapabilityId[] = ['camera'];
/** What the reactions may do to this capability. */
export const capabilityOpsOf = (id: CapabilityId): readonly CapabilityOp[] => capabilityOps.filter(op => op !== 'teach' || taughtCapabilities.includes(id));
export const capabilityOpLabels: Readonly<Record<CapabilityOp, string>> = {
  reveal: 'Faire connaître', hide: 'Cacher', fault: 'Mettre en panne', repair: 'Réparer',
  disable: 'Couper', enable: 'Rétablir', grant: 'Installer', teach: 'Montrer comment utiliser',
};

/**
 * What the capability HUD shows of one capability: `hidden` (unknown), `available`, `active` (in
 * use now), `disabled` (forbidden or switched off), `faulty` or `locked` (its floppy is missing).
 */
export const capabilityHudStates = ['hidden', 'available', 'active', 'disabled', 'faulty', 'locked'] as const;
export type CapabilityHudState = typeof capabilityHudStates[number];
export const capabilityHudStateLabels: Readonly<Record<CapabilityHudState, string>> = {
  hidden: 'Inconnue', available: 'Disponible', active: 'Active', disabled: 'Désactivée', faulty: 'Défaillante', locked: 'Verrouillée',
};

/**
 * Whether the level offers a capability (ADR 0087): its source is set to « dès le début » or
 * « par disquette » by the level or the campaign, or the level sets how it starts (faulty). The
 * default source (key absent) keeps the capability usable as before, but out of the bar: the bar
 * lists what this level offers, not every capability of the engine. A forbidden one is not offered.
 */
export function capabilityOffered(id: CapabilityId, room?: CapabilitySources, campaign?: CapabilitySources, start?: CapabilityStart): boolean {
  const declared = room?.[id] ?? campaign?.[id];
  if (declared === 'off') return false;
  return declared !== undefined || start?.[id]?.faulty === true;
}

/** Known when the level starts: offered and not hidden by the level, or installed earlier in the visit. */
export function capabilityKnownAtStart(id: CapabilityId, room?: CapabilitySources, campaign?: CapabilitySources, start?: CapabilityStart, acquired?: ReadonlySet<CapabilityId>): boolean {
  if (acquired?.has(id)) return true;
  return capabilityOffered(id, room, campaign, start) && !start?.[id]?.hidden;
}

/**
 * HUD state from the status, whether the player knows the capability and whether it is in use.
 * Forbidden by the level: not in the bar at all (not offered here); switched off by a reaction:
 * grey.
 */
export function capabilityHudState(status: CapabilityStatus, known: boolean, active: boolean): CapabilityHudState {
  if (!known || status === 'off') return 'hidden';
  if (status === 'suspended') return 'disabled';
  if (status === 'locked') return 'locked';
  if (status === 'faulty') return 'faulty';
  return active ? 'active' : 'available';
}

/**
 * Behaviour of a capability nobody configured: what the engine did before level settings. The
 * photo memory (`photoMemory`: recording on and projecting from carried photo floppies) still
 * needs a photo floppy whatever its source: the floppy is where the photo is kept.
 */
export const DEFAULT_CAPABILITY_SOURCES: Readonly<Record<CapabilityId, CapabilitySource>> = {
  lamp: 'start', jump: 'start', camera: 'start', projector: 'start',
  zoom: 'start', gripper: 'start', photoMemory: 'start', notebook: 'off', boost: 'start',
  // The laser (docs/165) changes what R-01 can do to a level: only where its author gives it.
  laser: 'off',
};

/** The level wins over the campaign, the campaign over the engine default. */
export function capabilitySource(id: CapabilityId, room?: CapabilitySources, campaign?: CapabilitySources): CapabilitySource {
  if (id === 'notebook') return 'off';
  return room?.[id] ?? campaign?.[id] ?? DEFAULT_CAPABILITY_SOURCES[id];
}

export type CapabilityContext = {
  /** Level settings (`room.settings.capabilities`). */
  readonly room?: CapabilitySources;
  /** Campaign manifest `capabilities`; absent outside a campaign (Lab, Studio test). */
  readonly campaign?: CapabilitySources;
  /** Capabilities installed by floppy during this game. */
  readonly acquired?: ReadonlySet<CapabilityId>;
  /** Out of order now (level start or a reaction, ADR 0087): refused until repaired. */
  readonly faulty?: ReadonlySet<CapabilityId>;
  /** Switched off by a reaction (ADR 0087): refused until a reaction switches it back on. */
  readonly suspended?: ReadonlySet<CapabilityId>;
};

/** Whether one capability can be used now. Cheap: resolved on room entry and on installs, never per frame. */
export function capabilityAvailable(id: CapabilityId, context: CapabilityContext): boolean {
  return capabilityStatus(id, context) === 'ready';
}

/**
 * `ready`: usable now; `locked`: waits for its floppy; `off`: forbidden in this level;
 * `suspended`: switched off by a reaction; `faulty`: out of order until repaired (ADR 0087).
 * A forbidden capability stays forbidden whatever happens; a module not installed shows its
 * padlock before any fault.
 */
export type CapabilityStatus = 'ready' | 'locked' | 'off' | 'suspended' | 'faulty';

export function capabilityStatus(id: CapabilityId, context: CapabilityContext): CapabilityStatus {
  const value = capabilitySource(id, context.room, context.campaign);
  if (value === 'off') return 'off';
  if (context.suspended?.has(id)) return 'suspended';
  if (value === 'disk' && !context.acquired?.has(id)) return 'locked';
  if (context.faulty?.has(id)) return 'faulty';
  return 'ready';
}

/** Player-facing names (HUD, Studio). */
export const capabilityLabels: Readonly<Record<CapabilityId, string>> = {
  lamp: 'Lampe', jump: 'Saut', camera: 'Appareil photo', projector: 'Projecteur',
  zoom: 'Zoom', gripper: 'Pince', photoMemory: 'Mémoire photo', notebook: 'Carnet (retiré du jeu)', boost: 'Boost moteur', laser: 'Tir laser',
};

/** Short reason shown when an action is refused for want of a capability. */
export function capabilityRefusal(id: CapabilityId, status: CapabilityStatus): string {
  const label = capabilityLabels[id];
  if (status === 'off') return `${label} : désactivé dans ce niveau`;
  if (status === 'suspended') return `${label} : coupé pour le moment`;
  if (status === 'faulty') return `${label} : en panne`;
  return `${label} : module à installer (disquette)`;
}

/** Every capability at once, as an immutable record. */
export function resolveCapabilities(context: CapabilityContext): Readonly<Record<CapabilityId, boolean>> {
  return Object.freeze(Object.fromEntries(capabilityIds.map(id => [id, capabilityAvailable(id, context)])) as Record<CapabilityId, boolean>);
}

/**
 * Seconds without any key or mouse input before R-01's waiting reactions (glances, sighs, sleep,
 * vertigo at an edge: docs/36-animations-robot.md § 5). Set per level in « Réglages niveau ».
 */
export const IDLE_DELAY = { min: 10, max: 120, default: 30 } as const;

/** Delay of the waiting reactions of a level, or null when the level turns them off. */
export function idleDelay(settings: { readonly idleReactions?: { readonly enabled: boolean; readonly delay: number } } | undefined): number | null {
  const reactions = settings?.idleReactions;
  if (!reactions) return IDLE_DELAY.default;
  return reactions.enabled ? reactions.delay : null;
}

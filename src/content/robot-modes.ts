import * as z from 'zod/mini';

/**
 * Robot modes (v44, ADR 0092): the shapes R-01 can take. One at a time, chosen by the player among
 * those the level allows. Pure data and functions: no DOM, no rendering. What each mode changes in
 * the World (neck, collision height, head aim) is in `runtime/robot-body.ts`.
 *
 * - `compact`: the head sunk into the chassis, the robot at its lowest; in the robot view the
 *   camera only tilts up and down. Drives like the tall tank.
 * - `tall`: the tank with its neck up, the robot as it was before the modes (default).
 * - `humanoid`: standing up, the eyes at table height.
 */
/** Folded in « Tank compact », R-01 spends half of every battery cost by default (greg, 2026-12-12). */
export const COMPACT_BATTERY_FACTOR = 0.5;
/** Standing up as a humanoid costs more than the tall tank (greg, 2026-12-22), arms out and a thing held more again. */
export const HUMANOID_BATTERY_FACTOR = 1.8;
export const ARMS_BATTERY_SHARE = 0.25;
export const CARRY_BATTERY_SHARE = 0.25;

export const robotModeIds = ['compact', 'tall', 'humanoid'] as const;
export type RobotModeId = typeof robotModeIds[number];

export const DEFAULT_ROBOT_MODE: RobotModeId = 'tall';

export const robotModeLabels: Readonly<Record<RobotModeId, string>> = {
  compact: 'Tank compact', tall: 'Tank debout', humanoid: 'Humanoïde',
};

/**
 * `room.settings.robotModes`: the modes the player may take here (at least one, each once) and the
 * one the robot starts in (one of them). Absent: the tall tank only, as before v44.
 */
export const robotModesSchema = z.strictObject({
  allowed: z.array(z.enum(robotModeIds)).check(
    z.minLength(1), z.maxLength(robotModeIds.length),
    z.refine(modes => new Set(modes).size === modes.length, 'Un mode du robot est cité deux fois.'),
  ),
  start: z.optional(z.enum(robotModeIds)),
  /** ES-4 (greg 2026-12-10, q. 166): E folds R-01 in front of a duct or a stairwell of the tank, and unfolds it after; false for puzzles. */
  autoFold: z.optional(z.literal(false)),
  /** ADR 0255: allowed here but locked until a reaction unlocks them (`do: 'robot-mode'`); never the compact tank. */
  locked: z.optional(z.array(z.enum(robotModeIds)).check(
    z.minLength(1), z.maxLength(robotModeIds.length - 1),
    z.refine(modes => !modes.includes('compact'), 'Le tank compact existe partout : il ne se verrouille pas.'),
  )),
}).check(z.refine(modes => modes.start === undefined || modes.allowed.includes(modes.start), {
  message: 'Le mode de départ doit être un mode autorisé.', path: ['start'],
}), z.refine(modes => modes.start === undefined || !modes.locked?.includes(modes.start), {
  message: 'Le mode de départ ne peut pas être verrouillé.', path: ['start'],
}), z.refine(modes => (modes.locked ?? []).every(mode => modes.allowed.includes(mode)), {
  message: 'Un mode à débloquer doit être un mode autorisé.', path: ['locked'],
}));
export type RobotModes = z.infer<typeof robotModesSchema>;

/** What a reaction does to a mode of the level (ADR 0255). */
export const robotModeOps = ['unlock', 'lock'] as const;
export type RobotModeOp = (typeof robotModeOps)[number];
export const robotModeOpLabels: Readonly<Record<RobotModeOp, string>> = { unlock: 'Débloquer', lock: 'Verrouiller' };

/** The modes allowed in a level, in the order of the selector (compact, tall, humanoid). */
export function allowedRobotModes(settings?: RobotModes): readonly RobotModeId[] {
  const allowed = settings?.allowed ?? [DEFAULT_ROBOT_MODE];
  // The compact tank exists everywhere (greg, 2026-12-11, answer 343): low battery, ducts.
  return robotModeIds.filter(id => id === 'compact' || allowed.includes(id));
}

/** The modes R-01 may take while those of `locked` are (ADR 0255): the level's own locks when absent. */
export function openRobotModes(settings?: RobotModes, locked: ReadonlySet<RobotModeId> = new Set(settings?.locked)): readonly RobotModeId[] {
  return allowedRobotModes(settings).filter(id => !locked.has(id));
}

/** The mode the robot starts in: the one set, else the tall tank if allowed, else the first allowed (never a locked one). */
export function startRobotMode(settings?: RobotModes): RobotModeId {
  const allowed = openRobotModes(settings);
  if (settings?.start && allowed.includes(settings.start)) return settings.start;
  return allowed.includes(DEFAULT_ROBOT_MODE) ? DEFAULT_ROBOT_MODE : allowed[0]!;
}

/** Why the robot did not take `mode`, as the status line says it. */
export function robotModeRefusal(mode: RobotModeId, why: 'off' | 'space' | 'battery' | 'load') {
  if (why === 'load') return `${robotModeLabels[mode]} : trop faible pour ce que R-01 porte, posez-le d’abord (G)`;
  if (why === 'battery') return `${robotModeLabels[mode]} : batterie trop faible, R-01 reste replié`;
  return why === 'off' ? `${robotModeLabels[mode]} : interdit dans cette salle` : `${robotModeLabels[mode]} : pas la place de se redresser ici`;
}

/** A thing wider than this (m) is taken with both hands. */
export const BOTH_HANDS_WIDTH = 0.12;
/** The largest side (m) of a thing one hand of R-01 takes, and of a thing both take (lot MAINS-3). */
export const HOLD_MAX = { one: 0.24, both: 0.45 } as const;
/** A block R-01 pushes may be lifted too (MAINS-9: a cone, a chair, a carton): this wide and this high at most (m). */
export const CARRY_MAX = { width: 0.6, height: 0.9 } as const;
/** Whether a thing of this size is one R-01 can carry as it pushes it. */
export const carriable = ([width, height, depth]: readonly [number, number, number]) => Math.max(width, depth) <= CARRY_MAX.width && height <= CARRY_MAX.height;

/**
 * What each mode lifts (kg, lot MAINS-4, the study of the hands): with one hand, with both, then
 * `heavy`, just off the floor, where only `pace` of the top speed is left. The humanoid lifts more,
 * the tall tank stays faster. The compact tank takes nothing: it keeps the light things it held.
 */
export const LIFT: Readonly<Record<RobotModeId, { readonly one: number; readonly both: number; readonly heavy: number; readonly pace: number }>> = {
  compact: { one: 2, both: 6, heavy: 0, pace: 1 },
  tall: { one: 2, both: 6, heavy: 12, pace: 0.6 },
  humanoid: { one: 3, both: 10, heavy: 20, pace: 0.35 },
};

/** What each mode pushes or drags on a floor of the reference material (kg, ADR 0132). */
export const PUSH_CAPACITY: Readonly<Record<RobotModeId, number>> = { compact: 60, tall: 40, humanoid: 25 };

/** A thing as its lift reads it: its mass (kg; none: light) and how its author wants it taken. */
interface Lifted { readonly hold?: { readonly how?: string | undefined } | undefined; readonly physics?: { readonly mass?: number | undefined } | undefined }
/** How `mode` lifts a thing, by its mass alone; nothing: too heavy for it. */
export function liftOf(entity: Lifted, mode: RobotModeId): 'one' | 'both' | 'heavy' | undefined {
  const mass = entity.physics?.mass ?? 0;
  const { one, both, heavy } = LIFT[mode];
  if (entity.hold?.how === 'heavy' || mass > both) return heavy > 0 && mass <= heavy ? 'heavy' : undefined;
  return mass > one ? 'both' : 'one';
}

/** Who lifts a thing and how, as the Lab says it under its « Prise ». */
export function holdSummary(entity: Lifted & { readonly size: readonly [number, number, number] }) {
  const wide = entity.hold?.how ? entity.hold.how === 'both' : Math.max(entity.size[0], entity.size[2]) > BOTH_HANDS_WIDTH;
  const how = { one: 'une main', both: 'deux mains', heavy: 'lourd, lent et au ras du sol' };
  return (['tall', 'humanoid'] as const).map(mode => {
    const lift = liftOf(entity, mode);
    return `${robotModeLabels[mode]} : ${lift === 'one' && wide ? how.both : lift ? how[lift] : 'trop lourd'}`;
  }).join(' · ');
}

import type { Mechanism } from './room';
import type { RobotModeId } from './robot-modes';

/** What a hand does on a control (lot MAINS-6): pushes it, tips it one way, turns a knob, winds a crank, pulls, puts a thing in, takes one. */
export type HandGesture = 'press' | 'flip' | 'turn' | 'wind' | 'pull' | 'insert' | 'take';

/** The mechanisms E acts on: a new one says its gesture here, or `null` (an exit, a screen, a block R-01 shoves). */
type Handled = 'switch' | 'exit' | 'terminal' | 'lever' | 'crank' | 'item' | 'socket' | 'ai-console' | 'photo-projector' | 'push-block' |
  'speaker' | 'clerk' | 'z-pet' | 'counter' | 'timed-button' | 'selector' | 'step-button' | 'keypad';
const gestures: Record<Handled, HandGesture | null> = {
  switch: 'press', 'timed-button': 'press', 'step-button': 'press', counter: 'press', keypad: 'press', speaker: 'press',
  lever: 'flip', selector: 'turn', crank: 'wind', socket: 'insert', 'photo-projector': 'insert', item: 'take',
  exit: null, terminal: null, 'ai-console': null, 'push-block': null, clerk: null, 'z-pet': null,
};
/** The kit models whose handle says another gesture than their mechanism. */
const modelGestures: Readonly<Record<string, HandGesture>> = { 'pull-handle': 'pull', 'switch-box': 'flip' };

export const handGesture = (entity: { readonly mechanism?: Mechanism | undefined; readonly model?: string | undefined }): HandGesture | undefined => {
  const own = entity.mechanism && gestures[entity.mechanism.type as Handled];
  return own ? modelGestures[entity.model ?? ''] ?? own : undefined;
};

/**
 * How far in front of its centre (m) each form reaches, its rams out, by slices of 10 cm from the
 * floor up (measured on the model, `tests/hand-zone.test.ts`); standing, the knees bend to the
 * floor. Folded, the head alone, on its 7 cm piston.
 */
export const HAND_ZONE: Record<RobotModeId, readonly number[]> = {
  compact: [0.3, 0.3, 0.3],
  tall: [0.38, 0.4, 0.4, 0.39, 0.32, 0.19],
  humanoid: [0.4, 0.44, 0.44, 0.44, 0.44, 0.44, 0.44, 0.44, 0.42, 0.37, 0.29, 0.16],
};
/** Against a wall, how far R-01's centre stays from it (m). */
export const HULL = 0.2;
/** What is granted beyond (m): no player stands to the millimetre. */
export const HAND_MARGIN = 0.05;

/**
 * TETE-1 (greg, 2026-12-28): the same for the head of the tall tank, its neck leaning and the
 * telescopic ram all the way out (measured on the model, `tests/tete-1.test.ts`). Below 15 cm the
 * neck lies flat and the head stops a little short: the reach there is the one of before.
 */
export const HEAD_ZONE: readonly number[] = [0.38, 0.4, 0.5, 0.49, 0.44, 0.37, 0.21];

/** Whether the raised head gets to a box, told as in `handGets`. */
export const headGets = (far: number, low: number, high: number, scale = 1) => inZone(HEAD_ZONE, far, low, high, scale);

/** Whether a hand (folded, the head) gets to a box: `far` from R-01's centre on the ground, from `low` to `high` above its feet. */
export function handGets(mode: RobotModeId, far: number, low: number, high: number, scale = 1): boolean {
  return inZone(HAND_ZONE[mode], far, low, high, scale);
}

function inZone(zone: readonly number[], far: number, low: number, high: number, scale: number): boolean {
  const first = Math.max(0, Math.floor(low / scale / 0.1 + 1e-6));
  const last = Math.min(zone.length - 1, Math.floor(high / scale / 0.1 - 1e-6));
  for (let i = first; i <= last; i++) if (far <= (zone[i]! + HAND_MARGIN) * scale) return true;
  return false;
}

/** What E turns one way and T the other, for as long as the key is held: a crank (MAINS-7), a selector that shows its names (docs/195). */
export const manyTurns = ({ mechanism }: { readonly mechanism?: Mechanism | undefined }) =>
  mechanism?.type === 'crank' ? mechanism.perTurn !== undefined : mechanism?.type === 'selector' && mechanism.face !== undefined;

/** Whether a thing in hand may be thrown (MAINS-8): its author says so, else all but the optical parts. A block R-01 carries too (MAINS-9). */
export const canThrow = ({ hold, mechanism }: { readonly hold?: { readonly throw?: boolean | undefined } | undefined; readonly mechanism?: Mechanism | undefined }) =>
  hold?.throw ?? (!mechanism || mechanism.type === 'push-block');

/**
 * The kit models with a flat top as wide as they are: a thing may be piled on them (MAINS-9). Of
 * the others (a cone, a chair, a fan), nothing says where a thing would stand.
 */
const FLAT = new Set(['cardboard-box', 'stacked-boxes', 'cargo-crate', 'robot-crate', 'archive-boxes', 'bread-crates', 'harvest-crates', 'footlocker', 'office-safe', 'tray-stack', 'medical-waste-bin']);
/** Whether things may be piled on something R-01 moves. */
export const flatTop = (entity: { readonly mechanism?: Mechanism | undefined; readonly model?: string | undefined; readonly importedModel?: unknown; readonly form?: unknown }) =>
  (!entity.mechanism || entity.mechanism.type === 'push-block') && !entity.importedModel && !entity.form && (entity.model === undefined || FLAT.has(entity.model));

/** Steps of the simulation between E and the hand on the control (0.5 s), and to stand up before (1.2 s). */
export const USE_TICKS = 15;
export const STAND_TICKS = 36;
/** Steps between E and the head on the control (TETE-1). */
export const HEAD_TICKS = 8;

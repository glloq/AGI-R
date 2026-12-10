import type { Entity } from '../content/room';

/**
 * Sound cues of the engine, chosen by mechanism type (never by room): what the robot touches
 * answers with a short synthesized sound. Pure: the session decides when, the player how.
 */
export const CUES = ['click', 'door-open', 'door-close', 'unlock', 'success', 'error', 'thud', 'insert', 'lift', 'detect', 'shutter', 'lamp', 'hop', 'chime'] as const;
export type Cue = typeof CUES[number];

type Signal = boolean | number;

/**
 * The cue of a signal change, or undefined: controls click, doors slide, exits and terminals
 * chime when they open, plates thud, sockets take their module, receivers and sensors ping. Logic
 * gates, timers, memories and decorative changes stay silent (they follow what was heard).
 */
export function cueForSignal(entity: Entity | undefined, value: Signal): Cue | undefined {
  const type = entity?.mechanism?.type;
  if (!type) return undefined;
  const on = typeof value === 'number' ? value !== 0 : value;
  switch (type) {
    case 'switch': case 'timed-button': case 'lever': case 'crank': case 'gear': case 'selector': case 'step-button': case 'keypad':
    case 'boolean-select': case 'number-select':
      return 'click';
    case 'door': case 'slider':
      return on ? 'door-open' : 'door-close';
    case 'exit':
      return on ? 'unlock' : undefined;
    case 'terminal': case 'ai-console':
      return on ? 'success' : undefined;
    case 'plate': case 'weight-plate':
      return on ? 'thud' : undefined;
    case 'socket': case 'photo-projector':
      return on ? 'insert' : undefined;
    case 'elevator':
      return 'lift';
    case 'receiver': case 'light-sensor': case 'facing-sensor': case 'photo-reader': case 'security-camera':
      return on ? 'detect' : undefined;
    case 'light':
      return on ? 'lamp' : undefined;
    case 'printer':
      return on ? 'shutter' : undefined;
    case 'speaker':
      return on ? 'chime' : undefined;
    default:
      return undefined;
  }
}

export const ACTION_SOUNDS = {
  'grip-ok': 'click',
  'grip-error': 'error',
  jump: 'hop',
  photo: 'shutter',
  push: 'thud',
  pickup: 'insert',
  'console-error': 'error',
  'console-disk': 'insert',
  'console-ok': 'click',
  'control-error': 'error',
  'answer-error': 'error',
} as const satisfies Record<string, Cue>;

export type ActionSound = keyof typeof ACTION_SOUNDS;
type SoundedAction = { type: string; entity?: string; op?: string };

export function actionSoundEvent(action: SoundedAction, result: unknown, entity: Entity | undefined): ActionSound | undefined {
  switch (action.type) {
    case 'set-step': case 'enter-number': return result ? undefined : 'control-error';
    case 'console': return !result ? 'console-error' : action.op === 'insert' || action.op === 'eject' ? 'console-disk' : 'console-ok';
    case 'answer': return result === 'incorrect' || result === 'ghost' ? 'answer-error' : undefined;
    case 'interact':
      if (!result) return undefined;
      if (entity?.mechanism?.type === 'push-block') return 'push';
      return entity?.mechanism?.type === 'item' ? 'pickup' : undefined;
    case 'jump': return result ? 'jump' : undefined;
    case 'grip': return result === 'blocked' || result === 'empty' ? 'grip-error' : 'grip-ok';
    default: return undefined;
  }
}

/** The cue of a player action's result, when its signal alone does not say it. */
export function cueForAction(action: SoundedAction, result: unknown, entity: Entity | undefined): Cue | undefined {
  const event = actionSoundEvent(action, result, entity);
  return event && ACTION_SOUNDS[event];
}

export type VariantId = `son-${string}`;
export type SoundKey = Cue | VariantId;
export type CueAssignment = SoundKey | 'silent';

export function isVariant(id: SoundKey): id is VariantId {
  return id.startsWith('son-');
}

export function resolveCue(original: Cue, assignment?: CueAssignment): SoundKey | undefined {
  return assignment === 'silent' ? undefined : assignment ?? original;
}
